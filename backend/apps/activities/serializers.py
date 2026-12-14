from rest_framework import serializers

from .models import Activity, Package, Restaurant


class RestaurantSerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)

    class Meta:
        model = Restaurant
        fields = [
            "id",
            "destination",
            "destination_name",
            "name",
            "food_category",
            "description",
            "image",
            "is_active",
            "created_at",
            "updated_at",
        ]


class ActivitySerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)

    class Meta:
        model = Activity
        fields = [
            "id",
            "destination",
            "destination_name",
            "name",
            "description",
            "price",
            "image",
            "is_active",
            "created_at",
            "updated_at",
        ]


class PackageSerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)

    class Meta:
        model = Package
        fields = [
            "id",
            "destination",
            "destination_name",
            "name",
            "duration",
            "description",
            "included_services",
            "package_price",
            "image",
            "is_active",
            "created_at",
            "updated_at",
        ]
