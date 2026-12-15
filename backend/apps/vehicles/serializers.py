from rest_framework import serializers

from .models import Vehicle, VehicleImage


class VehicleImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleImage
        fields = ["id", "image", "caption", "sort_order"]


class VehicleSerializer(serializers.ModelSerializer):
    images = VehicleImageSerializer(many=True, read_only=True)

    class Meta:
        model = Vehicle
        fields = [
            "id",
            "name",
            "vehicle_type",
            "seating_capacity",
            "day_rent",
            "per_km_rate",
            "above_400_per_km",
            "driver_bata",
            "pricing_details",
            "base_price",
            "description",
            "is_active",
            "images",
            "created_at",
            "updated_at",
        ]
