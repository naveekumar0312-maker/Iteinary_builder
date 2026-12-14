from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.response import Response

from .permissions import IsMasterDataEditor, log_activity


class MasterDataViewSet(viewsets.ModelViewSet):
    """Shared base ViewSet for master data with soft delete, active filtering, and activity logging."""

    permission_classes = [IsMasterDataEditor]

    def get_queryset(self):
        qs = super().get_queryset().filter(is_deleted=False)
        if self.request.query_params.get("only_active") == "true":
            qs = qs.filter(is_active=True)
        return qs

    def perform_create(self, serializer):
        obj = serializer.save()
        log_activity(self.request, "CREATE", obj.__class__.__name__, obj.id, f"Created {obj}")

    def perform_update(self, serializer):
        obj = serializer.save()
        log_activity(self.request, "UPDATE", obj.__class__.__name__, obj.id, f"Updated {obj}")

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        obj.is_deleted = True
        obj.is_active = False
        obj.deleted_at = timezone.now()
        obj.save(update_fields=["is_deleted", "is_active", "deleted_at"])
        log_activity(request, "DELETE", obj.__class__.__name__, obj.id, f"Soft-deleted {obj}")
        return Response(status=status.HTTP_204_NO_CONTENT)
