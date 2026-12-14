from rest_framework import serializers

from .models import Destination, TouristPlace, TouristPlaceImage


class DestinationSerializer(serializers.ModelSerializer):
    place_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Destination
        fields = [
            "id",
            "name",
            "state",
            "country",
            "description",
            "cover_image",
            "is_active",
            "place_count",
            "created_at",
            "updated_at",
        ]


class TouristPlaceImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = TouristPlaceImage
        fields = ["id", "image", "caption", "sort_order"]


class TouristPlaceSerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)
    images = TouristPlaceImageSerializer(many=True, read_only=True)

    class Meta:
        model = TouristPlace
        fields = [
            "id",
            "destination",
            "destination_name",
            "name",
            "description",
            "location",
            "approximate_duration",
            "opening_hours",
            "notes",
            "is_active",
            "images",
            "created_at",
            "updated_at",
        ]
