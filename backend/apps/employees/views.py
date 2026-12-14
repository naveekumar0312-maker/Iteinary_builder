from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.accounts.models import User
from apps.accounts.permissions import log_activity
from .models import Employee
from .serializers import EmployeeSerializer


class EmployeeViewSet(viewsets.ModelViewSet):
    serializer_class = EmployeeSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ["is_active", "department", "manager", "user__role"]
    search_fields = ["employee_code", "user__first_name", "user__last_name", "user__email", "phone"]

    def get_queryset(self):  # type: ignore[override]
        return Employee.objects.select_related("user", "manager__user").filter(is_deleted=False)

    def perform_create(self, serializer):
        if getattr(self.request.user, "role", None) != User.Role.SUPER_ADMIN:
            raise PermissionDenied("Only Super Admins can create employees.")
        emp = serializer.save()
        log_activity(self.request, "CREATE_EMPLOYEE", "Employee", emp.pk, f"Created employee {emp.employee_code}")

    def perform_update(self, serializer):
        if getattr(self.request.user, "role", None) != User.Role.SUPER_ADMIN:
            raise PermissionDenied("Only Super Admins can update employees.")
        emp = serializer.save()
        log_activity(self.request, "UPDATE_EMPLOYEE", "Employee", emp.pk, f"Updated employee {emp.employee_code}")

    def destroy(self, request, *args, **kwargs):
        if request.user.role != User.Role.SUPER_ADMIN:
            raise PermissionDenied("Only Super Admins can delete employees.")
        instance = self.get_object()
        instance.is_deleted = True
        instance.is_active = False
        instance.deleted_at = timezone.now()
        instance.save(update_fields=["is_deleted", "is_active", "deleted_at"])
        instance.user.is_active = False
        instance.user.is_deleted = True
        instance.user.save(update_fields=["is_active", "is_deleted"])
        log_activity(request, "DELETE_EMPLOYEE", "Employee", instance.id, f"Soft-deleted {instance.employee_code}")
        return Response(status=status.HTTP_204_NO_CONTENT)
