from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import User
from apps.activities.models import Activity, Package
from apps.customers.models import Customer
from apps.destinations.models import Destination, TouristPlace
from apps.employees.models import Employee
from apps.hotels.models import Hotel, HotelRoomType
from apps.itineraries.models import (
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
from apps.itineraries.services import check_itinerary_consistency
from apps.itineraries.views import get_or_create_company_setting
from apps.templates.models import Template
from apps.vehicles.models import Vehicle


class Command(BaseCommand):
    help = "Seed initial roles, company settings, default template, and reference master data."

    @transaction.atomic
    def handle(self, *args, **options):
        company = get_or_create_company_setting()

        template_defs = [
            {
                "slug": "editorial-navy",
                "name": "Aspire Editorial Navy",
                "description": "Premium editorial travel proposal with deep navy headers, warm off-white cards, and teal/gold accents.",
                "is_default": True,
                "config": {"primary": "#0F2342", "accent": "#0D9488", "highlight": "#C9A24D", "bg": "#FAF9F6"},
            },
            {
                "slug": "coastal-teal",
                "name": "Coastal Teal Retreat",
                "description": "Breezy ocean-teal and sand-gold layout tailored for backwaters, beaches, and island getaways.",
                "is_default": False,
                "config": {"primary": "#0B4F6C", "accent": "#0D9488", "highlight": "#D4A373", "bg": "#F4FAFC"},
            },
            {
                "slug": "emerald-forest",
                "name": "Emerald Hill Escape",
                "description": "Lush forest-emerald and warm-amber palette crafted for hill stations, tea estates, and nature trails.",
                "is_default": False,
                "config": {"primary": "#133A2A", "accent": "#15803D", "highlight": "#D97706", "bg": "#F6FAF7"},
            },
            {
                "slug": "royal-heritage",
                "name": "Royal Heritage Gold",
                "description": "Regal plum-charcoal and antique-gold styling designed for honeymooners and luxury heritage tours.",
                "is_default": False,
                "config": {"primary": "#2D1B33", "accent": "#9333EA", "highlight": "#C59B27", "bg": "#FDFBF7"},
            },
            {
                "slug": "modern-slate",
                "name": "Modern Corporate Slate",
                "description": "Clean slate-charcoal and cobalt-blue layout ideal for corporate retreats and group expeditions.",
                "is_default": False,
                "config": {"primary": "#1E293B", "accent": "#2563EB", "highlight": "#F59E0B", "bg": "#F8FAFC"},
            },
        ]
        seeded_templates = []
        for tdef in template_defs:
            tpl, _ = Template.objects.get_or_create(
                slug=tdef["slug"],
                defaults={
                    "name": tdef["name"],
                    "description": tdef["description"],
                    "is_default": tdef["is_default"] and not Template.objects.filter(is_default=True).exists(),
                    "is_active": True,
                    "config": tdef["config"],
                },
            )
            if not tpl.config:
                tpl.config = tdef["config"]
                tpl.save(update_fields=["config"])
            seeded_templates.append(tpl)
        template = seeded_templates[0]

        # Users & Employees
        admin_user, created = User.objects.get_or_create(
            email="admin@aspireholidays.in",
            defaults={
                "username": "superadmin",
                "first_name": "Aspire",
                "last_name": "Admin",
                "role": User.Role.SUPER_ADMIN,
                "is_staff": True,
                "is_superuser": True,
            },
        )
        if created:
            admin_user.set_password("Admin@12345")
            admin_user.save()

        emp_user, created = User.objects.get_or_create(
            email="shobana@aspireholidays.in",
            defaults={
                "username": "shobana",
                "first_name": "Shobana",
                "last_name": "P",
                "role": User.Role.EMPLOYEE,
                "phone": "9362266666",
            },
        )
        if created:
            emp_user.set_password("Employee@12345")
            emp_user.save()
        shobana_emp, _ = Employee.objects.get_or_create(
            user=emp_user,
            defaults={
                "employee_code": "EMP-001",
                "designation": "Travel Advisor",
                "phone": "9362266666",
            },
        )

        # Destinations & Tourist Places
        valparai, _ = Destination.objects.get_or_create(
            name="Valparai", state="Tamil Nadu", country="India",
            defaults={"description": "Misty tea estates, dams, and scenic hairpin bends in the Anamalai Hills."}
        )
        athirappilly, _ = Destination.objects.get_or_create(
            name="Athirappilly", state="Kerala", country="India",
            defaults={"description": "Home to the majestic Athirappilly Waterfalls surrounded by lush rainforest."}
        )
        munnar, _ = Destination.objects.get_or_create(
            name="Munnar", state="Kerala", country="India",
            defaults={"description": "Rolling tea plantations, misty valleys, and cool Western Ghats peaks."}
        )
        alleppey, _ = Destination.objects.get_or_create(
            name="Alleppey", state="Kerala", country="India",
            defaults={"description": "Serene Kerala backwaters, traditional houseboats, and palm-fringed beaches."}
        )

        places_seed = [
            (valparai, "Aliyar Dam", "Pollachi - Valparai Road", "1 Hour"),
            (valparai, "Monkey Falls", "Anamalai Tiger Reserve", "1 Hour"),
            (valparai, "Loam's View Point", "9th Hairpin Bend, Valparai", "45 Mins"),
            (athirappilly, "Athirappilly Waterfalls", "Chalakudy, Thrissur", "2 Hours"),
            (munnar, "Idly Hill View Point", "Munnar", "45 Mins"),
            (munnar, "Tea Garden Photo Point", "Munnar", "45 Mins"),
            (munnar, "Viri Para Waterfalls", "Munnar", "1 Hour"),
            (munnar, "Tiger Cave Tracking Centre", "Munnar", "1 Hour"),
            (munnar, "Kotta Para View Point", "Munnar", "1 Hour"),
            (munnar, "Spice Garden Shopping", "Munnar", "1 Hour"),
            (munnar, "Mattupatty Dam", "Munnar", "1.5 Hours"),
            (munnar, "Echo Point", "Munnar", "1 Hour"),
            (munnar, "Shooting Point", "Munnar", "1 Hour"),
            (munnar, "Kundala Dam", "Munnar", "1 Hour"),
            (alleppey, "Alleppey Boat House", "Alleppey Backwaters", "Overnight"),
            (alleppey, "Alleppey Beach", "Alleppey", "1.5 Hours"),
            (alleppey, "Roman Catholic Church", "Alleppey", "45 Mins"),
        ]
        place_map = {}
        for dest, pname, loc, dur in places_seed:
            p, _ = TouristPlace.objects.get_or_create(
                destination=dest, name=pname, defaults={"location": loc, "approximate_duration": dur}
            )
            place_map[pname] = p

        # Hotels
        hotel_valparai, _ = Hotel.objects.get_or_create(
            destination=valparai, name="Valparai Hilltop Residency",
            defaults={"address": "Valparai Main Road, Tamil Nadu", "facilities": ["Breakfast", "Parking", "Hot Water"]}
        )
        HotelRoomType.objects.get_or_create(
            hotel=hotel_valparai, room_category="Deluxe Room", sharing_type="2 Sharing Basis",
            defaults={"price": 4500, "meal_plan": "Breakfast only"}
        )
        hotel_munnar, _ = Hotel.objects.get_or_create(
            destination=munnar, name="Munnar Tea Valley Resort",
            defaults={"address": "Chithirapuram, Munnar, Kerala", "facilities": ["Breakfast", "Wi-Fi", "Valley View"]}
        )
        HotelRoomType.objects.get_or_create(
            hotel=hotel_munnar, room_category="Deluxe Valley Room", sharing_type="2 Sharing Basis",
            defaults={"price": 5500, "meal_plan": "Breakfast"}
        )
        hotel_alleppey, _ = Hotel.objects.get_or_create(
            destination=alleppey, name="Alleppey Deluxe Houseboat",
            defaults={"address": "Finishing Point Jetty, Alleppey", "facilities": ["All Meals", "AC Bedrooms", "Upper Deck"]}
        )
        HotelRoomType.objects.get_or_create(
            hotel=hotel_alleppey, room_category="Deluxe Private Houseboat", sharing_type="2 Sharing Basis",
            defaults={"price": 9500, "meal_plan": "Breakfast, Lunch & Dinner"}
        )

        # Vehicles
        tempo, _ = Vehicle.objects.get_or_create(
            name="Force Tempo Traveller", vehicle_type="Tempo traveller",
            defaults={"seating_capacity": 12, "base_price": 18000, "pricing_details": "Includes toll, parking & driver allowance"}
        )
        sedan, _ = Vehicle.objects.get_or_create(
            name="Swift Dzire / Etios", vehicle_type="Sedan",
            defaults={"seating_capacity": 4, "base_price": 12000, "pricing_details": "AC Sedan cab with driver allowance"}
        )

        # Activities & Packages
        Activity.objects.get_or_create(
            destination=munnar, name="Jeep Safari", defaults={"price": 2500, "description": "Off-road Jeep Safari covering Idly Hill, Viri Para & Kotta Para."}
        )
        Package.objects.get_or_create(
            destination=valparai, name="Valparai - Athirappilly 2N/3D",
            defaults={"duration": "2 Nights / 3 Days", "package_price": 67500, "included_services": ["Accommodation", "Breakfast", "Tempo Traveller", "5% GST"]}
        )

        # Sample Customers & Reference Itineraries (only if none exist)
        if not Itinerary.objects.exists():
            c1 = Customer.objects.create(
                name="Mr Abishek", mobile="9876543210", email="abishek@example.com", followup_employee=shobana_emp
            )
            it1 = Itinerary.objects.create(
                title="Valparai - Athirappilly Tour",
                short_description="2 Nights / 3 Days Scenic Hills & Waterfalls Getaway",
                customer=c1,
                followup_employee=shobana_emp,
                created_by=emp_user,
                template=template,
                starting_location="Coimbatore",
                destination=valparai,
                destination_name="Valparai - Athirappilly",
                number_of_days=3,
                number_of_nights=2,
                adults=7,
                travel_type="Group Tour",
                selected_bank_account=company.bank_accounts[1] if len(company.bank_accounts) > 1 else {},
                payment_methods_text=company.default_payment_methods,
                status=Itinerary.Status.DRAFT,
            )
            d1 = ItineraryDay.objects.create(
                itinerary=it1, day_number=1, title="Transfer to Valparai & Sightseeing",
                pickup_details="Coimbatore", transfer_details="Transfer to Valparai", night_stay="Night Stay in Hotel"
            )
            for idx, pname in enumerate(["Aliyar Dam", "Monkey Falls", "Loam's View Point"]):
                p = place_map[pname]
                ItineraryPlace.objects.create(day=d1, tourist_place=p, name=p.name, location=p.location, duration=p.approximate_duration, sort_order=idx)

            d2 = ItineraryDay.objects.create(
                itinerary=it1, day_number=2, title="Valparai to Athirappilly",
                breakfast_details="Breakfast", hotel_checkout="Check out hotel",
                transfer_details="Transfer to Athirappilly", hotel_checkin="Check in hotel", night_stay="Night Stay in Hotel"
            )
            p_ath = place_map["Athirappilly Waterfalls"]
            ItineraryPlace.objects.create(day=d2, tourist_place=p_ath, name=p_ath.name, location=p_ath.location, duration=p_ath.approximate_duration)

            ItineraryDay.objects.create(
                itinerary=it1, day_number=3, title="Departure to Coimbatore",
                breakfast_details="Breakfast", hotel_checkout="Check out hotel",
                transfer_details="Transfer to Coimbatore", notes="Drop Coimbatore"
            )
            ItineraryHotel.objects.create(
                itinerary=it1, hotel=hotel_valparai, hotel_name=hotel_valparai.name,
                destination_name="Valparai & Athirappilly", room_category="Standard / Deluxe",
                sharing_basis="2 Sharing Basis / 3 Sharing Basis", number_of_rooms=3, number_of_nights=2, meal_plan="Breakfast only"
            )
            ItineraryVehicle.objects.create(
                itinerary=it1, vehicle=tempo, vehicle_type="Tempo traveller", vehicle_name="Force Tempo Traveller",
                seating_capacity=12, pickup_location="Coimbatore", drop_location="Coimbatore",
                transportation_details="All possible sightseeing by Tempo Traveller cab"
            )
            ItineraryCost.objects.create(
                itinerary=it1, pricing_mode=ItineraryCost.PricingMode.GROUP,
                passengers_summary="7 Adults", accommodation_label="2 Sharing Basis / 3 Sharing Basis",
                transportation_label="Tempo traveller", food_label="Breakfast only",
                additional_activities_label="Nil", package_cost=67500, gst_percentage=0,
                final_total=67500, per_person_cost=9642.86, manual_override=True
            )
            for idx, txt in enumerate([
                "02 Night Accommodation at above mentioned hotel with breakfast",
                "Sightseeing and transfer mentioned in itinerary",
                "Pickup and drop from Coimbatore",
                "All toll tax, parking & driver allowance included",
                "All possible sightseeing by cab",
                "5% GST",
                "24 x 7 tour Assistance",
            ]):
                ItineraryInclusion.objects.create(itinerary=it1, text=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_exclusions):
                ItineraryExclusion.objects.create(itinerary=it1, text=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_important_notes):
                ItineraryTerm.objects.create(itinerary=it1, category=ItineraryTerm.Category.NOTE, content=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_payment_terms):
                ItineraryTerm.objects.create(itinerary=it1, category=ItineraryTerm.Category.PAYMENT_TERM, content=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_cancellation_notes):
                ItineraryTerm.objects.create(itinerary=it1, category=ItineraryTerm.Category.CANCELLATION_NOTE, content=txt, sort_order=idx)
            for idx, rule in enumerate(company.default_cancellation_rules):
                ItineraryTerm.objects.create(
                    itinerary=it1, category=ItineraryTerm.Category.CANCELLATION_RULE,
                    content=f"{rule['days_prior']}: {rule['charge_percentage']}",
                    days_prior=rule["days_prior"], charge_percentage=rule["charge_percentage"], sort_order=idx
                )
            it1.consistency_warnings = check_itinerary_consistency(it1)
            it1.save(update_fields=["consistency_warnings"])

        self.stdout.write(self.style.SUCCESS("Seeded initial data successfully."))
