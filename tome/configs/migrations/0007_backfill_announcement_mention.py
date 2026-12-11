from django.db import migrations

KEY = "announcement_mention"
NAME = "Announcement Mention"
DESCRIPTION = (
    "Ping token for sign-up announcements (we add the @). Leave blank to skip. "
    "Common values: here, everyone. Case matters—use lowercase for here/everyone. "
    "Other values post as plain @text and may not notify a Discord role."
)
DEFAULT_VALUE = "here"


def backfill_announcement_mention(apps, schema_editor):
    Config = apps.get_model("configs", "Config")
    Store = apps.get_model("stores", "Store")

    for store in Store.objects.filter(deleted=False).iterator():
        Config.objects.get_or_create(
            scope_kind="shop",
            store_id=store.id,
            key=KEY,
            defaults={
                "value": DEFAULT_VALUE,
                "name": NAME,
                "description": DESCRIPTION,
            },
        )


def reverse_backfill(apps, schema_editor):
    Config = apps.get_model("configs", "Config")
    Config.objects.filter(scope_kind="shop", key=KEY).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("configs", "0006_backfill_prefer_5_pod"),
        ("stores", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(backfill_announcement_mention, reverse_backfill),
    ]
