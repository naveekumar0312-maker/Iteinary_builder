import uuid
from django.conf import settings
from django.db import models


class CompanySetting(models.Model):
    company_name = models.CharField(max_length=200, default="Aspire Holidays")
    tagline = models.CharField(max_length=200, default="Go anywhere...", blank=True)
    legal_entity_name = models.CharField(
        max_length=255, default="A Unit of ASPIRE TOURISM INDIA PRIVATE LIMITED", blank=True
    )
    logo = models.ImageField(upload_to="company/", null=True, blank=True)
    address = models.TextField(
        blank=True,
        default="5A, Munnusamy Garden Street Behind Audi Showroom, Avinashi Road, Coimbatore - 641018"
    )
    phone = models.CharField(max_length=40, default="", blank=True)
    mobile = models.CharField(max_length=40, default="93622 - 66666", blank=True)
    email = models.EmailField(default="info@aspireholidays.in", blank=True)
    website = models.CharField(max_length=200, default="www.aspireholidays.in", blank=True)
    gstin = models.CharField(max_length=40, default="33AAQCA5146C1ZW", blank=True)
    support_contact = models.CharField(max_length=100, default="+91 93622 66666", blank=True)
    services_summary = models.JSONField(default=list, blank=True)
    bank_accounts = models.JSONField(default=list, blank=True)
    default_payment_methods = models.TextField(
        default='Payments can be made by Cheque, Demand Draft, NEFT, RTGS or IMPS. Cheque/Demand Draft should be in favor of "ASPIRE TOURISM INDIA PVT. LTD"'
    )
    default_payment_terms = models.JSONField(default=list, blank=True)
    default_cancellation_notes = models.JSONField(default=list, blank=True)
    default_cancellation_rules = models.JSONField(default=list, blank=True)
    default_inclusions = models.JSONField(default=list, blank=True)
    default_exclusions = models.JSONField(default=list, blank=True)
    default_important_notes = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Company Setting"
        verbose_name_plural = "Company Settings"

    def __str__(self):
        return self.company_name


class Itinerary(models.Model):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PUBLISHED = "PUBLISHED", "Published"
        ARCHIVED = "ARCHIVED", "Archived"

    itinerary_code = models.CharField(max_length=32, unique=True, db_index=True, blank=True)
    title = models.CharField(max_length=255, db_index=True)
    short_description = models.TextField(blank=True)
    cover_image = models.ImageField(upload_to="itineraries/covers/", null=True, blank=True)
    customer = models.ForeignKey(
        "customers.Customer", on_delete=models.PROTECT, related_name="itineraries"
    )
    followup_employee = models.ForeignKey(
        "employees.Employee",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="followup_itineraries",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_itineraries",
    )
    template = models.ForeignKey(
        "templates.Template",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="itineraries",
    )
    starting_location = models.CharField(max_length=200, blank=True)
    destination = models.ForeignKey(
        "destinations.Destination",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="itineraries",
    )
    destination_name = models.CharField(max_length=200, blank=True)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    number_of_days = models.PositiveIntegerField(default=1)
    number_of_nights = models.PositiveIntegerField(default=0)
    adults = models.PositiveIntegerField(default=2)
    children = models.PositiveIntegerField(default=0)
    infants = models.PositiveIntegerField(default=0)
    travel_type = models.CharField(max_length=100, default="Family Tour", blank=True)
    special_requirements = models.TextField(blank=True)
    welcome_message = models.TextField(
        default="We are pleased to welcome you as a valuable customer of Neo Aspire Journeys. We hope your tour with us will be a memorable one.",
        blank=True,
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    show_bank_details = models.BooleanField(default=True)
    selected_bank_account = models.JSONField(default=dict, blank=True)
    payment_methods_text = models.TextField(blank=True)
    closing_note = models.TextField(blank=True, default="*** Expecting your esteemed presence with us ***\nTHANK YOU")
    consistency_warnings = models.JSONField(default=list, blank=True)
    consistency_confirmed = models.BooleanField(default=False)
    current_version = models.PositiveIntegerField(default=0)
    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        verbose_name_plural = "Itineraries"

    def save(self, *args, **kwargs):
        if not self.itinerary_code:
            from django.utils import timezone
            now = timezone.localtime(timezone.now())
            prefix = f"NAJ{now:%m%Y}_"
            existing = Itinerary.objects.filter(itinerary_code__startswith=prefix).values_list("itinerary_code", flat=True)
            max_seq = 0
            for code in existing:
                try:
                    max_seq = max(max_seq, int(code.split("_")[-1]))
                except (ValueError, IndexError):
                    pass
            self.itinerary_code = f"{prefix}{max_seq + 1:03d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.itinerary_code} - {self.title}"


class ItineraryDay(models.Model):
    itinerary = models.ForeignKey(Itinerary, on_delete=models.CASCADE, related_name="days")
    day_number = models.PositiveIntegerField()
    date = models.DateField(null=True, blank=True)
    title = models.CharField(max_length=255, blank=True)
    starting_location = models.CharField(max_length=200, blank=True)
    pickup_details = models.CharField(max_length=255, blank=True)
    transfer_details = models.CharField(max_length=255, blank=True)
    activities_summary = models.TextField(blank=True)
    breakfast_details = models.CharField(max_length=200, blank=True)
    lunch_details = models.CharField(max_length=200, blank=True)
    dinner_details = models.CharField(max_length=200, blank=True)
    hotel_checkin = models.CharField(max_length=200, blank=True)
    hotel_checkout = models.CharField(max_length=200, blank=True)
    night_stay = models.CharField(max_length=200, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["day_number", "id"]
        unique_together = [("itinerary", "day_number")]

    def __str__(self):
        return f"{self.itinerary.itinerary_code} - Day {self.day_number}"


class ItineraryPlace(models.Model):
    day = models.ForeignKey(ItineraryDay, on_delete=models.CASCADE, related_name="places")
    tourist_place = models.ForeignKey(
        "destinations.TouristPlace",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="itinerary_usages",
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    location = models.CharField(max_length=255, blank=True)
    duration = models.CharField(max_length=100, blank=True)
    notes = models.TextField(blank=True)
    images = models.JSONField(default=list, blank=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]

    def __str__(self):
        return f"Day {self.day.day_number}: {self.name}"


class ItineraryHotel(models.Model):
    itinerary = models.ForeignKey(Itinerary, on_delete=models.CASCADE, related_name="hotels")
    hotel = models.ForeignKey(
        "hotels.Hotel",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="itinerary_usages",
    )
    hotel_name = models.CharField(max_length=200)
    destination_name = models.CharField(max_length=150, blank=True)
    room_category = models.CharField(max_length=120, blank=True)
    sharing_basis = models.CharField(max_length=120, blank=True)
    number_of_rooms = models.PositiveIntegerField(default=1)
    number_of_nights = models.PositiveIntegerField(default=1)
    check_in_date = models.DateField(null=True, blank=True)
    check_out_date = models.DateField(null=True, blank=True)
    meal_plan = models.CharField(max_length=120, blank=True)
    facilities = models.JSONField(default=list, blank=True)
    description = models.TextField(blank=True)
    images = models.JSONField(default=list, blank=True)
    additional_details = models.TextField(blank=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]


class ItineraryVehicle(models.Model):
    itinerary = models.ForeignKey(Itinerary, on_delete=models.CASCADE, related_name="vehicles")
    vehicle = models.ForeignKey(
        "vehicles.Vehicle",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="itinerary_usages",
    )
    vehicle_type = models.CharField(max_length=100)
    vehicle_name = models.CharField(max_length=150, blank=True)
    seating_capacity = models.PositiveIntegerField(default=4)
    pickup_location = models.CharField(max_length=200, blank=True)
    drop_location = models.CharField(max_length=200, blank=True)
    transportation_details = models.TextField(blank=True)
    transport_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    additional_notes = models.TextField(blank=True)
    schedule_legs = models.JSONField(default=list, blank=True)
    dep_time = models.CharField(max_length=40, blank=True, default="")
    arr_time = models.CharField(max_length=40, blank=True, default="")
    schedule_legs = models.JSONField(default=list, blank=True)


class ItineraryCost(models.Model):
    class PricingMode(models.TextChoices):
        PER_PERSON = "PER_PERSON", "Per Person"
        GROUP = "GROUP", "Group Package"
        CUSTOM = "CUSTOM", "Custom"

    itinerary = models.OneToOneField(Itinerary, on_delete=models.CASCADE, related_name="cost")
    pricing_mode = models.CharField(
        max_length=20, choices=PricingMode.choices, default=PricingMode.GROUP
    )
    passengers_summary = models.CharField(max_length=120, blank=True)
    accommodation_label = models.CharField(max_length=200, blank=True)
    transportation_label = models.CharField(max_length=200, blank=True)
    food_label = models.CharField(max_length=200, default="Breakfast only", blank=True)
    additional_activities_label = models.CharField(max_length=255, default="Nil", blank=True)
    accommodation_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    transportation_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    food_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    package_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    additional_activities_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    gst_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=5)
    gst_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    other_charges = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    final_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    per_person_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    manual_override = models.BooleanField(default=False)
    override_reason = models.CharField(max_length=255, blank=True)
    currency = models.CharField(max_length=10, default="INR")


class ItineraryInclusion(models.Model):
    itinerary = models.ForeignKey(Itinerary, on_delete=models.CASCADE, related_name="inclusions")
    text = models.CharField(max_length=500)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]


class ItineraryExclusion(models.Model):
    itinerary = models.ForeignKey(Itinerary, on_delete=models.CASCADE, related_name="exclusions")
    text = models.CharField(max_length=500)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]


class ItineraryTerm(models.Model):
    class Category(models.TextChoices):
        NOTE = "NOTE", "Important Note"
        PAYMENT_TERM = "PAYMENT_TERM", "Payment Term"
        CANCELLATION_NOTE = "CANCELLATION_NOTE", "Cancellation Note"
        CANCELLATION_RULE = "CANCELLATION_RULE", "Cancellation Rule"
        GENERAL_TERM = "GENERAL_TERM", "General Term"

    itinerary = models.ForeignKey(Itinerary, on_delete=models.CASCADE, related_name="terms")
    category = models.CharField(max_length=30, choices=Category.choices, db_index=True)
    title = models.CharField(max_length=200, blank=True)
    content = models.TextField(blank=True, default="")
    days_prior = models.CharField(max_length=80, blank=True)
    charge_percentage = models.CharField(max_length=40, blank=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["category", "sort_order", "id"]
