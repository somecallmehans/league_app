import pytest

from configs.configs import (
    ANNOUNCEMENT_MENTION_DESCRIPTION,
    ANNOUNCEMENT_MENTION_MAX_LEN,
    CONFIG_REGISTRY,
    DEFAULT_VALUES,
    _validate_announcement_mention,
    ensure_shop_configs,
    get_announcement_mention,
)
from configs.models import Config
from stores.models import Store
from utils.test_helpers import get_ids


ids = get_ids()


def test_announcement_mention_registry_and_default():
    entry = CONFIG_REGISTRY["announcement_mention"]
    assert entry["type"] == "text"
    assert entry["name"] == "Announcement Mention"
    assert entry["description"] == ANNOUNCEMENT_MENTION_DESCRIPTION
    assert len(entry["description"]) <= 255
    assert DEFAULT_VALUES["announcement_mention"] == "here"


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("here", "here"),
        ("@here", "here"),
        ("  here  ", "here"),
        ("@mtg", "mtg"),
        ("Here", "Here"),
        ("", ""),
        ("   ", ""),
        ("@", ""),
        ("@  ", ""),
    ],
)
def test_validate_announcement_mention_accepts(raw, expected):
    assert _validate_announcement_mention(raw) == expected


@pytest.mark.parametrize(
    "raw",
    [
        "mtg players",
        "a" * (ANNOUNCEMENT_MENTION_MAX_LEN + 1),
    ],
)
def test_validate_announcement_mention_rejects_format(raw):
    with pytest.raises(ValueError):
        _validate_announcement_mention(raw)


def test_validate_announcement_mention_rejects_profanity():
    with pytest.raises(ValueError, match="Invalid announcement mention"):
        _validate_announcement_mention("fuck")


def test_get_announcement_mention_missing_is_empty(db):
    assert get_announcement_mention(ids.MIMICS_ID) == ""


def test_get_announcement_mention_returns_stored_value(db):
    Config.objects.create(
        scope_kind=Config.Scope.SHOP,
        store_id=ids.MIMICS_ID,
        key="announcement_mention",
        value="mtg",
        name="Announcement Mention",
        description=ANNOUNCEMENT_MENTION_DESCRIPTION,
    )
    assert get_announcement_mention(ids.MIMICS_ID) == "mtg"


def test_ensure_shop_configs_seeds_announcement_mention(db):
    store = Store.objects.create(
        slug="announce-seed-test",
        name="Announce Seed Test",
        external_url="https://example.test",
        discord_guild_id=9_001_001_001,
        is_active=True,
        deleted=False,
    )
    created = ensure_shop_configs(store)
    assert created == len(CONFIG_REGISTRY)
    row = Config.objects.get(
        store=store, key="announcement_mention", scope_kind=Config.Scope.SHOP
    )
    assert row.value == "here"
    assert ensure_shop_configs(store) == 0
