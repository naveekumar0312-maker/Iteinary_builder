import secrets
from django.conf import settings
from django.db import models
from django.utils.text import slugify


def generate_share_token():
    return secrets.token_urlsafe(9)[:12]


def generate_customer_share_token(itinerary) -> str:
    customer_name = getattr(getattr(itinerary, "customer", None), "name", "") or "trip"
    base_slug = slugify(customer_name)[:36].strip("-") or "trip"
    suffix = secrets.token_urlsafe(5).replace("_", "").replace("-", "").lower()[:6]
    candidate = f"{base_slug}-{suffix}"
    while SharedLink.objects.filter(token=candidate).exists():
        suffix = secrets.token_urlsafe(5).replace("_", "").replace("-", "").lower()[:6]
        candidate = f"{base_slug}-{suffix}"
    return candidate


class SharedLink(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        DISABLED = "DISABLED", "Disabled"

    itinerary = models.ForeignKey(
        "itineraries.Itinerary", on_delete=models.CASCADE, related_name="shared_links"
    )
    token = models.CharField(max_length=120, unique=True, db_index=True, default=generate_share_token)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.ACTIVE, db_index=True
    )
    expires_at = models.DateTimeField(null=True, blank=True)
    total_views = models.PositiveIntegerField(default=0)
    unique_views = models.PositiveIntegerField(default=0)
    last_viewed_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_shared_links",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.token} -> {self.itinerary.itinerary_code}"


class LinkView(models.Model):
    shared_link = models.ForeignKey(SharedLink, on_delete=models.CASCADE, related_name="views")
    visitor_hash = models.CharField(max_length=64, db_index=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=300, blank=True)
    viewed_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-viewed_at"]


class ItineraryVersion(models.Model):
    itinerary = models.ForeignKey(
        "itineraries.Itinerary", on_delete=models.CASCADE, related_name="versions"
    )
    version_number = models.PositiveIntegerField()
    snapshot_data = models.JSONField()
    published_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="published_versions",
    )
    published_at = models.DateTimeField(auto_now_add=True)
    notes = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-version_number"]
        unique_together = [("itinerary", "version_number")]

    def __str__(self):
        return f"{self.itinerary.itinerary_code} v{self.version_number}"
