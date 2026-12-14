from datetime import timedelta
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsSuperAdmin, log_activity
from apps.activities.models import Activity, Package, Restaurant
from apps.customers.models import Customer
from apps.destinations.models import Destination, TouristPlace
from apps.employees.models import Employee
from apps.hotels.models import Hotel
from apps.itineraries.models import Itinerary
from apps.vehicles.models import Vehicle

TRASH_MODELS = {
    "itinerary": (Itinerary, "Itinerary", lambda o: f"{o.itinerary_code} - {o.title}"),
    "customer": (Customer, "Customer", lambda o: f"{o.name} ({o.mobile})"),
    "employee": (Employee, "Employee", lambda o: f"{o.employee_code} - {o.user.get_full_name() or o.user.email}"),
    "destination": (Destination, "Destination", lambda o: f"{o.name}, {o.country}"),
    "tourist_place": (TouristPlace, "Tourist Place", lambda o: o.name),
    "hotel": (Hotel, "Hotel", lambda o: o.name),
    "vehicle": (Vehicle, "Vehicle", lambda o: f"{o.name} ({o.vehicle_type})"),
    "restaurant": (Restaurant, "Restaurant", lambda o: o.name),
    "activity": (Activity, "Activity", lambda o: o.name),
    "package": (Package, "Package", lambda o: o.name),
}


def purge_expired_trash_items(days: int = 10) -> int:
    cutoff = timezone.now() - timedelta(days=days)
    total_purged = 0
    for model_cls, _, _ in TRASH_MODELS.values():
        expired = model_cls.objects.filter(is_deleted=True, deleted_at__isnull=False, deleted_at__lte=cutoff)
        count = expired.count()
        if count:
            expired.delete()
            total_purged += count
    return total_purged


class TrashListView(APIView):
    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        purge_expired_trash_items(10)
        now = timezone.now()
        items = []
        for key, (model_cls, label, formatter) in TRASH_MODELS.items():
            qs = model_cls.objects.filter(is_deleted=True).order_by("-deleted_at")
            for obj in qs:
                deleted_at = obj.deleted_at or now
                expires_at = deleted_at + timedelta(days=10)
                days_remaining = max(0, (expires_at - now).days)
                items.append(
                    {
                        "model": key,
                        "model_label": label,
                        "id": obj.pk,
                        "name": formatter(obj),
                        "deleted_at": deleted_at,
                        "expires_at": expires_at,
                        "days_remaining": days_remaining,
                    }
                )
        items.sort(key=lambda x: x["deleted_at"], reverse=True)
        return Response(items)


class TrashRestoreView(APIView):
    permission_classes = (IsSuperAdmin,)

    def post(self, request):
        model_key = request.data.get("model")
        obj_id = request.data.get("id")
        if model_key not in TRASH_MODELS:
            return Response({"detail": "Invalid model type."}, status=status.HTTP_400_BAD_REQUEST)
        model_cls, label, formatter = TRASH_MODELS[model_key]
        obj = model_cls.objects.filter(pk=obj_id, is_deleted=True).first()
        if not obj:
            return Response({"detail": "Item not found in trash."}, status=status.HTTP_404_NOT_FOUND)

        obj.is_deleted = False
        obj.deleted_at = None
        if hasattr(obj, "is_active"):
            setattr(obj, "is_active", True)
        obj.save()

        if model_key == "employee" and hasattr(obj, "user"):
            obj.user.is_deleted = False
            obj.user.is_active = True
            obj.user.save(update_fields=["is_deleted", "is_active"])

        log_activity(request, "RESTORE_TRASH", label, obj.pk, f"Restored {formatter(obj)} from trash")
        return Response({"detail": "Restored successfully."})


class TrashPermanentDeleteView(APIView):
    permission_classes = (IsSuperAdmin,)

    def post(self, request):
        model_key = request.data.get("model")
        obj_id = request.data.get("id")
        if model_key not in TRASH_MODELS:
            return Response({"detail": "Invalid model type."}, status=status.HTTP_400_BAD_REQUEST)
        model_cls, label, formatter = TRASH_MODELS[model_key]
        obj = model_cls.objects.filter(pk=obj_id, is_deleted=True).first()
        if not obj:
            return Response({"detail": "Item not found in trash."}, status=status.HTTP_404_NOT_FOUND)

        name = formatter(obj)
        obj.delete()
        log_activity(request, "PERMANENT_DELETE", label, obj_id, f"Permanently deleted {name}")
        return Response(status=status.HTTP_204_NO_CONTENT)
