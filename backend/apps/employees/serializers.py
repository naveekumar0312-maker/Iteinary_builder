from django.db import transaction
from rest_framework import serializers

from apps.accounts.models import User
from .models import Employee


class EmployeeSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email")
    first_name = serializers.CharField(source="user.first_name")
    last_name = serializers.CharField(source="user.last_name", allow_blank=True, required=False)
    role = serializers.ChoiceField(source="user.role", choices=User.Role.choices)
    full_name = serializers.SerializerMethodField()
    manager_name = serializers.SerializerMethodField()
    password = serializers.CharField(write_only=True, required=False, min_length=8)

    class Meta:
        model = Employee
        fields = [
            "id",
            "user",
            "employee_code",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "department",
            "designation",
            "manager",
            "manager_name",
            "phone",
            "can_override_price",
            "permissions",
            "is_active",
            "password",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "user", "created_at", "updated_at"]

    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.email

    def get_manager_name(self, obj):
        if not obj.manager:
            return ""
        return obj.manager.user.get_full_name() or obj.manager.user.email

    @transaction.atomic
    def create(self, validated_data):
        user_data = validated_data.pop("user")
        password = validated_data.pop("password", None) or "Aspire@123"
        email = user_data["email"].lower().strip()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError({"email": "A user with this email already exists."})

        username = email.split("@")[0]
        base_username = username
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=user_data.get("first_name", ""),
            last_name=user_data.get("last_name", ""),
            role=user_data.get("role", User.Role.EMPLOYEE),
            phone=validated_data.get("phone", ""),
        )
        return Employee.objects.create(user=user, **validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})
        password = validated_data.pop("password", None)
        user = instance.user
        if "email" in user_data:
            new_email = user_data["email"].lower().strip()
            if User.objects.exclude(pk=user.pk).filter(email=new_email).exists():
                raise serializers.ValidationError({"email": "Email already in use."})
            user.email = new_email
        if "first_name" in user_data:
            user.first_name = user_data["first_name"]
        if "last_name" in user_data:
            user.last_name = user_data["last_name"]
        if "role" in user_data:
            user.role = user_data["role"]
        if "phone" in validated_data:
            user.phone = validated_data["phone"]
        if "is_active" in validated_data:
            user.is_active = validated_data["is_active"]
        if password:
            user.set_password(password)
        user.save()

        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        return instance
