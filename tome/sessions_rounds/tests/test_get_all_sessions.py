from django.urls import reverse
from rest_framework import status

from utils.test_helpers import prune_fields


def test_get_all_sessions(client):
    """Get all sessions by month"""
    url = reverse("all_sessions")

    res = client.get(url)
    parsed_res = res.json()

    expected = {
        "11-24": [
            {
                "id": 103,
                "month_year": "11-24",
                "rounds": [
                    {
                        "id": 115,
                        "round_number": 1,
                    },
                    {
                        "id": 116,
                        "round_number": 2,
                    },
                ],
            },
            {
                "id": 102,
                "month_year": "11-24",
                "rounds": [
                    {
                        "id": 113,
                        "round_number": 1,
                    },
                    {
                        "id": 114,
                        "round_number": 2,
                    },
                ],
            },
        ],
        "10-24": [
            {
                "id": 101,
                "month_year": "10-24",
                "rounds": [
                    {
                        "id": 111,
                        "round_number": 1,
                    },
                    {
                        "id": 112,
                        "round_number": 2,
                    },
                ],
            }
        ],
    }

    assert res.status_code == status.HTTP_200_OK
    assert list(parsed_res.keys()) == ["11-24", "10-24"]
    assert len(parsed_res["11-24"]) == 2
    assert (
        prune_fields(parsed_res, {"id", "month_year", "rounds", "round_number"})
        == expected
    )
    for month_sessions in parsed_res.values():
        for session in month_sessions:
            for round_info in session["rounds"]:
                assert "started" in round_info
                assert isinstance(round_info["started"], bool)


def test_get_all_sessions_limited_to_recent_months(client):
    """Should: return only the N most recent league months when requested."""
    url = reverse("all_sessions")

    res = client.get(url, {"months": 1})
    parsed_res = res.json()

    assert res.status_code == status.HTTP_200_OK
    assert list(parsed_res.keys()) == ["11-24"]
    assert len(parsed_res["11-24"]) == 2


def test_get_all_sessions_rejects_invalid_months(client):
    url = reverse("all_sessions")

    res = client.get(url, {"months": "nope"})

    assert res.status_code == status.HTTP_400_BAD_REQUEST
