from django.db import transaction
from rest_framework import serializers

from apps.accounts.models import User
from .models import (
    CompanySetting,
    Itinerary,
    ItineraryCost,
    ItineraryDay,
    ItineraryExclusion,
    ItineraryHotel,
    ItineraryInclusion,
    ItineraryPlace,
    ItineraryTerm,
    ItineraryVehicle,
)
from .services import calculate_cost_totals, check_itinerary_consistency


class CompanySettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanySetting
        fields = "__all__"


class ItineraryPlaceSerializer(serializers.ModelSerializer):
    class Meta:
        model = ItineraryPlace
        fields = [
            "id",
            "tourist_place",
            "name",
            "description",
            "location",
            "duration",
            "notes",
            "images",
            "sort_order",
        ]


class ItineraryDaySerializer(serializers.ModelSerializer):
    places = ItineraryPlaceSerializer(many=True, required=False)

    class Meta:
        model = ItineraryDay
        fields = [
            "id",
            "day_number",
            "date",
            "title",
            "starting_location",
            "pickup_details",
            "transfer_details",
            "activities_summary",
            "breakfast_details",
            "lunch_details",
            "dinner_details",
            "hotel_checkin",
            "hotel_checkout",
            "night_stay",
            "notes",
            "places",
        ]


class ItineraryHotelSerializer(serializers.ModelSerializer):
    class Meta:
        model = ItineraryHotel
        fields = [
            "id",
            "hotel",
            "hotel_name",
            "destination_name",
            "room_category",
            "sharing_basis",
            "number_of_rooms",
            "number_of_nights",
            "check_in_date",
            "check_out_date",
            "meal_plan",
            "facilities",
            "description",
            "images",
            "additional_details",
            "sort_order",
        ]


class ItineraryVehicleSerializer(serializers.ModelSerializer):
    class Meta:
        model = ItineraryVehicle
        fields = [
            "id",
            "vehicle",
            "vehicle_type",
            "vehicle_name",
            "seating_capacity",
            "pickup_location",
            "drop_location",
            "dep_time",
            "arr_time",
            "schedule_legs",
            "transportation_details",
            "transport_price",
            "additional_notes",
        ]


class ItineraryCostSerializer(serializers.ModelSerializer):
    class Meta:
        model = ItineraryCost
        fields = [
            "pricing_mode",
            "passengers_summary",
            "accommodation_label",
            "transportation_label",
            "food_label",
            "additional_activities_label",
            "accommodation_cost",
            "transportation_cost",
            "food_cost",
            "package_cost",
            "additional_activities_cost",
            "gst_percentage",
            "gst_amount",
            "other_charges",
            "discount",
            "final_total",
            "per_person_cost",
            "manual_override",
            "override_reason",
            "currency",
        ]


class ItineraryInclusionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ItineraryInclusion
        fields = ["id", "text", "sort_order"]


class ItineraryExclusionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ItineraryExclusion
        fields = ["id", "text", "sort_order"]


class ItineraryTermSerializer(serializers.ModelSerializer):
    class Meta:
        model = ItineraryTerm
        fields = ["id", "category", "title", "content", "days_prior", "charge_percentage", "sort_order"]


class ItineraryListSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    customer_mobile = serializers.CharField(source="customer.mobile", read_only=True)
    followup_employee_name = serializers.SerializerMethodField()
    final_total = serializers.DecimalField(
        source="cost.final_total", max_digits=12, decimal_places=2, read_only=True, default="0.00"
    )
    active_share_token = serializers.SerializerMethodField()

    class Meta:
        model = Itinerary
        fields = [
            "id",
            "itinerary_code",
            "title",
            "customer",
            "customer_name",
            "customer_mobile",
            "followup_employee",
            "followup_employee_name",
            "destination_name",
            "start_date",
            "end_date",
            "number_of_days",
            "number_of_nights",
            "adults",
            "children",
            "infants",
            "travel_type",
            "status",
            "current_version",
            "final_total",
            "active_share_token",
            "updated_at",
            "created_at",
        ]

    def get_followup_employee_name(self, obj):
        if not obj.followup_employee:
            return ""
        return obj.followup_employee.user.get_full_name() or obj.followup_employee.user.email

    def get_active_share_token(self, obj):
        link = obj.shared_links.filter(status="ACTIVE").first()
        return link.token if link else None


class ItineraryDetailSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    customer_mobile = serializers.CharField(source="customer.mobile", read_only=True)
    customer_email = serializers.CharField(source="customer.email", read_only=True)
    followup_employee_name = serializers.SerializerMethodField()
    template_name = serializers.CharField(source="template.name", read_only=True, default="")
    days = ItineraryDaySerializer(many=True, required=False)
    hotels = ItineraryHotelSerializer(many=True, required=False)
    vehicles = ItineraryVehicleSerializer(many=True, required=False)
    cost = ItineraryCostSerializer(required=False)
    inclusions = ItineraryInclusionSerializer(many=True, required=False)
    exclusions = ItineraryExclusionSerializer(many=True, required=False)
    terms = ItineraryTermSerializer(many=True, required=False)
    active_share_token = serializers.SerializerMethodField()

    class Meta:
        model = Itinerary
        fields = [
            "id",
            "itinerary_code",
            "title",
            "short_description",
            "cover_image",
            "customer",
            "customer_name",
            "customer_mobile",
            "customer_email",
            "followup_employee",
            "followup_employee_name",
            "template",
            "template_name",
            "starting_location",
            "destination",
            "destination_name",
            "start_date",
            "end_date",
            "number_of_days",
            "number_of_nights",
            "adults",
            "children",
            "infants",
            "travel_type",
            "special_requirements",
            "welcome_message",
            "status",
            "show_bank_details",
            "selected_bank_account",
            "payment_methods_text",
            "closing_note",
            "consistency_warnings",
            "consistency_confirmed",
            "current_version",
            "active_share_token",
            "days",
            "hotels",
            "vehicles",
            "cost",
            "inclusions",
            "exclusions",
            "terms",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "itinerary_code", "current_version", "created_at", "updated_at"]

    def get_followup_employee_name(self, obj):
        if not obj.followup_employee:
            return ""
        return obj.followup_employee.user.get_full_name() or obj.followup_employee.user.email

    def get_active_share_token(self, obj):
        link = obj.shared_links.filter(status="ACTIVE").first()
        return link.token if link else None

    def _can_override_price(self):
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return False
        if req.user.role == User.Role.SUPER_ADMIN:
            return True
        profile = getattr(req.user, "employee_profile", None)
        return bool(profile and profile.can_override_price)

    def _sync_nested(self, itinerary, validated_data):
        days_data = validated_data.pop("days", None)
        hotels_data = validated_data.pop("hotels", None)
        vehicles_data = validated_data.pop("vehicles", None)
        cost_data = validated_data.pop("cost", None)
        inclusions_data = validated_data.pop("inclusions", None)
        exclusions_data = validated_data.pop("exclusions", None)
        terms_data = validated_data.pop("terms", None)

        if days_data is not None:
            itinerary.days.all().delete()
            for idx, d in enumerate(days_data, start=1):
                places_data = d.pop("places", [])
                day_num = d.pop("day_number", idx)
                day = ItineraryDay.objects.create(itinerary=itinerary, day_number=day_num, **d)
                for p_idx, p in enumerate(places_data):
                    ItineraryPlace.objects.create(day=day, sort_order=p.pop("sort_order", p_idx), **p)

        if hotels_data is not None:
            itinerary.hotels.all().delete()
            for idx, h in enumerate(hotels_data):
                ItineraryHotel.objects.create(itinerary=itinerary, sort_order=h.pop("sort_order", idx), **h)

        if vehicles_data is not None:
            itinerary.vehicles.all().delete()
            for v in vehicles_data:
                ItineraryVehicle.objects.create(itinerary=itinerary, **v)

        if cost_data is not None:
            total_pax = (itinerary.adults or 0) + (itinerary.children or 0)
            calc = calculate_cost_totals(dict(cost_data), total_pax, self._can_override_price())
            ItineraryCost.objects.update_or_create(itinerary=itinerary, defaults=calc)

        if inclusions_data is not None:
            itinerary.inclusions.all().delete()
            for idx, inc in enumerate(inclusions_data):
                ItineraryInclusion.objects.create(
                    itinerary=itinerary, text=inc["text"], sort_order=inc.get("sort_order", idx)
                )

        if exclusions_data is not None:
            itinerary.exclusions.all().delete()
            for idx, exc in enumerate(exclusions_data):
                ItineraryExclusion.objects.create(
                    itinerary=itinerary, text=exc["text"], sort_order=exc.get("sort_order", idx)
                )

        if terms_data is not None:
            itinerary.terms.all().delete()
            for idx, t in enumerate(terms_data):
                ItineraryTerm.objects.create(
                    itinerary=itinerary,
                    category=t["category"],
                    title=t.get("title", ""),
                    content=t["content"],
                    days_prior=t.get("days_prior", ""),
                    charge_percentage=t.get("charge_percentage", ""),
                    sort_order=t.get("sort_order", idx),
                )

        itinerary.consistency_warnings = check_itinerary_consistency(itinerary)
        itinerary.save(update_fields=["consistency_warnings"])

    @transaction.atomic
    def create(self, validated_data):
        nested_keys = ("days", "hotels", "vehicles", "cost", "inclusions", "exclusions", "terms")
        nested = {k: validated_data.pop(k) for k in nested_keys if k in validated_data}
        itinerary = Itinerary.objects.create(**validated_data)
        self._sync_nested(itinerary, nested)
        if not hasattr(itinerary, "cost"):
            ItineraryCost.objects.create(itinerary=itinerary)
        return itinerary

    @transaction.atomic
    def update(self, instance, validated_data):
        nested_keys = ("days", "hotels", "vehicles", "cost", "inclusions", "exclusions", "terms")
        nested = {k: validated_data.pop(k) for k in nested_keys if k in validated_data}
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        if nested:
            self._sync_nested(instance, nested)
        else:
            instance.consistency_warnings = check_itinerary_consistency(instance)
            instance.save(update_fields=["consistency_warnings"])
        return instance
