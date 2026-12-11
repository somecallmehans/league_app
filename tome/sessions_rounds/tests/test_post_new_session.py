from unittest.mock import patch

from django.urls import reverse
from rest_framework import status

from configs.configs import ANNOUNCEMENT_MENTION_DESCRIPTION
from configs.models import Config
from utils.test_helpers import get_ids, prune_fields

ids = get_ids()


@patch("sessions_rounds.views.bot_announcement")
def test_post_new_session(mock_announce, client):
    """Post a session. This action also creates 2 rounds
    associated with it."""

    url = reverse("make_sessions_and_rounds", kwargs={"mm_yy": "new"})
    body = {"session_date": "2024-11-25"}

    res = client.post(url, body, format="json")
    parsed_res = res.json()

    expected = {
        "id": 1,
        "month_year": "11-24",
        "rounds": [{"id": 1, "round_number": 1}, {"id": 2, "round_number": 2}],
        "session_date": "2024-11-25",
    }

    assert res.status_code == status.HTTP_201_CREATED

    assert (
        prune_fields(
            parsed_res, {"id", "month_year", "rounds", "round_number", "session_date"}
        )
        == expected
    )

    mock_announce.assert_called_once()
    payload = mock_announce.call_args[0][0]
    assert "patreon_only" in payload
    assert isinstance(payload["patreon_only"], bool)
    assert payload["announcement_mention"] == ""


@patch("sessions_rounds.views.bot_announcement")
def test_post_new_session_includes_announcement_mention(mock_announce, client):
    Config.objects.create(
        scope_kind=Config.Scope.SHOP,
        store_id=ids.MIMICS_ID,
        key="announcement_mention",
        value="mtg",
        name="Announcement Mention",
        description=ANNOUNCEMENT_MENTION_DESCRIPTION,
    )

    url = reverse("make_sessions_and_rounds", kwargs={"mm_yy": "new"})
    res = client.post(url, {"session_date": "2024-11-25"}, format="json")

    assert res.status_code == status.HTTP_201_CREATED
    payload = mock_announce.call_args[0][0]
    assert payload["announcement_mention"] == "mtg"
