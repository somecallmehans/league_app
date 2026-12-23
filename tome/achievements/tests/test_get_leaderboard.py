import pytest

from django.urls import reverse
from rest_framework import status

from users.models import ParticipantAchievements

from utils.test_helpers import get_ids

ids = get_ids()


@pytest.fixture(scope="function")
def populate_achievements_for_participants() -> None:
    """Populate achievements for participants in the current month."""
    # P1 Achievements for R1 This month
    ParticipantAchievements.objects.bulk_create(
        [
            ParticipantAchievements(
                participant_id=ids.P1,
                achievement_id=achievement[0],
                round_id=ids.R1_SESSION_THIS_MONTH_CLOSED,
                session_id=ids.SESSION_THIS_MONTH_CLOSED,
                earned_points=achievement[1],
                store_id=ids.MIMICS_ID,
            )
            for achievement in [(ids.CMDR_DMG, 3), (ids.KILL_TABLE, 5)]
        ]
    )
    # P1 Achievements For R1 This month open
    ParticipantAchievements.objects.bulk_create(
        [
            ParticipantAchievements(
                participant_id=ids.P1,
                achievement_id=achievement[0],
                round_id=ids.R1_SESSION_THIS_MONTH_OPEN,
                session_id=ids.SESSION_THIS_MONTH_OPEN,
                earned_points=achievement[1],
                store_id=ids.MIMICS_ID,
            )
            for achievement in [(ids.ALL_BASICS, 10), (ids.KNOCK_OUT, 3)]
        ]
    )

    # P2 Achievements for R1 This month closed
    ParticipantAchievements.objects.bulk_create(
        [
            ParticipantAchievements(
                participant_id=ids.P2,
                achievement_id=achievement[0],
                round_id=ids.R1_SESSION_THIS_MONTH_CLOSED,
                session_id=ids.SESSION_THIS_MONTH_CLOSED,
                earned_points=achievement[1],
                store_id=ids.MIMICS_ID,
            )
            for achievement in [
                (ids.NO_CREATURES, 6),
                (ids.NO_INSTANTS_SORCERIES, 6),
                (ids.NO_LANDS, 6),
            ]
        ]
    )

    # P3 Achievements for R1 this month open
    ParticipantAchievements.objects.bulk_create(
        [
            ParticipantAchievements(
                participant_id=ids.P3,
                achievement_id=achievement[0],
                round_id=ids.R1_SESSION_THIS_MONTH_OPEN,
                session_id=ids.SESSION_THIS_MONTH_OPEN,
                earned_points=achievement[1],
                store_id=ids.MIMICS_ID,
            )
            for achievement in [(ids.NO_LANDS, 6)]
        ]
    )


def test_get_leaderboard_current_month(
    client, populate_achievements_for_participants
) -> None:
    """
    should: return monthly standings with competition rank for the requested month.
    """

    expected = [
        {"id": 901, "name": "Charlie Smith", "total_points": 21, "rank": 1},
        {"id": 902, "name": "Trenna Thain", "total_points": 18, "rank": 2},
        {"id": 903, "name": "Fern Penvarden", "total_points": 6, "rank": 3},
    ]

    url = reverse("get_leaderboard", kwargs={"mm_yy": "11-24"})
    res = client.get(url)
    parsed_res = res.json()

    assert res.status_code == status.HTTP_200_OK
    assert parsed_res == expected


@pytest.fixture(scope="function")
def populate_achievements_for_participants_last_month() -> None:
    """Populate achievements for participants last month."""
    # P1 Achievements for R1 last month
    ParticipantAchievements.objects.bulk_create(
        [
            ParticipantAchievements(
                participant_id=ids.P1,
                achievement_id=achievement[0],
                round_id=ids.R1_SESSION_LAST_MONTH,
                session_id=ids.SESSION_LAST_MONTH,
                earned_points=achievement[1],
                store_id=ids.MIMICS_ID,
            )
            for achievement in [
                (ids.CMDR_DMG, 3),
                (ids.KILL_TABLE, 5),
                (ids.KNOCK_OUT, 3),
            ]
        ]
    )

    # P2 Achievements for R1 last month
    ParticipantAchievements.objects.bulk_create(
        [
            ParticipantAchievements(
                participant_id=ids.P2,
                achievement_id=achievement[0],
                round_id=ids.R2_SESSION_LAST_MONTH,
                session_id=ids.SESSION_LAST_MONTH,
                earned_points=achievement[1],
                store_id=ids.MIMICS_ID,
            )
            for achievement in [
                (ids.NO_CREATURES, 6),
                (ids.NO_INSTANTS_SORCERIES, 6),
                (ids.NO_LANDS, 6),
            ]
        ]
    )

    # P3 Achievements for R1 last month
    ParticipantAchievements.objects.bulk_create(
        [
            ParticipantAchievements(
                participant_id=ids.P3,
                achievement_id=achievement[0],
                round_id=ids.R2_SESSION_LAST_MONTH,
                session_id=ids.SESSION_LAST_MONTH,
                earned_points=achievement[1],
                store_id=ids.MIMICS_ID,
            )
            for achievement in [(ids.NO_LANDS, 6)]
        ]
    )


def test_get_leaderboard_last_month(
    client, populate_achievements_for_participants_last_month
) -> None:
    """
    should: return monthly standings with competition rank for a past month.
    """

    expected = [
        {"id": 902, "name": "Trenna Thain", "total_points": 18, "rank": 1},
        {"id": 901, "name": "Charlie Smith", "total_points": 11, "rank": 2},
        {"id": 903, "name": "Fern Penvarden", "total_points": 6, "rank": 3},
    ]

    url = reverse("get_leaderboard", kwargs={"mm_yy": "10-24"})
    res = client.get(url)
    parsed_res = res.json()

    assert res.status_code == status.HTTP_200_OK
    assert parsed_res == expected


def _earn(participant_id, points, session_id, round_id, achievement_id):
    ParticipantAchievements.objects.create(
        participant_id=participant_id,
        achievement_id=achievement_id,
        round_id=round_id,
        session_id=session_id,
        earned_points=points,
        store_id=ids.MIMICS_ID,
    )


@pytest.fixture(scope="function")
def populate_tied_leaderboard() -> None:
    """Two participants share first place; a third has fewer points."""
    _earn(
        ids.P2,
        18,
        ids.SESSION_THIS_MONTH_OPEN,
        ids.R1_SESSION_THIS_MONTH_OPEN,
        ids.NO_LANDS,
    )
    _earn(
        ids.P1,
        18,
        ids.SESSION_THIS_MONTH_OPEN,
        ids.R1_SESSION_THIS_MONTH_OPEN,
        ids.KILL_TABLE,
    )
    _earn(
        ids.P3,
        6,
        ids.SESSION_THIS_MONTH_OPEN,
        ids.R1_SESSION_THIS_MONTH_OPEN,
        ids.NO_CREATURES,
    )


def test_get_leaderboard_tied_first_place(client, populate_tied_leaderboard) -> None:
    """
    should: share rank 1 on equal points, order ties by name, and skip to rank 3.
    """

    expected = [
        {"id": 901, "name": "Charlie Smith", "total_points": 18, "rank": 1},
        {"id": 902, "name": "Trenna Thain", "total_points": 18, "rank": 1},
        {"id": 903, "name": "Fern Penvarden", "total_points": 6, "rank": 3},
    ]

    url = reverse("get_leaderboard", kwargs={"mm_yy": "11-24"})
    res = client.get(url)

    assert res.status_code == status.HTTP_200_OK
    assert res.json() == expected


@pytest.fixture(scope="function")
def populate_tied_second_place() -> None:
    """Two participants share second place."""
    _earn(
        ids.P1,
        21,
        ids.SESSION_THIS_MONTH_OPEN,
        ids.R1_SESSION_THIS_MONTH_OPEN,
        ids.ALL_BASICS,
    )
    _earn(
        ids.P3,
        12,
        ids.SESSION_THIS_MONTH_OPEN,
        ids.R1_SESSION_THIS_MONTH_OPEN,
        ids.NO_LANDS,
    )
    _earn(
        ids.P2,
        12,
        ids.SESSION_THIS_MONTH_OPEN,
        ids.R1_SESSION_THIS_MONTH_OPEN,
        ids.NO_CREATURES,
    )
    _earn(
        ids.P4,
        6,
        ids.SESSION_THIS_MONTH_OPEN,
        ids.R1_SESSION_THIS_MONTH_OPEN,
        ids.KNOCK_OUT,
    )


def test_get_leaderboard_tied_second_place(client, populate_tied_second_place) -> None:
    """
    should: share rank 2 on equal points and skip rank 3.
    """

    expected = [
        {"id": 901, "name": "Charlie Smith", "total_points": 21, "rank": 1},
        {"id": 903, "name": "Fern Penvarden", "total_points": 12, "rank": 2},
        {"id": 902, "name": "Trenna Thain", "total_points": 12, "rank": 2},
        {"id": 904, "name": "Nikita Heape", "total_points": 6, "rank": 4},
    ]

    url = reverse("get_leaderboard", kwargs={"mm_yy": "11-24"})
    res = client.get(url)

    assert res.status_code == status.HTTP_200_OK
    assert res.json() == expected


def test_get_leaderboard_empty_month(client) -> None:
    """
    should: return an empty list when the month has no standings.
    """

    url = reverse("get_leaderboard", kwargs={"mm_yy": "01-20"})
    res = client.get(url)

    assert res.status_code == status.HTTP_200_OK
    assert res.json() == []
