from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse

from users.models import Participants
from stores.models import StoreParticipant
from utils.test_helpers import get_ids

ids = get_ids()


def _ensure_participants(n: int):
    existing = list(
        Participants.objects.filter(deleted=False).order_by("id").values("id", "name")
    )
    needed = n - len(existing)
    if needed > 0:
        created = Participants.objects.bulk_create(
            [
                Participants(name=f"Bench Player {i}", code=f"BN{i:04d}"[:6])
                for i in range(needed)
            ]
        )
        StoreParticipant.objects.bulk_create(
            [
                StoreParticipant(store_id=ids.MIMICS_ID, participant=p)
                for p in created
            ]
        )
        existing = list(
            Participants.objects.filter(deleted=False)
            .order_by("id")
            .values("id", "name")
        )
    return existing[:n]


def test_begin_round_uses_bounded_queries(client, db):
    """Seating 24 players should not re-query each participant for points."""
    participants = _ensure_participants(24)
    url = reverse("begin_round")

    with CaptureQueriesContext(connection) as ctx:
        res = client.post(
            url,
            {
                "participants": participants,
                "round": ids.R1_SESSION_THIS_MONTH_OPEN,
                "session": ids.SESSION_THIS_MONTH_OPEN,
            },
            format="json",
        )

    assert res.status_code == 201
    payload = res.json()
    assert len(payload) == 24
    assert {row["participant_id"] for row in payload} == {
        p["id"] for p in participants
    }
    assert all(row["round_points"] == 0 for row in payload)
    assert all("total_points" in row and "pods" in row for row in payload)
    # Store lookup, participant load, config, aversions, pod inserts.
    assert len(ctx) <= 16
