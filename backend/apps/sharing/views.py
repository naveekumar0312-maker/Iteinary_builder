import hashlib
from datetime import timedelta

from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import get_client_ip, log_activity
from apps.itineraries.services import build_public_snapshot
from apps.itineraries.views import get_or_create_company_setting
from .models import LinkView, SharedLink
from .serializers import SharedLinkSerializer


class SharedLinkViewSet(viewsets.ModelViewSet):
    serializer_class = SharedLinkSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ["status", "itinerary"]
    search_fields = ["token", "itinerary__itinerary_code", "itinerary__customer__name", "itinerary__destination_name"]

    def get_queryset(self):  # type: ignore[override]
        qs = SharedLink.objects.select_related(
            "itinerary", "itinerary__customer"
        ).prefetch_related("itinerary__versions").filter(itinerary__is_deleted=False)
        user = self.request.user
        if getattr(user, "role", None) == User.Role.EMPLOYEE:
            profile = getattr(user, "employee_profile", None)
            if profile:
                return qs.filter(itinerary__created_by=user) | qs.filter(itinerary__followup_employee=profile)
            return qs.filter(itinerary__created_by=user)
        return qs

    @action(detail=True, methods=["post"], url_path="disable")
    def disable(self, request, pk=None):
        link = self.get_object()
        link.status = SharedLink.Status.DISABLED
        link.save(update_fields=["status"])
        log_activity(request, "DISABLE_SHARE_LINK", "SharedLink", link.id, f"Disabled link {link.token}")
        return Response(SharedLinkSerializer(link).data)

    @action(detail=True, methods=["post"], url_path="enable")
    def enable(self, request, pk=None):
        link = self.get_object()
        link.status = SharedLink.Status.ACTIVE
        link.save(update_fields=["status"])
        log_activity(request, "ENABLE_SHARE_LINK", "SharedLink", link.id, f"Enabled link {link.token}")
        return Response(SharedLinkSerializer(link).data)

    @action(detail=True, methods=["post"], url_path="extend-expiry")
    def extend_expiry(self, request, pk=None):
        link = self.get_object()
        days = int(request.data.get("days", 30))
        base = link.expires_at if (link.expires_at and link.expires_at > timezone.now()) else timezone.now()
        link.expires_at = base + timedelta(days=days)
        link.save(update_fields=["expires_at"])
        log_activity(request, "EXTEND_SHARE_LINK", "SharedLink", link.id, f"Extended link {link.token} by {days}d")
        return Response(SharedLinkSerializer(link).data)


class PublicItineraryView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_share"

    def get(self, request, token):
        link = (
            SharedLink.objects.select_related("itinerary")
            .filter(token=token, itinerary__is_deleted=False)
            .first()
        )
        if not link:
            return Response(
                {"detail": "This itinerary link is invalid or no longer exists.", "unavailable": True},
                status=status.HTTP_404_NOT_FOUND,
            )
        if link.status != SharedLink.Status.ACTIVE:
            return Response(
                {"detail": "This itinerary link has been disabled by the travel advisor.", "unavailable": True},
                status=status.HTTP_410_GONE,
            )
        if link.expires_at and link.expires_at < timezone.now():
            return Response(
                {"detail": "This itinerary link has expired. Please contact your travel advisor for an updated link.", "unavailable": True},
                status=status.HTTP_410_GONE,
            )

        # Track view if not explicitly skipped (e.g. internal PDF renderer)
        if request.query_params.get("track", "1") != "0":
            ip = get_client_ip(request) or ""
            ua = request.META.get("HTTP_USER_AGENT", "")[:300]
            visitor_hash = hashlib.sha256(f"{ip}:{ua}".encode("utf-8")).hexdigest()
            is_new_visitor = not LinkView.objects.filter(
                shared_link=link, visitor_hash=visitor_hash
            ).exists()
            LinkView.objects.create(
                shared_link=link, visitor_hash=visitor_hash, ip_address=ip or None, user_agent=ua
            )
            link.total_views += 1
            if is_new_visitor:
                link.unique_views += 1
            link.last_viewed_at = timezone.now()
            link.save(update_fields=["total_views", "unique_views", "last_viewed_at"])

        latest_version = link.itinerary.versions.first()
        if latest_version and latest_version.snapshot_data:
            data = dict(latest_version.snapshot_data)
        else:
            company = get_or_create_company_setting()
            data = build_public_snapshot(link.itinerary, company, request=request)

        return Response(data, status=status.HTTP_200_OK)
