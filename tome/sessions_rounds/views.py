import json

from datetime import datetime, date, time
from collections import defaultdict

from rest_framework.response import Response
from rest_framework import status
from rest_framework.decorators import (
    api_view,
    permission_classes,
    authentication_classes,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.authentication import JWTAuthentication
from django.core.exceptions import ObjectDoesNotExist
from django.db.models import Prefetch, Exists, OuterRef, Max, Sum
from django.utils import timezone

from .models import Sessions, Rounds, Pods, PodsParticipants, RoundSignups
from users.models import ParticipantAchievements, Participants
from achievements.models import WinningCommanders
from achievements.earned_count_helpers import (
    decrement_earned_counts,
    pairs_from_queryset_values,
)
from stores.models import Store

from .serializers import SessionSerializer
from achievements.serializers import WinningCommandersSerializer
from users.serializers import (
    ParticipantsSerializer,
)
from .helpers import (
    generate_pods,
    RoundInformationService,
    is_patreon_only_window,
    get_session_for_rounds,
    patreon_signin_rejection_message,
)
from .pod_editor import save_pod_editor
from .aversion_seating import order_participants_for_round_one
from configs.configs import (
    get_announcement_mention,
    get_prefer_5_pod,
    get_round_caps,
)
from services.discord_client import bot_announcement
from utils.decorators import require_store

GET = "GET"
POST = "POST"
DELETE = "DELETE"


@api_view([GET])
@require_store
def all_sessions(request, **kwargs):
    """Get all sessions that are not deleted, including their rounds info.

    Optional query param `months` limits the response to the N most recent
    league months (seasons).
    """
    data = Sessions.objects.filter(deleted=False, store_id=request.store_id)

    months_param = request.query_params.get("months")
    if months_param is not None:
        try:
            months_limit = int(months_param)
        except (TypeError, ValueError):
            return Response(
                {"message": "months must be a positive integer."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if months_limit < 1:
            return Response(
                {"message": "months must be a positive integer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        recent_months = list(
            data.values("month_year")
            .annotate(latest_session=Max("session_date"))
            .order_by("-latest_session")
            .values_list("month_year", flat=True)[:months_limit]
        )
        data = data.filter(month_year__in=recent_months)

    rounds_qs = (
        Rounds.objects.filter(deleted=False)
        .annotate(
            started=Exists(Pods.objects.filter(rounds=OuterRef("pk"), deleted=False))
        )
        .order_by("round_number")
    )
    data = data.order_by("-session_date").prefetch_related(
        Prefetch("rounds_set", queryset=rounds_qs)
    )
    sessions = SessionSerializer(data, many=True).data

    session_map = defaultdict(list)
    for session in sessions:
        mm_yy = session["month_year"]
        session_map[mm_yy].append(session)

    return Response(session_map, status=status.HTTP_200_OK)


@api_view([GET])
@require_store
def get_unique_session_months(request, **kwargs):
    """Get a list of unique month-years for sessions."""
    months = (
        Sessions.objects.filter(deleted=False, store_id=request.store_id)
        .values("month_year")
        .distinct()
    )

    sorted_months = sorted(
        [m["month_year"] for m in months],
        key=lambda x: (int(x.split("-")[1]), int(x.split("-")[0])),
    )

    return Response(sorted_months, status=status.HTTP_200_OK)


@api_view([GET, POST])
@require_store
def sessions_and_rounds(request, mm_yy=None, **kwargs):
    """Get or create a sessions/rounds for today."""

    if mm_yy is None or mm_yy == "new":
        today = datetime.today()
        mm_yy = today.strftime("%m-%y")

    if request.method == POST:
        body = json.loads(request.body.decode("utf-8"))
        sess_date_str = body.get("session_date")

        if not sess_date_str:
            return Response(
                {"message": "Session date required (YYYY-MM-DD)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        session_date = date.fromisoformat(sess_date_str)
        mm_yy = session_date.strftime("%m-%y")
        new_session = Sessions.objects.create(
            month_year=mm_yy, session_date=session_date, store_id=request.store_id
        )

        tz = timezone.get_current_timezone()
        r1_naive = datetime.combine(session_date, time(13, 30))
        r2_naive = datetime.combine(session_date, time(15, 30))

        r1_dt = (
            r1_naive
            if timezone.is_aware(r1_naive)
            else timezone.make_aware(r1_naive, tz)
        )
        r2_dt = (
            r2_naive
            if timezone.is_aware(r2_naive)
            else timezone.make_aware(r2_naive, tz)
        )

        Rounds.objects.create(session=new_session, round_number=1, starts_at=r1_dt)
        Rounds.objects.create(session=new_session, round_number=2, starts_at=r2_dt)
        session = SessionSerializer(new_session).data
        store = Store.objects.filter(id=request.store_id).first()

        payload = {
            "session_date": new_session.session_date.strftime("%A, %B %-d %Y"),
            "slug": store.slug,
            "channel_id": store.discord_channel_id,
            "patreon_only": is_patreon_only_window(new_session),
            "announcement_mention": get_announcement_mention(request.store_id),
        }
        bot_announcement(payload)

        return Response(session, status=status.HTTP_201_CREATED)
    try:
        # TODO: Do we even ever hit this? Check
        session_data = Sessions.objects.filter(month_year=mm_yy, deleted=False).latest(
            "session_date"
        )
        session = SessionSerializer(session_data).data
    except Sessions.DoesNotExist:
        return Response(
            {"message": "Open session for current month not found."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    return Response(session, status=status.HTTP_200_OK)


@api_view([POST])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
@require_store
def begin_round(request, **kwargs):
    """Begin a round. Request expects a round_id, session_id, and a list of participants.
    If a participant in the list does not have an id, it will be created.

    Return the bridge records on success"""
    body = json.loads(request.body.decode("utf-8"))
    participants = body.get("participants", None)
    round_id = body.get("round", None)
    session_id = body.get("session", None)

    if not participants or not round_id or not session_id:
        return Response(
            {"message": "Missing information to begin round."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if len(participants) in (1, 2):
        return Response(
            {"message": "Not enough players to begin round."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    round_service = RoundInformationService(
        participants=participants,
        session_id=session_id,
        round_id=round_id,
        store_id=request.store_id,
    )

    all_participants = list(round_service.build_participants_and_achievements())
    prefer_5_pod = get_prefer_5_pod(request.store_id)

    # Round 1 is always odd id, round 2 is always even
    if round_id % 2 != 0:
        all_participants = order_participants_for_round_one(
            all_participants, prefer_5_pod=prefer_5_pod
        )
    else:
        all_participants.sort(key=lambda x: x.total_points, reverse=True)

    seated = generate_pods(
        participants=all_participants,
        round_id=round_id,
        store_id=request.store_id,
        prefer_5_pod=prefer_5_pod,
    )
    participants_by_id = {p.id: p for p in all_participants}
    # Participation is awarded later, so round points are 0 at seating time.
    # Month totals were already annotated while loading participants.
    pods = [
        {
            "pods": {"id": row.pods.id, "submitted": row.pods.submitted},
            "participant_id": row.participants_id,
            "name": participants_by_id[row.participants_id].name,
            "total_points": int(
                getattr(participants_by_id[row.participants_id], "total_points", 0) or 0
            ),
            "round_points": 0,
        }
        for row in seated
    ]

    return Response(pods, status=status.HTTP_201_CREATED)


@api_view([POST])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
@require_store
def save_pod_editor_view(request, round_id, **kwargs):
    """Save an admin's pod editor draft for one round."""
    body = request.data if isinstance(request.data, dict) else {}
    problems = save_pod_editor(
        round_id,
        request.store_id,
        body.get("pods") or [],
        body.get("unassigned") or [],
    )
    if problems:
        return Response({"problems": problems}, status=status.HTTP_400_BAD_REQUEST)
    return Response({"message": "Pods saved."}, status=status.HTTP_200_OK)


@api_view([GET])
@require_store
def get_round_participants(request, round, **kwargs):
    """Take in a round id and return all participants who
    are assigned to pods for that given round."""
    store_id = request.store_id
    try:
        round_obj = Rounds.objects.get(id=round, session__store_id=store_id)
    except ObjectDoesNotExist:
        return Response(
            {"message": "Round not found for given id"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    participants = Participants.objects.filter(
        podsparticipants__pods__rounds=round_obj,
        podsparticipants__pods__deleted=False,
        storeparticipant__store_id=store_id,
    )

    return Response(
        ParticipantsSerializer(participants, many=True).data, status=status.HTTP_200_OK
    )


def _points_by_participant(participant_ids, store_id, **filters):
    """Return {participant_id: earned_points} for the given filters."""
    if not participant_ids:
        return {}
    rows = (
        ParticipantAchievements.objects.filter(
            participant_id__in=participant_ids,
            deleted=False,
            store_id=store_id,
            **filters,
        )
        .values("participant_id")
        .annotate(total=Sum("earned_points"))
    )
    return {row["participant_id"]: row["total"] or 0 for row in rows}


@api_view([GET])
@require_store
def get_pods(request, round, **kwargs):
    """Get the pods that were made for a given round."""
    store_id = request.store_id
    try:
        round_obj = Rounds.objects.select_related("session").get(
            id=round, deleted=False, session__store_id=store_id
        )
    except ObjectDoesNotExist:
        return Response(
            {"message": "Round not found"}, status=status.HTTP_400_BAD_REQUEST
        )

    pods = Pods.objects.filter(rounds_id=round, store_id=store_id, deleted=False)
    winners_by_pod = WinningCommandersSerializer.by_pods(pods, store_id)

    pods_participants = list(
        PodsParticipants.objects.filter(
            pods_id__in=pods.values_list("id", flat=True),
            pods__store_id=store_id,
        ).select_related("pods", "participants")
    )
    participant_ids = [entry.participants_id for entry in pods_participants]
    round_points = _points_by_participant(
        participant_ids, store_id, round_id=round
    )
    month_points = _points_by_participant(
        participant_ids,
        store_id,
        session__month_year=round_obj.session.month_year,
    )

    pod_map = defaultdict(lambda: {"participants": []})

    for entry in pods_participants:
        pod = entry.pods
        pod_data = pod_map[pod.id]

        if not pod_data.get("id"):
            pod_data.update(
                {
                    "id": pod.id,
                    "submitted": pod.submitted,
                    "winner_info": winners_by_pod.get(pod.id),
                }
            )

        participant_id = entry.participants_id
        pod_data["participants"].append(
            {
                "participant_id": participant_id,
                "name": entry.participants.name,
                "total_points": month_points.get(participant_id, 0),
                "round_points": round_points.get(participant_id, 0),
            }
        )

    return Response(pod_map, status=status.HTTP_200_OK)


@api_view([GET])
def get_rounds_by_month(request, mm_yy, **kwargs):
    """Get all rounds for a given month.
    Return a dict where keys are dates and val is a list of rounds."""
    rounds = (
        Rounds.objects.filter(
            session__month_year=mm_yy,
            session__deleted=False,
            session__store_id=request.store_id,
            deleted=False,
        )
        .select_related("session")
        .annotate(
            started=Exists(Pods.objects.filter(rounds=OuterRef("pk"), deleted=False))
        )
        .values(
            "session__id",
            "session__closed",
            "id",
            "round_number",
            "created_at",
            "completed",
            "started",
            "starts_at",
        )
    )

    if not rounds.exists():
        return Response({})

    round_dict = defaultdict(list)
    for round in rounds:
        formatted_date = round["starts_at"].strftime("%-m/%-d")
        round_dict[formatted_date].append(round)

    return Response(round_dict)


@api_view([GET])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def get_all_rounds(request, participant_id=None, **kwargs):
    """
    Get all of the rounds that have happened. If we have a participant_id, get
    all of the rounds that occurred after that participant was created (by day)
    """

    filters = {"deleted": False, "session__store_id": request.store_id}

    if participant_id:
        participant = (
            Participants.objects.filter(
                id=participant_id, storeparticipant__store_id=request.store_id
            )
            .values("created_at")
            .first()
        )
        if participant is None:
            return Response(
                {"message": f"Participant with ID {participant_id} not found"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        filters["created_at__date__gt"] = participant["created_at"].date()
    rounds = (
        Rounds.objects.filter(**filters)
        .values("id", "round_number", "starts_at")
        .order_by("-starts_at")
    )
    for r in rounds:
        r["starts_at"] = r["starts_at"].strftime("%-m/%-d/%Y")
    return Response(rounds)


@api_view([GET])
def get_participant_recent_pods(request, participant_id, mm_yy=None, **kwargs):
    """
    Get pods for the given participant for all of the rounds they were apart of
    this month.

    """

    if not mm_yy:
        today = datetime.today()
        mm_yy = today.strftime("%m-%y")

    participant = Participants.objects.filter(id=participant_id, deleted=False).first()

    if not participant:
        return Response(
            {"message": "Participant does not exist"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    participant_pods = (
        Pods.objects.filter(
            deleted=False,
            rounds__session__month_year=mm_yy,
            podsparticipants__participants=participant,
            store_id=request.store_id,
        )
        .select_related("rounds")
        .prefetch_related(
            Prefetch(
                "podsparticipants_set",
                queryset=PodsParticipants.objects.select_related("participants"),
            )
        )
    )

    winners = WinningCommanders.objects.filter(
        pods_id__in=[p.id for p in participant_pods],
        deleted=False,
        store_id=request.store_id,
    ).values("pods_id", "participants_id", "name")

    winners_dict = {w["pods_id"]: w for w in winners}

    out = defaultdict(list)
    for pod in participant_pods:
        pod_id = pod.id
        winner = winners_dict.get(pod_id)
        occurred = pod.rounds.starts_at

        participants = pod.podsparticipants_set.all()

        out[occurred.strftime("%m/%d/%Y")].append(
            {
                "id": pod_id,
                "round_number": pod.rounds.round_number,
                "commander_name": (
                    winner["name"] if winner else "Commander Not Reported"
                ),
                "participants": [
                    {
                        "id": p.participants.id,
                        "name": p.participants.name,
                        "winner": (
                            True
                            if winner and winner["participants_id"] == p.participants.id
                            else False
                        ),
                    }
                    for p in participants
                ],
            }
        )

    sorted_output = sorted(
        out.items(), key=lambda x: datetime.strptime(x[0], "%m/%d/%Y")
    )

    return Response(sorted_output)


@api_view([POST])
def signup(request, **kwargs):
    """Allows users to pre-signup for a round using their code that should be linked
    to them via discord."""
    body = json.loads(request.body.decode("utf-8"))
    code: str = body.get("code")
    rounds: list[int] = body.get("rounds")
    store_id: int = request.store_id

    pid = (
        Participants.objects.filter(
            code=code,
            deleted=False,
            discord_user_id__isnull=False,
            storeparticipant__store_id=store_id,
        )
        .values_list("id", flat=True)
        .first()
    )

    if not pid:
        return Response(
            {"message": "No participant found for the given code."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    participant = Participants.objects.filter(id=pid, deleted=False).first()
    session = get_session_for_rounds(rounds, store_id)
    if (
        session
        and is_patreon_only_window(session)
        and participant
        and not participant.is_patreon
    ):
        return Response(
            {"message": patreon_signin_rejection_message(session)},
            status=status.HTTP_403_FORBIDDEN,
        )

    has_signed_in = RoundSignups.objects.filter(
        participant_id=pid, round_id__in=rounds
    ).exists()

    if has_signed_in:
        return Response(
            {"message": "User has already signed in."},
            status=status.HTTP_409_CONFLICT,
        )

    RoundSignups.objects.bulk_create(
        RoundSignups(participant_id=pid, round_id=rid, store_id=store_id)
        for rid in rounds
    )

    return Response({"message": "Successfully added"}, status=status.HTTP_201_CREATED)


@api_view([GET])
def signin_counts(request, **kwargs):
    """Return a count and 2 lists of currently signed in users."""
    round_one = request.query_params.get("round_one")
    round_two = request.query_params.get("round_two")

    if not round_one and not round_two:
        return Response(
            {"message": "At least one round required"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    query = (
        RoundSignups.objects.filter(
            round_id__in=[round_one, round_two], store_id=request.store_id
        )
        .select_related("participant")
        .values("participant_id", "participant__name", "round_id")
    )

    out = {
        round_one: {"participants": [], "count": 0, "is_full": False},
        round_two: {"participants": [], "count": 0, "is_full": False},
    }

    cap1, cap2 = get_round_caps(request.store_id)

    session = None
    if round_one or round_two:
        round_ids = [int(r) for r in [round_one, round_two] if r]
        session = get_session_for_rounds(round_ids, request.store_id)

    for q in query:
        if q["round_id"] == int(round_one):
            out[round_one]["participants"].append(
                {"id": q["participant_id"], "name": q["participant__name"]}
            )
            out[round_one]["count"] += 1

            if out[round_one]["count"] >= cap1:
                out[round_one]["is_full"] = True
        else:
            out[round_two]["participants"].append(
                {"id": q["participant_id"], "name": q["participant__name"]}
            )
            out[round_two]["count"] += 1
            if out[round_two]["count"] >= cap2:
                out[round_two]["is_full"] = True

    if session:
        out["patreon_only"] = is_patreon_only_window(session)
    else:
        out["patreon_only"] = False

    return Response(out)


@api_view([POST])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def post_signin(request, **kwargs):
    """Post a signed in user from the lobby. Accepts a round_id and a participant_id"""
    body = json.loads(request.body.decode("utf-8"))
    rid = body.get("round_id")
    pid = body.get("participant_id")

    if not rid or not pid:
        return Response(
            {"message": "Missing round or participant in request."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    _, created = RoundSignups.objects.get_or_create(
        round_id=rid, participant_id=pid, store_id=request.store_id
    )

    if not created:
        return Response(
            {"message": "User already exists for round."}, status=status.HTTP_200_OK
        )

    return Response({"message": "Created"}, status=status.HTTP_201_CREATED)


@api_view([DELETE])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def delete_signin(request, **kwargs):
    """Remove a signed in user from lobby."""
    body = json.loads(request.body.decode("utf-8"))

    rid = body.get("round_id")
    pid = body.get("participant_id")

    if not rid or not pid:
        return Response(
            {"message": "Missing round or participant in request."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        rid = int(rid)
        pid = int(pid)
    except (TypeError, ValueError):
        return Response(
            {"detail": "round_id and participant_id must be integers."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    deleted_count, _ = RoundSignups.objects.filter(
        round_id=rid, participant_id=pid, store_id=request.store_id
    ).delete()

    if deleted_count == 0:
        return Response(
            {"detail": "Signup not found for given round_id and participant_id."},
            status=status.HTTP_404_NOT_FOUND,
        )

    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view([POST])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def update_pod_participants(request, **kwargs):
    """Seating changes go through the pod editor."""
    return Response(
        {"message": "Change seating in the pod editor."},
        status=status.HTTP_400_BAD_REQUEST,
    )


@api_view([DELETE])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def delete_pod_participant(request, **kwargs):
    """Seating changes go through the pod editor."""
    return Response(
        {"message": "Change seating in the pod editor."},
        status=status.HTTP_400_BAD_REQUEST,
    )


@api_view([GET])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def get_pod_participants(request, pod_id, **kwargs):
    """Get all participants for a given pod_id."""
    store_id = request.store_id
    participants_qs = PodsParticipants.objects.filter(
        pods_id=pod_id, pods__store_id=store_id
    ).values("participants_id", "participants__name")

    participants = [
        {"id": row["participants_id"], "name": row["participants__name"]}
        for row in participants_qs
    ]

    return Response(participants)


@api_view([GET])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def get_rounds_by_session(request, session_id, **kwargs):
    """Return the rounds associated with a given session."""

    rounds = list(
        Rounds.objects.filter(
            session_id=session_id, session__store_id=request.store_id, deleted=False
        )
        .values("round_number", "completed", "session__session_date", "id")
        .order_by("round_number")
    )

    out = {
        r["id"]: {
            "roundNumber": r["round_number"],
            "completed": r["completed"],
            "sessionDate": r["session__session_date"],
            "previousRoundId": rounds[0]["id"] if r["round_number"] == 2 else None,
        }
        for r in rounds
    }

    return Response(out)


@api_view([DELETE])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
@require_store
def delete_session(request, session_id, **kwargs):
    """Soft-delete a session and all related rounds, pods, achievements, and winners."""
    store_id = request.store_id
    session = Sessions.objects.filter(
        id=session_id, store_id=store_id, deleted=False
    ).first()
    if not session:
        return Response(
            {"message": "Session not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    round_ids = list(
        Rounds.objects.filter(session_id=session_id).values_list("id", flat=True)
    )
    pod_ids = list(
        Pods.objects.filter(rounds_id__in=round_ids).values_list("id", flat=True)
    )

    Sessions.objects.filter(id=session_id).update(deleted=True)
    if round_ids:
        Rounds.objects.filter(id__in=round_ids).update(deleted=True)
    if pod_ids:
        Pods.objects.filter(id__in=pod_ids).update(deleted=True)
        WinningCommanders.objects.filter(pods_id__in=pod_ids).update(deleted=True)
    if round_ids:
        session_achievements_qs = ParticipantAchievements.objects.filter(
            round_id__in=round_ids,
            deleted=False,
        )
        deleted_pairs = list(
            session_achievements_qs.values("achievement_id", "scalable_term_id")
        )
        session_achievements_qs.update(deleted=True)
        decrement_earned_counts(pairs_from_queryset_values(deleted_pairs))

    return Response(status=status.HTTP_204_NO_CONTENT)
