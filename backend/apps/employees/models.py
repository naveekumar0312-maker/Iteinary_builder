from django.conf import settings
from django.db import models


class Employee(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="employee_profile"
    )
    employee_code = models.CharField(max_length=30, unique=True, db_index=True)
    department = models.CharField(max_length=100, default="Tours & Holidays")
    designation = models.CharField(max_length=100, default="Travel Executive")
    manager = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="team_members",
    )
    phone = models.CharField(max_length=20, blank=True)
    can_override_price = models.BooleanField(default=False)
    permissions = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.employee_code} - {self.user.get_full_name() or self.user.email}"
