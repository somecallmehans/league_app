import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse

from utils.test_helpers import get_ids

ids = get_ids()

round_1_ids = {
    "round_id": ids.R1_SESSION_THIS_MONTH_OPEN,
    "session_id": ids.SESSION_THIS_MONTH_OPEN,
}


@pytest.mark.parametrize(
    "build_pods_participants",
    [round_1_ids],
    indirect=True,
)
def test_get_pods_uses_bounded_queries(
    client, populate_participation, build_pods_participants
):
    """Pods payload should be built with batched lookups, not per-player queries."""
    url = reverse("pods", kwargs={"round": ids.R1_SESSION_THIS_MONTH_OPEN})

    with CaptureQueriesContext(connection) as ctx:
        res = client.get(url)

    assert res.status_code == 200
    # Store resolution + round + winners + seats + two point aggregates.
    assert len(ctx) <= 12
