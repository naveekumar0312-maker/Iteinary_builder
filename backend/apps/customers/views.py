from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response

from apps.accounts.permissions import log_activity
from .models import Customer
from .serializers import CustomerSerializer


class CustomerViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ["is_active", "followup_employee"]
    search_fields = ["name", "mobile", "email", "address"]

    def get_queryset(self):  # type: ignore[override]
        return (
            Customer.objects.select_related("followup_employee__user")
            .filter(is_deleted=False)
            .annotate(itinerary_count=Count("itineraries", filter=Q(itineraries__is_deleted=False)))
        )

    def perform_create(self, serializer):
        customer = serializer.save(created_by=self.request.user)
        log_activity(self.request, "CREATE_CUSTOMER", "Customer", customer.id, f"Created customer {customer.name}")

    def perform_update(self, serializer):
        customer = serializer.save()
        log_activity(self.request, "UPDATE_CUSTOMER", "Customer", customer.id, f"Updated customer {customer.name}")

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.is_deleted = True
        instance.is_active = False
        instance.deleted_at = timezone.now()
        instance.save(update_fields=["is_deleted", "is_active", "deleted_at"])
        log_activity(request, "DELETE_CUSTOMER", "Customer", instance.id, f"Soft-deleted customer {instance.name}")
        return Response(status=status.HTTP_204_NO_CONTENT)
