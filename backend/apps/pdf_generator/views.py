from django.http import HttpResponse
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import log_activity
from apps.itineraries.models import Itinerary
from apps.itineraries.services import build_public_snapshot
from apps.itineraries.views import get_or_create_company_setting
from apps.sharing.models import SharedLink
from .services import render_itinerary_pdf


class InternalItineraryPDFView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, itinerary_id):
        itinerary = (
            Itinerary.objects.select_related("customer", "followup_employee__user", "destination", "template", "cost")
            .prefetch_related("days__places", "hotels", "vehicles", "inclusions", "exclusions", "terms")
            .filter(id=itinerary_id, is_deleted=False)
            .first()
        )
        if not itinerary:
            return Response({"detail": "Itinerary not found."}, status=status.HTTP_404_NOT_FOUND)

        company = get_or_create_company_setting()
        snapshot = build_public_snapshot(itinerary, company, request=request)
        page_mode = request.query_params.get("pages", "auto")
        cartoon_x = request.query_params.get("cartoon_x", "35")
        cartoon_y = request.query_params.get("cartoon_y", "62")
        pdf_bytes = render_itinerary_pdf(snapshot, page_mode=page_mode, cartoon_x=cartoon_x, cartoon_y=cartoon_y)
        log_activity(request, "GENERATE_PDF", "Itinerary", itinerary.pk, f"Generated PDF for {itinerary.itinerary_code}")

        filename = f"{itinerary.itinerary_code}_{itinerary.title[:40].replace(' ', '_')}.pdf"
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response


class PublicItineraryPDFView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        link = (
            SharedLink.objects.select_related("itinerary")
            .filter(token=token, itinerary__is_deleted=False)
            .first()
        )
        if not link or link.status != SharedLink.Status.ACTIVE:
            return Response({"detail": "Shared link is unavailable."}, status=status.HTTP_404_NOT_FOUND)
        if link.expires_at and link.expires_at < timezone.now():
            return Response({"detail": "Shared link has expired."}, status=status.HTTP_410_GONE)

        latest_version = link.itinerary.versions.first()
        if latest_version and latest_version.snapshot_data:
            snapshot = latest_version.snapshot_data
        else:
            company = get_or_create_company_setting()
            snapshot = build_public_snapshot(link.itinerary, company, request=request)

        page_mode = request.query_params.get("pages", "auto")
        cartoon_x = request.query_params.get("cartoon_x", "35")
        cartoon_y = request.query_params.get("cartoon_y", "62")
        pdf_bytes = render_itinerary_pdf(snapshot, page_mode=page_mode, cartoon_x=cartoon_x, cartoon_y=cartoon_y)
        title = snapshot.get("trip", {}).get("title", "itinerary")[:40].replace(" ", "_")
        filename = f"{snapshot.get('itinerary_code', 'itinerary')}_{title}.pdf"
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response
