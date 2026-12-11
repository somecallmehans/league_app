from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from configs.configs import ensure_shop_configs
from stores.models import Store


class Command(BaseCommand):
    help = "Ensure stores have all shop-scoped configs from the registry (creates missing with defaults)"

    def add_arguments(self, parser):
        parser.add_argument(
            "--store-slug",
            required=False,
            help="Sync configs for a single store",
        )
        parser.add_argument(
            "--all",
            action="store_true",
            help="Sync configs for all stores",
        )

    @transaction.atomic
    def handle(self, *args, **opts):
        store_slug = opts.get("store_slug")
        sync_all = opts.get("all", False)

        if not store_slug and not sync_all:
            raise CommandError("Specify --store-slug or --all")

        if store_slug:
            try:
                stores = [Store.objects.get(slug=store_slug, deleted=False)]
            except Store.DoesNotExist:
                raise CommandError(f"Store not found: {store_slug}")
        else:
            stores = list(Store.objects.filter(deleted=False))

        created_count = 0
        for store in stores:
            created = ensure_shop_configs(store)
            created_count += created
            if created:
                self.stdout.write(
                    f"  Created {created} missing config(s) for {store.slug}"
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"\nSynced configs for {len(stores)} store(s), created {created_count} missing config(s)\n"
            )
        )
