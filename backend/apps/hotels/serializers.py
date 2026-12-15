from django.db import transaction
from rest_framework import serializers

from .models import Hotel, HotelImage, HotelRoomType


class HotelImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = HotelImage
        fields = ["id", "image", "caption", "sort_order"]


class HotelRoomTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = HotelRoomType
        fields = ["id", "room_category", "sharing_type", "price", "meal_plan", "star_rating", "season_price", "off_season_price", "extra_bed", "mattress", "is_active"]


class HotelSerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)
    images = HotelImageSerializer(many=True, read_only=True)
    room_types = HotelRoomTypeSerializer(many=True, required=False)

    class Meta:
        model = Hotel
        fields = [
            "id",
            "destination",
            "destination_name",
            "name",
            "city",
            "address",
            "facilities",
            "description",
            "is_active",
            "images",
            "room_types",
            "created_at",
            "updated_at",
        ]

    @transaction.atomic
    def create(self, validated_data):
        room_types_data = validated_data.pop("room_types", [])
        hotel = Hotel.objects.create(**validated_data)
        for rt in room_types_data:
            HotelRoomType.objects.create(hotel=hotel, **rt)
        return hotel

    @transaction.atomic
    def update(self, instance, validated_data):
        room_types_data = validated_data.pop("room_types", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        if room_types_data is not None:
            instance.room_types.all().delete()
            for rt in room_types_data:
                HotelRoomType.objects.create(hotel=instance, **rt)
        return instance
