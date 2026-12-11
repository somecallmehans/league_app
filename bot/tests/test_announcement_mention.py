from src.main import announcement_mention_prefix


def test_announcement_mention_prefix_with_token():
    assert announcement_mention_prefix("here") == "@here\n"
    assert announcement_mention_prefix("mtg") == "@mtg\n"
    assert announcement_mention_prefix("  Here  ") == "@Here\n"


def test_announcement_mention_prefix_omits_when_blank():
    assert announcement_mention_prefix("") == ""
    assert announcement_mention_prefix("   ") == ""
    assert announcement_mention_prefix(None) == ""
