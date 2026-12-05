import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient

from achievements.models import AchievementType, Achievements, ScalableTerms
from users.queries import (
    DECK_FOUNDATION_TYPE_ID,
    FOUNDATION_LIMIT_MESSAGE,
    SCALABLE_TERM_LIMIT_MESSAGE,
    normalize_decklist_achievements,
    validate_decklist_achievement_rows,
)
from utils.test_helpers import get_ids

ids = get_ids()


@pytest.fixture
def foundation_type(db):
    return AchievementType.objects.create(
        id=DECK_FOUNDATION_TYPE_ID,
        name="Deck Foundation",
        hex_code="#112233",
    )


@pytest.fixture
def foundation_achievements(foundation_type):
    first = Achievements.objects.create(
        name="Foundation A",
        point_value=5,
        type=foundation_type,
        slug="foundation-a",
    )
    second = Achievements.objects.create(
        name="Foundation B",
        point_value=5,
        type=foundation_type,
        slug="foundation-b",
    )
    return first, second


@pytest.fixture
def scalable_setup(db):
    tier_11 = Achievements.objects.create(
        name="11 of",
        point_value=11,
        slug="scalable-11",
    )
    tier_22 = Achievements.objects.create(
        name="22 of",
        point_value=22,
        slug="scalable-22",
    )
    term_x = ScalableTerms.objects.create(term_display="Term X")
    term_y = ScalableTerms.objects.create(term_display="Term Y")
    return {
        "tier_11": tier_11,
        "tier_22": tier_22,
        "term_x": term_x,
        "term_y": term_y,
    }


@pytest.fixture
def safe_client():
    api = APIClient()
    api.credentials(HTTP_X_PARTICIPANT_CODE="ABCDEF")
    return api


def test_normalize_decklist_achievements_shapes():
    rows = normalize_decklist_achievements(
        [
            10,
            {"id": 11},
            {"achievement_id": 12, "scalable_term_id": 3},
        ]
    )
    assert rows == [
        {"achievement_id": 10, "scalable_term_id": None},
        {"achievement_id": 11, "scalable_term_id": None},
        {"achievement_id": 12, "scalable_term_id": 3},
    ]


def test_validate_rejects_multiple_foundations(foundation_achievements):
    first, second = foundation_achievements
    rows = [
        {"achievement_id": first.id, "scalable_term_id": None},
        {"achievement_id": second.id, "scalable_term_id": None},
    ]

    with pytest.raises(ValidationError) as exc:
        validate_decklist_achievement_rows(rows)

    assert exc.value.detail["achievements"] == [FOUNDATION_LIMIT_MESSAGE]


def test_validate_allows_single_foundation(foundation_achievements):
    first, _ = foundation_achievements
    validate_decklist_achievement_rows(
        [{"achievement_id": first.id, "scalable_term_id": None}]
    )


def test_validate_rejects_duplicate_scalable_term(scalable_setup):
    rows = [
        {
            "achievement_id": scalable_setup["tier_11"].id,
            "scalable_term_id": scalable_setup["term_x"].id,
        },
        {
            "achievement_id": scalable_setup["tier_22"].id,
            "scalable_term_id": scalable_setup["term_x"].id,
        },
    ]

    with pytest.raises(ValidationError) as exc:
        validate_decklist_achievement_rows(rows)

    assert exc.value.detail["achievements"] == [SCALABLE_TERM_LIMIT_MESSAGE]


def test_validate_allows_same_tiers_on_different_terms(scalable_setup):
    rows = [
        {
            "achievement_id": scalable_setup["tier_11"].id,
            "scalable_term_id": scalable_setup["term_x"].id,
        },
        {
            "achievement_id": scalable_setup["tier_22"].id,
            "scalable_term_id": scalable_setup["term_y"].id,
        },
    ]
    validate_decklist_achievement_rows(rows)


def test_validate_ignores_null_scalable_terms(scalable_setup):
    rows = [
        {
            "achievement_id": scalable_setup["tier_11"].id,
            "scalable_term_id": None,
        },
        {
            "achievement_id": scalable_setup["tier_22"].id,
            "scalable_term_id": None,
        },
    ]
    validate_decklist_achievement_rows(rows)


def test_validate_returns_both_violations(foundation_achievements, scalable_setup):
    first, second = foundation_achievements
    rows = [
        {"achievement_id": first.id, "scalable_term_id": None},
        {"achievement_id": second.id, "scalable_term_id": None},
        {
            "achievement_id": scalable_setup["tier_11"].id,
            "scalable_term_id": scalable_setup["term_x"].id,
        },
        {
            "achievement_id": scalable_setup["tier_22"].id,
            "scalable_term_id": scalable_setup["term_x"].id,
        },
    ]

    with pytest.raises(ValidationError) as exc:
        validate_decklist_achievement_rows(rows)

    assert exc.value.detail["achievements"] == [
        FOUNDATION_LIMIT_MESSAGE,
        SCALABLE_TERM_LIMIT_MESSAGE,
    ]


def test_post_decklist_rejects_multiple_foundations(
    safe_client, foundation_achievements
):
    first, second = foundation_achievements
    url = reverse("decklists")
    body = {
        "name": "Too Many Foundations",
        "url": "www.moxfield.com/abcdefg",
        "commander": ids.YARUS,
        "partner": None,
        "companion": None,
        "achievements": [first.id, second.id],
        "give_credit": False,
    }

    res = safe_client.post(url, body, format="json")

    assert res.status_code == status.HTTP_400_BAD_REQUEST
    payload = res.json()
    assert payload["detail"] == FOUNDATION_LIMIT_MESSAGE
    assert payload["errors"]["achievements"] == [FOUNDATION_LIMIT_MESSAGE]
