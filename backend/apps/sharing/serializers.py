from django.conf import settings
from rest_framework import serializers

from .models import SharedLink


class SharedLinkSerializer(serializers.ModelSerializer):
    itinerary_code = serializers.CharField(source="itinerary.itinerary_code", read_only=True)
    itinerary_title = serializers.CharField(source="itinerary.title", read_only=True)
    customer_name = serializers.CharField(source="itinerary.customer.name", read_only=True)
    destination_name = serializers.CharField(source="itinerary.destination_name", read_only=True)
    published_at = serializers.SerializerMethodField()
    share_url = serializers.SerializerMethodField()

    class Meta:
        model = SharedLink
        fields = [
            "id",
            "itinerary",
            "itinerary_code",
            "itinerary_title",
            "customer_name",
            "destination_name",
            "token",
            "share_url",
            "status",
            "expires_at",
            "total_views",
            "unique_views",
            "last_viewed_at",
            "published_at",
            "created_at",
        ]

    def get_published_at(self, obj):
        latest = obj.itinerary.versions.first()
        return latest.published_at if latest else obj.created_at

    def get_share_url(self, obj):
        base = getattr(settings, "PUBLIC_SHARE_BASE_URL", "http://localhost:5173/t").rstrip("/")
        return f"{base}/{obj.token}"
