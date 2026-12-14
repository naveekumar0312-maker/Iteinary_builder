from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import ActivityLog, User


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    employee_id = serializers.SerializerMethodField()
    employee_code = serializers.SerializerMethodField()
    can_override_price = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "phone",
            "avatar",
            "is_active",
            "employee_id",
            "employee_code",
            "can_override_price",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.email

    def get_employee_id(self, obj):
        profile = getattr(obj, "employee_profile", None)
        return profile.id if profile else None

    def get_employee_code(self, obj):
        profile = getattr(obj, "employee_profile", None)
        return profile.employee_code if profile else None

    def get_can_override_price(self, obj):
        if obj.role == User.Role.SUPER_ADMIN:
            return True
        profile = getattr(obj, "employee_profile", None)
        return bool(profile and profile.can_override_price)


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        token["email"] = user.email
        return token

    def validate(self, attrs):
        data: dict = super().validate(attrs)
        user = self.user
        if user is None or getattr(user, "is_deleted", False) or not user.is_active:
            raise serializers.ValidationError("This account is inactive or deleted.")
        if getattr(user, "role", None) not in (User.Role.SUPER_ADMIN, User.Role.EMPLOYEE):
            raise serializers.ValidationError("Only Admin and Employee accounts can log in.")
        data["user"] = UserSerializer(user, context=self.context).data
        return data


class ActivityLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()
    actor_email = serializers.CharField(source="actor.email", read_only=True, default="")

    class Meta:
        model = ActivityLog
        fields = [
            "id",
            "actor",
            "actor_name",
            "actor_email",
            "action",
            "target_type",
            "target_id",
            "description",
            "metadata",
            "ip_address",
            "created_at",
        ]

    def get_actor_name(self, obj):
        if not obj.actor:
            return "System"
        return obj.actor.get_full_name() or obj.actor.email
