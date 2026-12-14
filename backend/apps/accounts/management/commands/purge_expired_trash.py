from django.core.management.base import BaseCommand

from apps.accounts.trash_views import purge_expired_trash_items


class Command(BaseCommand):
    help = "Permanently delete trash items older than 10 days."

    def handle(self, *args, **options):
        count = purge_expired_trash_items(10)
        self.stdout.write(self.style.SUCCESS(f"Purged {count} expired trash item(s)."))
