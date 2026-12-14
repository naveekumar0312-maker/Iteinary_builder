from rest_framework import serializers

from .models import Customer


class CustomerSerializer(serializers.ModelSerializer):
    followup_employee_name = serializers.SerializerMethodField()
    itinerary_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Customer
        fields = [
            "id",
            "name",
            "mobile",
            "email",
            "address",
            "followup_employee",
            "followup_employee_name",
            "notes",
            "is_active",
            "itinerary_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_followup_employee_name(self, obj):
        if not obj.followup_employee:
            return ""
        return obj.followup_employee.user.get_full_name() or obj.followup_employee.user.email
