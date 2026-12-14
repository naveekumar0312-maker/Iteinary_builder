from datetime import date, timedelta
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import User
from apps.customers.models import Customer
from apps.destinations.models import Destination
from apps.employees.models import Employee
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


class Command(BaseCommand):
    help = "Seed 3 published itineraries: 1-day, 4-day (3N/4D), and 6-day (5N/6D)."

    @transaction.atomic
    def handle(self, *args, **options):
        company = get_or_create_company_setting()
        emp_user = (
            User.objects.filter(role=User.Role.EMPLOYEE, is_deleted=False).first()
            or User.objects.filter(role=User.Role.SUPER_ADMIN).first()
        )
        emp_profile = Employee.objects.filter(is_deleted=False).first()
        tpl_default = Template.objects.filter(is_default=True).first()

        def add_common_terms(it, inclusions_list):
            for idx, txt in enumerate(inclusions_list):
                ItineraryInclusion.objects.create(itinerary=it, text=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_exclusions):
                ItineraryExclusion.objects.create(itinerary=it, text=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_important_notes):
                ItineraryTerm.objects.create(itinerary=it, category=ItineraryTerm.Category.NOTE, content=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_payment_terms):
                ItineraryTerm.objects.create(itinerary=it, category=ItineraryTerm.Category.PAYMENT_TERM, content=txt, sort_order=idx)
            for idx, txt in enumerate(company.default_cancellation_notes):
                ItineraryTerm.objects.create(itinerary=it, category=ItineraryTerm.Category.CANCELLATION_NOTE, content=txt, sort_order=idx)
            for idx, rule in enumerate(company.default_cancellation_rules):
                ItineraryTerm.objects.create(
                    itinerary=it,
                    category=ItineraryTerm.Category.CANCELLATION_RULE,
                    content=f"{rule['days_prior']}: {rule['charge_percentage']}",
                    days_prior=rule["days_prior"],
                    charge_percentage=rule["charge_percentage"],
                    sort_order=idx,
                )

        created_links = []

        # ---------------------------------------------------------
        # 1. SINGLE DAY (1D / 0N) — Mr Karthik
        # ---------------------------------------------------------
        c1, _ = Customer.objects.get_or_create(
            name="Mr Karthik",
            mobile="9840112233",
            defaults={"email": "karthik.c@example.com", "followup_employee": emp_profile, "created_by": emp_user},
        )
        if not Itinerary.objects.filter(customer=c1, number_of_days=1).exists():
            d_1 = date.today() + timedelta(days=7)
            dest_maha = Destination.objects.filter(name="Mahabalipuram").first()
            it1 = Itinerary.objects.create(
                title="Mahabalipuram Heritage One-Day Tour",
                short_description="Same-Day Return Coastal Heritage Trip covering Shore Temple, Pancha Rathas & Beach",
                cover_image="itineraries/alleppey_houseboat.jpg",
                customer=c1,
                followup_employee=emp_profile,
                created_by=emp_user,
                template=tpl_default,
                starting_location="Chennai",
                destination=dest_maha,
                destination_name="Mahabalipuram",
                start_date=d_1,
                end_date=d_1,
                number_of_days=1,
                number_of_nights=0,
                adults=4,
                travel_type="Family Tour",
                show_bank_details=True,
                selected_bank_account=company.bank_accounts[0] if company.bank_accounts else {},
                payment_methods_text=company.default_payment_methods,
                consistency_confirmed=True,
                status=Itinerary.Status.PUBLISHED,
                current_version=1,
            )
            day1 = ItineraryDay.objects.create(
                itinerary=it1,
                day_number=1,
                date=d_1,
                title="Chennai - Mahabalipuram Same-Day Sightseeing",
                pickup_details="Chennai (07:00 AM)",
                transfer_details="ECR Coastal Drive to Mahabalipuram & Evening Return",
                breakfast_details="Breakfast",
                lunch_details="Lunch",
            )
            for idx, (pname, slot, dur, desc) in enumerate([
                ("Shore Temple & Pancha Rathas", "Morning", "2.5 Hours", "UNESCO World Heritage Pallava rock-cut temples."),
                ("Arjuna's Penance & Krishna's Butterball", "Afternoon", "1.5 Hours", "Giant open-air bas-relief and balanced granite boulder."),
                ("Mahabalipuram Beach Sunset", "Evening", "1.5 Hours", "Relaxing coastal sunset before return drive to Chennai."),
            ]):
                ItineraryPlace.objects.create(
                    day=day1, name=pname, notes=slot, duration=dur, description=desc,
                    images=["/media/itineraries/alleppey_houseboat.jpg"], sort_order=idx
                )
            ItineraryVehicle.objects.create(
                itinerary=it1, vehicle_type="Sedan", vehicle_name="Swift Dzire AC",
                seating_capacity=4, pickup_location="Chennai", drop_location="Chennai",
                transportation_details="Full-day AC Sedan Cab with driver & ECR toll."
            )
            ItineraryCost.objects.create(
                itinerary=it1, pricing_mode="GROUP", passengers_summary="4 Adults",
                accommodation_label="", transportation_label="AC Sedan Cab",
                food_label="Breakfast, Lunch", additional_activities_label="Nil",
                override_reason="Tour Assistance", package_cost=6500, gst_percentage=0,
                final_total=6500, per_person_cost=1625, manual_override=True
            )
            add_common_terms(it1, ["Pickup and drop from Chennai", "AC Sedan Cab with toll & parking", "5% GST"])
            it1.consistency_warnings = check_itinerary_consistency(it1)
            it1.save(update_fields=["consistency_warnings"])
            ItineraryVersion.objects.create(itinerary=it1, version_number=1, snapshot_data=build_public_snapshot(it1, company), published_by=emp_user)
            lnk1 = SharedLink.objects.create(itinerary=it1, token=generate_customer_share_token(it1), created_by=emp_user)
            created_links.append(("1-Day", it1.title, lnk1.token))

        # ---------------------------------------------------------
        # 2. 4 DAYS (3N / 4D) — Mrs Divya & Family
        # ---------------------------------------------------------
        c2, _ = Customer.objects.get_or_create(
            name="Mrs Divya & Family",
            mobile="9842233445",
            defaults={"email": "divya.r@example.com", "followup_employee": emp_profile, "created_by": emp_user},
        )
        if not Itinerary.objects.filter(customer=c2, number_of_days=4).exists():
            d_4 = date.today() + timedelta(days=12)
            dest_mad = Destination.objects.filter(name="Madurai").first()
            it2 = Itinerary.objects.create(
                title="Madurai, Rameshwaram & Kanyakumari Spiritual Trail",
                short_description="3 Nights / 4 Days Sacred Tamil Nadu Temple & Coastal Circuit",
                cover_image="itineraries/ooty_hills.jpg",
                customer=c2,
                followup_employee=emp_profile,
                created_by=emp_user,
                template=tpl_default,
                starting_location="Madurai",
                destination=dest_mad,
                destination_name="Madurai - Rameshwaram - Kanyakumari",
                start_date=d_4,
                end_date=d_4 + timedelta(days=3),
                number_of_days=4,
                number_of_nights=3,
                adults=4,
                children=1,
                travel_type="Family Tour",
                show_bank_details=True,
                selected_bank_account=company.bank_accounts[0] if company.bank_accounts else {},
                payment_methods_text=company.default_payment_methods,
                consistency_confirmed=True,
                status=Itinerary.Status.PUBLISHED,
                current_version=1,
            )
            days_4_spec = [
                (1, "Arrival at Madurai & Meenakshi Temple", "Madurai Junction", "Transfer to Hotel", "", "Check in Heritage Madurai", "Night Stay at Madurai", [("Meenakshi Amman Temple", "Evening", "2.5 Hours")]),
                (2, "Madurai to Rameshwaram & Pamban Bridge", "", "Drive to Rameshwaram Island", "Breakfast", "Check in Daiwik Hotel", "Night Stay at Rameshwaram", [("Ramanathaswamy Temple", "Afternoon", "2 Hours"), ("Dhanushkodi Beach", "Evening", "2 Hours")]),
                (3, "Rameshwaram to Kanyakumari Sunset", "", "Drive to Kanyakumari", "Breakfast", "Check in Sparsa Resort", "Night Stay at Kanyakumari", [("Vivekananda Rock Memorial", "Afternoon", "2 Hours"), ("Triveni Sangam Sunset", "Evening", "1 Hour")]),
                (4, "Sunrise & Departure", "", "Drop at Kanyakumari / Madurai", "Breakfast", "", "", []),
            ]
            for dnum, dtitle, pick, trans, brk, chk, stay, pls in days_4_spec:
                day_obj = ItineraryDay.objects.create(
                    itinerary=it2, day_number=dnum, date=d_4 + timedelta(days=dnum - 1),
                    title=dtitle, pickup_details=pick, transfer_details=trans,
                    breakfast_details=brk, hotel_checkin=chk, night_stay=stay
                )
                for idx, (pn, sl, dr) in enumerate(pls):
                    ItineraryPlace.objects.create(
                        day=day_obj, name=pn, notes=sl, duration=dr,
                        images=["/media/itineraries/ooty_hills.jpg"], sort_order=idx
                    )
            ItineraryHotel.objects.create(
                itinerary=it2, hotel_name="Heritage Madurai / Daiwik / Sparsa",
                destination_name="Madurai, Rameshwaram & Kanyakumari",
                room_category="Deluxe Family Room", sharing_basis="2 Sharing Basis",
                number_of_rooms=2, number_of_nights=3, meal_plan="Breakfast",
                images=["/media/itineraries/luxury_resort.jpg"]
            )
            ItineraryVehicle.objects.create(
                itinerary=it2, vehicle_type="SUV", vehicle_name="Toyota Innova Crysta",
                seating_capacity=7, pickup_location="Madurai", drop_location="Madurai",
                transportation_details="AC Toyota Innova Crysta for 4 days."
            )
            ItineraryCost.objects.create(
                itinerary=it2, pricing_mode="GROUP", passengers_summary="4 Adults, 1 Child",
                accommodation_label="2 Deluxe Rooms (3 Nights)", transportation_label="Toyota Innova Crysta",
                food_label="Breakfast", additional_activities_label="Ferry Ride at Kanyakumari",
                override_reason="24x7 Tour Assistance", package_cost=32500, gst_percentage=0,
                final_total=32500, per_person_cost=6500, manual_override=True
            )
            add_common_terms(it2, company.default_inclusions[:6])
            it2.consistency_warnings = check_itinerary_consistency(it2)
            it2.save(update_fields=["consistency_warnings"])
            ItineraryVersion.objects.create(itinerary=it2, version_number=1, snapshot_data=build_public_snapshot(it2, company), published_by=emp_user)
            lnk2 = SharedLink.objects.create(itinerary=it2, token=generate_customer_share_token(it2), created_by=emp_user)
            created_links.append(("4-Day", it2.title, lnk2.token))

        # ---------------------------------------------------------
        # 3. 6 DAYS (5N / 6D) — Mr Arjun & Friends
        # ---------------------------------------------------------
        c3, _ = Customer.objects.get_or_create(
            name="Mr Arjun & Friends",
            mobile="9843099887",
            defaults={"email": "arjun.group@example.com", "followup_employee": emp_profile, "created_by": emp_user},
        )
        if not Itinerary.objects.filter(customer=c3, number_of_days=6).exists():
            d_6 = date.today() + timedelta(days=20)
            dest_mun = Destination.objects.filter(name="Munnar").first()
            it3 = Itinerary.objects.create(
                title="Grand Kerala & Nilgiris Explorer",
                short_description="5 Nights / 6 Days Covering Kochi, Munnar, Thekkady, Alleppey Houseboat & Ooty",
                cover_image="itineraries/munnar_cover.jpg",
                customer=c3,
                followup_employee=emp_profile,
                created_by=emp_user,
                template=tpl_default,
                starting_location="Kochi",
                destination=dest_mun,
                destination_name="Kochi - Munnar - Thekkady - Alleppey - Ooty",
                start_date=d_6,
                end_date=d_6 + timedelta(days=5),
                number_of_days=6,
                number_of_nights=5,
                adults=10,
                travel_type="Group Tour",
                show_bank_details=True,
                selected_bank_account=company.bank_accounts[0] if company.bank_accounts else {},
                payment_methods_text=company.default_payment_methods,
                consistency_confirmed=True,
                status=Itinerary.Status.PUBLISHED,
                current_version=1,
            )
            days_6_spec = [
                (1, "Kochi Arrival & Transfer to Munnar", "Kochi Airport", "Drive to Munnar", "", "Check in Munnar Resort", "Night Stay at Munnar", [("Cheeyappara Waterfalls", "Afternoon", "1 Hour")], "/media/itineraries/munnar_cover.jpg"),
                (2, "Munnar Tea Gardens & National Park", "", "Full-day Munnar Sightseeing", "Breakfast", "", "Night Stay at Munnar", [("Eravikulam National Park", "Morning", "2.5 Hours"), ("Mattupatty Dam", "Afternoon", "1.5 Hours")], "/media/itineraries/munnar_cover.jpg"),
                (3, "Munnar to Thekkady Spice & Wildlife", "", "Drive to Thekkady", "Breakfast", "Check in Spice Village", "Night Stay at Thekkady", [("Periyar Lake Boat Safari", "Afternoon", "2 Hours"), ("Kalaripayattu Show", "Evening", "1.5 Hours")], "/media/itineraries/munnar_cover.jpg"),
                (4, "Thekkady to Alleppey Houseboat", "", "Drive to Alleppey Backwaters", "Breakfast", "Check in Private Houseboat", "Night Stay in Houseboat", [("Alleppey Backwater Cruise", "Afternoon", "Overnight")], "/media/itineraries/alleppey_houseboat.jpg"),
                (5, "Alleppey to Ooty Queen of Hills", "", "Scenic drive to Ooty", "Breakfast", "Check in Sterling Ooty", "Night Stay at Ooty", [("Ooty Lake", "Evening", "1.5 Hours")], "/media/itineraries/ooty_hills.jpg"),
                (6, "Ooty Sightseeing & Coimbatore Drop", "", "Drop at Coimbatore", "Breakfast", "", "", [("Ooty Botanical Garden", "Morning", "1.5 Hours")], "/media/itineraries/ooty_hills.jpg"),
            ]
            for dnum, dtitle, pick, trans, brk, chk, stay, pls, pimg in days_6_spec:
                day_obj = ItineraryDay.objects.create(
                    itinerary=it3, day_number=dnum, date=d_6 + timedelta(days=dnum - 1),
                    title=dtitle, pickup_details=pick, transfer_details=trans,
                    breakfast_details=brk, hotel_checkin=chk, night_stay=stay
                )
                for idx, (pn, sl, dr) in enumerate(pls):
                    ItineraryPlace.objects.create(
                        day=day_obj, name=pn, notes=sl, duration=dr, images=[pimg], sort_order=idx
                    )
            ItineraryHotel.objects.create(
                itinerary=it3, hotel_name="Blanket Munnar / Spice Village / Houseboat / Sterling Ooty",
                destination_name="Kerala & Ooty", room_category="Deluxe Rooms",
                sharing_basis="2 Sharing Basis", number_of_rooms=5, number_of_nights=5,
                meal_plan="Breakfast + Houseboat All Meals", images=["/media/itineraries/luxury_resort.jpg"]
            )
            ItineraryVehicle.objects.create(
                itinerary=it3, vehicle_type="Tempo traveller", vehicle_name="Tempo Traveller 17-Seater AC",
                seating_capacity=17, pickup_location="Kochi", drop_location="Coimbatore",
                transportation_details="17-Seater Pushback AC Tempo Traveller for 6 days."
            )
            ItineraryCost.objects.create(
                itinerary=it3, pricing_mode="GROUP", passengers_summary="10 Adults",
                accommodation_label="5 Deluxe Rooms (5 Nights)", transportation_label="Tempo Traveller 17-Seater",
                food_label="Breakfast", additional_activities_label="Periyar Boating, Houseboat Cruise",
                override_reason="Dedicated Tour Manager", package_cost=78000, gst_percentage=0,
                final_total=78000, per_person_cost=7800, manual_override=True
            )
            add_common_terms(it3, company.default_inclusions[:7])
            it3.consistency_warnings = check_itinerary_consistency(it3)
            it3.save(update_fields=["consistency_warnings"])
            ItineraryVersion.objects.create(itinerary=it3, version_number=1, snapshot_data=build_public_snapshot(it3, company), published_by=emp_user)
            lnk3 = SharedLink.objects.create(itinerary=it3, token=generate_customer_share_token(it3), created_by=emp_user)
            created_links.append(("6-Day", it3.title, lnk3.token))

        self.stdout.write(self.style.SUCCESS(f"Created {len(created_links)} itineraries: {created_links}"))
