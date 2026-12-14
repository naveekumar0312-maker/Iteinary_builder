from rest_framework import permissions

from .models import ActivityLog, User


class IsSuperAdmin(permissions.BasePermission):
    def has_permission(self, request, view):  # type: ignore[override]
        return bool(
            request.user and request.user.is_authenticated and request.user.role == User.Role.SUPER_ADMIN
        )


class IsManagerOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):  # type: ignore[override]
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.SUPER_ADMIN
        )


class IsMasterDataEditor(permissions.BasePermission):
    """Employees can read active master data; Super Admins can create/edit/delete."""

    def has_permission(self, request, view):  # type: ignore[override]
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return request.user.role == User.Role.SUPER_ADMIN


def get_client_ip(request):
    x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
    if x_forwarded_for:
        return x_forwarded_for.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def log_activity(request, action: str, target_type: str, target_id="", description="", metadata=None):
    actor = request.user if (request and request.user.is_authenticated) else None
    ActivityLog.objects.create(
        actor=actor,
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        description=description,
        metadata=metadata or {},
        ip_address=get_client_ip(request) if request else None,
    )
