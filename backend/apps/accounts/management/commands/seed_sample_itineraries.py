from datetime import date, timedelta
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import User
from apps.customers.models import Customer
from apps.destinations.models import Destination, TouristPlace
from apps.employees.models import Employee
from apps.hotels.models import Hotel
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
from apps.itineraries.services import build_public_snapshot, check_itinerary_consistency
from apps.itineraries.views import get_or_create_company_setting
from apps.sharing.models import ItineraryVersion, SharedLink, generate_customer_share_token
from apps.templates.models import Template
from apps.vehicles.models import Vehicle


class Command(BaseCommand):
    help = "Create and publish two complete sample itineraries with images."

    @transaction.atomic
    def handle(self, *args, **options):
        company = get_or_create_company_setting()
        emp_user = User.objects.filter(role=User.Role.EMPLOYEE, is_deleted=False).first() or User.objects.filter(role=User.Role.SUPER_ADMIN).first()
        emp_profile = Employee.objects.filter(is_deleted=False).first()

        munnar = Destination.objects.filter(name="Munnar").first()
        ooty = Destination.objects.filter(name="Ooty").first()
        tpl_teal = Template.objects.filter(slug="coastal-teal").first() or Template.objects.filter(is_default=True).first()
        tpl_emerald = Template.objects.filter(slug="emerald-forest").first() or Template.objects.filter(is_default=True).first()

        munnar_cover_rel = "itineraries/munnar_cover.jpg"
        ooty_cover_rel = "itineraries/ooty_hills.jpg"
        munnar_img = "/media/itineraries/munnar_cover.jpg"
        alleppey_img = "/media/itineraries/alleppey_houseboat.jpg"
        ooty_img = "/media/itineraries/ooty_hills.jpg"
        resort_img = "/media/itineraries/luxury_resort.jpg"

        # ---------------------------------------------------------
        # 1. Mr Akash — Munnar & Alleppey 3N/4D Honeymoon Tour
        # ---------------------------------------------------------
        c_akash, _ = Customer.objects.get_or_create(
            name="Mr Akash",
            mobile="9842211223",
            defaults={
                "email": "akash.k@example.com",
                "address": "RS Puram, Coimbatore",
                "followup_employee": emp_profile,
                "created_by": emp_user,
            },
        )
        it_akash = Itinerary.objects.filter(customer=c_akash, title__icontains="Munnar").first()
        if not it_akash:
            start_1 = date.today() + timedelta(days=14)
            it_akash = Itinerary.objects.create(
                title="Munnar & Alleppey Romantic Escape",
                short_description="3 Nights / 4 Days of Misty Tea Estates, Jeep Safari & Private Houseboat Backwaters",
                cover_image=munnar_cover_rel,
                customer=c_akash,
                followup_employee=emp_profile,
                created_by=emp_user,
                template=tpl_teal,
                starting_location="Ernakulam Railway Station",
                destination=munnar,
                destination_name="Munnar - Alleppey",
                start_date=start_1,
                end_date=start_1 + timedelta(days=3),
                number_of_days=4,
                number_of_nights=3,
                adults=2,
                children=0,
                infants=0,
                travel_type="Honeymoon Tour",
                welcome_message="We are pleased to welcome you as a valuable customer of ASPIRE HOLIDAYS. We hope your tour with us will be a memorable one.",
                show_bank_details=True,
                selected_bank_account=company.bank_accounts[0] if company.bank_accounts else {},
                payment_methods_text=company.default_payment_methods,
                consistency_confirmed=True,
                status=Itinerary.Status.PUBLISHED,
                current_version=1,
            )

            d1 = ItineraryDay.objects.create(
                itinerary=it_akash,
                day_number=1,
                date=start_1,
                title="Ernakulam to Munnar & Jeep Safari",
                starting_location="Ernakulam",
                pickup_details="Ernakulam Railway Station",
                transfer_details="Scenic drive to Munnar via Cheeyappara & Valara",
                activities_summary="Full-day off-road Jeep Safari covering viewpoints, waterfalls & spice gardens.",
                lunch_details="En-route Local Restaurant",
                hotel_checkin="Check in Munnar Resort",
                night_stay="Night Stay at Munnar",
            )
            for idx, (pname, dur, desc, imgs) in enumerate([
                ("Idly Hill View Point", "45 Mins", "Panoramic ridge overlooking Munnar hills.", [munnar_img]),
                ("Tea Garden Photo Point", "45 Mins", "Emerald green rolling tea estates.", [munnar_img]),
                ("Viri Para Waterfalls", "1 Hour", "Hidden rainforest cascade accessible via jeep.", [munnar_img]),
                ("Tiger Cave Tracking Centre", "1 Hour", "Scenic forest trail and viewpoint.", [munnar_img]),
                ("Kotta Para View Point", "1 Hour", "Misty valley sunrise/sunset ridge.", [munnar_img]),
                ("Spice Garden Shopping", "1 Hour", "Fresh cardamom, pepper & Kerala spices.", [munnar_img]),
            ]):
                tp = TouristPlace.objects.filter(name__iexact=pname).first()
                ItineraryPlace.objects.create(
                    day=d1, tourist_place=tp, name=pname, duration=dur, description=desc, images=imgs, sort_order=idx
                )

            d2 = ItineraryDay.objects.create(
                itinerary=it_akash,
                day_number=2,
                date=start_1 + timedelta(days=1),
                title="Munnar Dams & Valley Sightseeing",
                breakfast_details="Breakfast at Resort",
                night_stay="Night Stay at Munnar Resort",
            )
            for idx, (pname, dur, desc) in enumerate([
                ("Mattupatty Dam", "1.5 Hours", "Boating & scenic dam surrounded by shola hills."),
                ("Echo Point", "1 Hour", "Natural acoustic valley by the lakeside."),
                ("Shooting Point", "1 Hour", "Iconic misty meadow film location."),
                ("Kundala Dam", "1 Hour", "Arch dam famous for pedal boating."),
            ]):
                tp = TouristPlace.objects.filter(name__iexact=pname).first()
                ItineraryPlace.objects.create(
                    day=d2, tourist_place=tp, name=pname, duration=dur, description=desc, images=[munnar_img], sort_order=idx
                )

            d3 = ItineraryDay.objects.create(
                itinerary=it_akash,
                day_number=3,
                date=start_1 + timedelta(days=2),
                title="Munnar to Alleppey Private Houseboat",
                breakfast_details="Breakfast at Resort",
                hotel_checkout="Check out Munnar Resort",
                transfer_details="Transfer to Alleppey Backwaters",
                lunch_details="Traditional Kerala Lunch on Houseboat",
                dinner_details="Candlelight Dinner on Houseboat",
                hotel_checkin="12:00 PM Check-in Houseboat",
                night_stay="Overnight Stay in Alleppey Houseboat",
            )
            tp_hb = TouristPlace.objects.filter(name__icontains="Boat House").first()
            ItineraryPlace.objects.create(
                day=d3,
                tourist_place=tp_hb,
                name="Alleppey Backwater Houseboat Cruise",
                duration="Overnight",
                description="Private AC Deluxe Houseboat cruising Vembanad Lake & palm-lined canals.",
                images=[alleppey_img],
                sort_order=0,
            )

            d4 = ItineraryDay.objects.create(
                itinerary=it_akash,
                day_number=4,
                date=start_1 + timedelta(days=3),
                title="Alleppey Sightseeing & Ernakulam Departure",
                breakfast_details="Breakfast on Houseboat",
                hotel_checkout="09:00 AM Check out Houseboat",
                transfer_details="Drop at Ernakulam Railway Station",
            )
            for idx, (pname, dur, desc) in enumerate([
                ("Alleppey Beach", "1.5 Hours", "Golden sands & historic sea pier."),
                ("Roman Catholic Church", "45 Mins", "Historic coastal church in Alleppey."),
            ]):
                tp = TouristPlace.objects.filter(name__iexact=pname).first()
                ItineraryPlace.objects.create(
                    day=d4, tourist_place=tp, name=pname, duration=dur, description=desc, images=[alleppey_img], sort_order=idx
                )

            h_munnar = Hotel.objects.filter(destination=munnar).first()
            ItineraryHotel.objects.create(
                itinerary=it_akash,
                hotel=h_munnar,
                hotel_name=h_munnar.name if h_munnar else "Munnar Tea Valley Resort",
                destination_name="Munnar",
                room_category="Deluxe Valley Room",
                sharing_basis="2 Sharing Basis",
                number_of_rooms=1,
                number_of_nights=2,
                check_in_date=start_1,
                check_out_date=start_1 + timedelta(days=2),
                meal_plan="Breakfast",
                facilities=["Valley View", "Wi-Fi", "Breakfast", "Spa"],
                description="Luxury hill resort overlooking misty Munnar tea gardens.",
                images=[resort_img],
                sort_order=0,
            )
            ItineraryHotel.objects.create(
                itinerary=it_akash,
                hotel=None,
                hotel_name="Alleppey Deluxe Private Houseboat",
                destination_name="Alleppey",
                room_category="1 Bedroom AC Deluxe Houseboat",
                sharing_basis="2 Sharing Basis",
                number_of_rooms=1,
                number_of_nights=1,
                check_in_date=start_1 + timedelta(days=2),
                check_out_date=start_1 + timedelta(days=3),
                meal_plan="All Meals (Lunch, Dinner & Breakfast)",
                facilities=["Private Cruise", "AC Bedroom", "Upper Deck", "Kerala Cuisine"],
                description="Exclusive private wooden houseboat through Alleppey backwaters.",
                images=[alleppey_img],
                sort_order=1,
            )

            sedan = Vehicle.objects.filter(vehicle_type__icontains="Sedan").first()
            ItineraryVehicle.objects.create(
                itinerary=it_akash,
                vehicle=sedan,
                vehicle_type="Sedan",
                vehicle_name=sedan.name if sedan else "Swift Dzire / Etios",
                seating_capacity=4,
                pickup_location="Ernakulam Railway Station",
                drop_location="Ernakulam Railway Station",
                transportation_details="AC Sedan Cab for all transfers and sightseeing.",
            )

            ItineraryCost.objects.create(
                itinerary=it_akash,
                pricing_mode=ItineraryCost.PricingMode.GROUP,
                passengers_summary="2 Adults",
                accommodation_label="2 Sharing Basis",
                transportation_label="Sedan",
                food_label="Breakfast + Houseboat All Meals",
                additional_activities_label="Jeep Safari, Private Houseboat",
                package_cost=49500,
                gst_percentage=0,
                final_total=49500,
                per_person_cost=24750,
                manual_override=True,
            )

            for idx, txt in enumerate([
                "Pick up and Drop from Ernakulam Railway Station",
                "2 Nights stay at Munnar Resort with Breakfast",
                "1 Night Private Deluxe Houseboat Stay with All Meals",
                "Off-road Jeep Safari in Munnar",
                "All Sightseeing by AC Sedan Cab",
                "5% GST, Toll & Parking included",
                "Tour Assistance on Call 24/7",
            ]):
                ItineraryInclusion.objects.create(itinerary=it_akash, text=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_exclusions):
                ItineraryExclusion.objects.create(itinerary=it_akash, text=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_important_notes):
                ItineraryTerm.objects.create(itinerary=it_akash, category=ItineraryTerm.Category.NOTE, content=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_payment_terms):
                ItineraryTerm.objects.create(itinerary=it_akash, category=ItineraryTerm.Category.PAYMENT_TERM, content=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_cancellation_notes):
                ItineraryTerm.objects.create(itinerary=it_akash, category=ItineraryTerm.Category.CANCELLATION_NOTE, content=txt, sort_order=idx)
            for idx, rule in enumerate(company.default_cancellation_rules):
                ItineraryTerm.objects.create(
                    itinerary=it_akash,
                    category=ItineraryTerm.Category.CANCELLATION_RULE,
                    content=f"{rule['days_prior']}: {rule['charge_percentage']}",
                    days_prior=rule["days_prior"],
                    charge_percentage=rule["charge_percentage"],
                    sort_order=idx,
                )

            it_akash.consistency_warnings = check_itinerary_consistency(it_akash)
            it_akash.save(update_fields=["consistency_warnings"])
            snap1 = build_public_snapshot(it_akash, company)
            ItineraryVersion.objects.create(itinerary=it_akash, version_number=1, snapshot_data=snap1, published_by=emp_user, notes="Initial published version")
            SharedLink.objects.create(
                itinerary=it_akash,
                token=generate_customer_share_token(it_akash),
                created_by=emp_user,
            )

        # ---------------------------------------------------------
        # 2. Ms Priya & Family — Ooty & Coonoor 2N/3D Hill Escape
        # ---------------------------------------------------------
        c_priya, _ = Customer.objects.get_or_create(
            name="Ms Priya & Family",
            mobile="9894055667",
            defaults={
                "email": "priya.family@example.com",
                "address": "Anna Nagar, Chennai",
                "followup_employee": emp_profile,
                "created_by": emp_user,
            },
        )
        it_ooty = Itinerary.objects.filter(customer=c_priya, title__icontains="Ooty").first()
        if not it_ooty:
            start_2 = date.today() + timedelta(days=21)
            it_ooty = Itinerary.objects.create(
                title="Ooty & Coonoor Nilgiri Family Retreat",
                short_description="2 Nights / 3 Days of Botanical Gardens, Toy Train Ride, Doddabetta Peak & Pykara Lake",
                cover_image=ooty_cover_rel,
                customer=c_priya,
                followup_employee=emp_profile,
                created_by=emp_user,
                template=tpl_emerald,
                starting_location="Coimbatore",
                destination=ooty,
                destination_name="Ooty - Coonoor",
                start_date=start_2,
                end_date=start_2 + timedelta(days=2),
                number_of_days=3,
                number_of_nights=2,
                adults=4,
                children=2,
                infants=0,
                travel_type="Family Tour",
                welcome_message="Welcome to ASPIRE HOLIDAYS! We have curated a relaxing Nilgiri family hill-station holiday for you.",
                show_bank_details=True,
                selected_bank_account=company.bank_accounts[0] if company.bank_accounts else {},
                payment_methods_text=company.default_payment_methods,
                consistency_confirmed=True,
                status=Itinerary.Status.PUBLISHED,
                current_version=1,
            )

            o1 = ItineraryDay.objects.create(
                itinerary=it_ooty,
                day_number=1,
                date=start_2,
                title="Coimbatore to Ooty & Lake Sightseeing",
                starting_location="Coimbatore",
                pickup_details="Coimbatore Airport / Railway Station",
                transfer_details="Scenic drive via Mettupalayam & Coonoor Ghat",
                hotel_checkin="Check in Sterling Ooty Elk Hill",
                night_stay="Night Stay at Ooty",
            )
            for idx, (pname, dur, desc) in enumerate([
                ("Ooty Botanical Garden", "1.5 Hours", "55-acre terraced garden with rare flora & glasshouse."),
                ("Ooty Lake & Boat House", "1.5 Hours", "Pedal & motor boating on Ooty Lake."),
            ]):
                tp = TouristPlace.objects.filter(name__iexact=pname).first()
                ItineraryPlace.objects.create(
                    day=o1, tourist_place=tp, name=pname, duration=dur, description=desc, images=[ooty_img], sort_order=idx
                )

            o2 = ItineraryDay.objects.create(
                itinerary=it_ooty,
                day_number=2,
                date=start_2 + timedelta(days=1),
                title="Doddabetta Peak & Coonoor Heritage Toy Train",
                breakfast_details="Breakfast at Resort",
                activities_summary="Morning visit to Doddabetta Peak followed by heritage Nilgiri Toy Train ride to Coonoor.",
                night_stay="Night Stay at Ooty",
            )
            for idx, (pname, dur, desc) in enumerate([
                ("Doddabetta Peak", "1 Hour", "Highest peak in the Nilgiris with panoramic views."),
                ("Sim's Park", "1 Hour", "Botanical park & rose garden in Coonoor."),
                ("Dolphin's Nose Viewpoint", "1 Hour", "Cliff viewpoint overlooking Catherine Falls."),
            ]):
                tp = TouristPlace.objects.filter(name__iexact=pname).first()
                ItineraryPlace.objects.create(
                    day=o2, tourist_place=tp, name=pname, duration=dur, description=desc, images=[ooty_img], sort_order=idx
                )

            o3 = ItineraryDay.objects.create(
                itinerary=it_ooty,
                day_number=3,
                date=start_2 + timedelta(days=2),
                title="Pykara Waterfalls & Coimbatore Departure",
                breakfast_details="Breakfast at Resort",
                hotel_checkout="Check out Hotel",
                transfer_details="Drop at Coimbatore Airport / Railway Station",
            )
            tp_pyk = TouristPlace.objects.filter(name__icontains="Pykara").first()
            ItineraryPlace.objects.create(
                day=o3,
                tourist_place=tp_pyk,
                name="Pykara Waterfalls & Lake",
                duration="2 Hours",
                description="Scenic waterfalls and speed boating before return transfer.",
                images=[ooty_img],
                sort_order=0,
            )

            h_ooty = Hotel.objects.filter(destination=ooty).first()
            ItineraryHotel.objects.create(
                itinerary=it_ooty,
                hotel=h_ooty,
                hotel_name=h_ooty.name if h_ooty else "Sterling Ooty Elk Hill",
                destination_name="Ooty",
                room_category="Premier Valley Room",
                sharing_basis="2 Sharing Basis",
                number_of_rooms=2,
                number_of_nights=2,
                check_in_date=start_2,
                check_out_date=start_2 + timedelta(days=2),
                meal_plan="Breakfast",
                facilities=["Valley View", "Wi-Fi", "Bonfire", "Restaurant"],
                description="Spacious family hill resort overlooking Ooty valley.",
                images=[resort_img],
                sort_order=0,
            )

            innova = Vehicle.objects.filter(name__icontains="Innova").first()
            ItineraryVehicle.objects.create(
                itinerary=it_ooty,
                vehicle=innova,
                vehicle_type="SUV",
                vehicle_name=innova.name if innova else "Toyota Innova Crysta",
                seating_capacity=7,
                pickup_location="Coimbatore",
                drop_location="Coimbatore",
                transportation_details="AC Toyota Innova Crysta for entire Nilgiri family tour.",
            )

            ItineraryCost.objects.create(
                itinerary=it_ooty,
                pricing_mode=ItineraryCost.PricingMode.GROUP,
                passengers_summary="4 Adults, 2 Children",
                accommodation_label="2 Premier Valley Rooms (2 Sharing)",
                transportation_label="Toyota Innova Crysta (SUV)",
                food_label="Breakfast only",
                additional_activities_label="Nilgiri Toy Train Tickets",
                package_cost=34500,
                gst_percentage=0,
                final_total=34500,
                per_person_cost=5750,
                manual_override=True,
            )

            for idx, txt in enumerate([
                "Pickup and drop from Coimbatore Airport / Railway Station",
                "2 Nights Accommodation at Sterling Ooty Elk Hill with Breakfast",
                "All Sightseeing & Transfers by AC Toyota Innova Crysta",
                "Nilgiri Mountain Toy Train Tickets (Ooty - Coonoor)",
                "All toll tax, parking & driver allowance included",
                "5% GST & 24x7 Tour Assistance",
            ]):
                ItineraryInclusion.objects.create(itinerary=it_ooty, text=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_exclusions):
                ItineraryExclusion.objects.create(itinerary=it_ooty, text=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_important_notes):
                ItineraryTerm.objects.create(itinerary=it_ooty, category=ItineraryTerm.Category.NOTE, content=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_payment_terms):
                ItineraryTerm.objects.create(itinerary=it_ooty, category=ItineraryTerm.Category.PAYMENT_TERM, content=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_cancellation_notes):
                ItineraryTerm.objects.create(itinerary=it_ooty, category=ItineraryTerm.Category.CANCELLATION_NOTE, content=txt, sort_order=idx)
            for idx, rule in enumerate(company.default_cancellation_rules):
                ItineraryTerm.objects.create(
                    itinerary=it_ooty,
                    category=ItineraryTerm.Category.CANCELLATION_RULE,
                    content=f"{rule['days_prior']}: {rule['charge_percentage']}",
                    days_prior=rule["days_prior"],
                    charge_percentage=rule["charge_percentage"],
                    sort_order=idx,
                )

            it_ooty.consistency_warnings = check_itinerary_consistency(it_ooty)
            it_ooty.save(update_fields=["consistency_warnings"])
            snap2 = build_public_snapshot(it_ooty, company)
            ItineraryVersion.objects.create(itinerary=it_ooty, version_number=1, snapshot_data=snap2, published_by=emp_user, notes="Initial published version")
            SharedLink.objects.create(
                itinerary=it_ooty,
                token=generate_customer_share_token(it_ooty),
                created_by=emp_user,
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Sample itineraries ready! Total itineraries: {Itinerary.objects.filter(is_deleted=False).count()}"
            )
        )
