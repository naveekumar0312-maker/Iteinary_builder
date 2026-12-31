from django.core.files.storage import default_storage
from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsSuperAdmin, log_activity
from apps.sharing.models import ItineraryVersion, SharedLink, generate_customer_share_token
from apps.templates.models import Template
from .models import CompanySetting, Itinerary
from .serializers import (
    CompanySettingSerializer,
    ItineraryDetailSerializer,
    ItineraryListSerializer,
)
from .services import build_public_snapshot, check_itinerary_consistency


def get_or_create_company_setting() -> CompanySetting:
    setting = CompanySetting.objects.first()
    if setting:
        return setting
    return CompanySetting.objects.create(
        company_name="Aspire Holidays",
        tagline="Go anywhere...",
        legal_entity_name="A Unit of ASPIRE TOURISM INDIA PRIVATE LIMITED",
        address="5A, Munnusamy Garden Street Behind Audi Showroom, Avinashi Road, Coimbatore - 641018",
        phone="",
        mobile="93622 - 66666",
        email="info@aspireholidays.in",
        website="www.aspireholidays.in",
        gstin="33AAQCA5146C1ZW",
        support_contact="+91 93622 66666",
        services_summary=[
            "Domestic/International Tours",
            "Corporate, Family and Honeymoon Tours",
            "School Tours",
            "College Tours",
            "Group and Adventure Trips",
            "Ticketing, Passport and Visa Services",
        ],
        bank_accounts=[
            {
                "id": "hdfc-main",
                "label": "HDFC Bank (Primary)",
                "beneficiary_name": "ASPIRE TOURISM INDIA PVT. LTD.",
                "bank_name": "HDFC BANK",
                "account_no": "50200031840321",
                "ifsc_code": "HDFC0001250",
                "currency": "INR",
                "branch_address": "Avinashi Road, Coimbatore, Tamil Nadu 641018.",
                "is_default": True,
            },
            {
                "id": "idfc-main",
                "label": "IDFC Bank",
                "beneficiary_name": "ASPIRE TOURISM INDIA PVT. LTD.",
                "bank_name": "IDFC BANK",
                "account_no": "10281610523",
                "ifsc_code": "IDFB0080523",
                "currency": "INR",
                "branch_address": "Avinashi Road, Coimbatore, Tamil Nadu 641018.",
                "is_default": False,
            },
        ],
        default_payment_terms=[
            "The guest will have to make the 50% payment for confirming the services.",
            "The guest will have to make the full payment before tour departure.",
            "Any hike in visa fee/VFS fees or increases in government tax are not under the company's control. Therefore, any such additional charges shall be paid by the guest.",
        ],
        default_cancellation_notes=[
            "If the guest decides to cancel the tour for any reason whatsoever then she/he shall give a written application to the company within a specified time limit along with the original receipt issued by the Company. Such cancellation will attract the cancellation charges stated hereunder.",
            "Cancellation charges will be calculated on Gross Tour cost and the cancellation charges shall depend on date of departure & the date of cancellation.",
        ],
        default_cancellation_rules=[
            {"days_prior": "10 Days Before", "charge_percentage": "25%"},
            {"days_prior": "5 Days Before", "charge_percentage": "50%"},
            {"days_prior": "2 Days Before", "charge_percentage": "75%"},
            {"days_prior": "24 hrs. / No Show", "charge_percentage": "100%"},
        ],
        default_inclusions=[
            "GST",
            "Accommodation in comfortable and convenient hotels.",
            "Train Tickets",
            "If Entrance fees of all sightseeing places as mentioned in the Tariff Chart.",
            "Our Tour Manager Services from Day 1 Meeting point to till the dropping point on the last day.",
            "If the Package includes food, we provide all meals – Breakfast, Lunch, and Dinner as per (Our Menu) mentioned in the Tariff Chart.",
            "If the Package includes any additional activities.",
            "If the package includes any, Bus or Train or Flight Tickets.",
            "Toll, parking, fuel, drivers Bata, and all applicable taxes.",
            "Travel by comfortable A/c or Non A/c coach / Vehicle as per the tour itinerary.",
            "If any unavoidable circumstances alternative Hotels and vehicles will be provided.",
        ],
        default_exclusions=[
            "Any extra expense such as route change, Personal expenses, laundry, telephone calls, tips, liquor, food or drink which is not part of a set group menu.",
            "Additional sightseeing or usage of vehicle not mention in the itinerary.",
            "Any up gradation in Hotel room category.",
            "Any extra cost incurred on behalf of an individual due to illness, accident, hospitalization, or any personal emergency.",
            "Any services or activity charges other than those included in the tour itinerary.",
        ],
        default_important_notes=[
            "Under unavoidable circumstances itineraries may be changed or reversed, however all inclusions in the itinerary will remain same.",
            "Tour manager will meet as per the above designated points. Kindly reconfirm the details with our travel advisor 1 week prior to departure.",
            "Any delay due to natural calamities or any mechanical complaints company will not be responsible for delay. Your safety will be ensured and resolved accordingly.",
        ],
    )


class CompanySettingView(APIView):
    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated()]
        return [IsSuperAdmin()]

    def get(self, request):
        setting = get_or_create_company_setting()
        return Response(CompanySettingSerializer(setting, context={"request": request}).data)

    def put(self, request):
        setting = get_or_create_company_setting()
        serializer = CompanySettingSerializer(setting, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_activity(request, "UPDATE_COMPANY_SETTINGS", "CompanySetting", setting.pk, "Updated company settings")
        return Response(serializer.data)

    def patch(self, request):
        return self.put(request)


class ItineraryMediaUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        f = request.FILES.get("file") or request.FILES.get("image")
        if not f:
            return Response({"detail": "No file provided."}, status=status.HTTP_400_BAD_REQUEST)
        saved_path = default_storage.save(f"itineraries/uploads/{f.name}", f)
        url = request.build_absolute_uri(default_storage.url(saved_path))
        return Response({"url": url, "path": saved_path}, status=status.HTTP_201_CREATED)


class ItineraryViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ["status", "customer", "followup_employee", "destination"]
    search_fields = ["itinerary_code", "title", "destination_name", "customer__name", "customer__mobile"]

    def get_queryset(self):  # type: ignore[override]
        qs = (
            Itinerary.objects.select_related(
                "customer", "followup_employee__user", "destination", "template", "cost"
            )
            .prefetch_related("days__places", "hotels", "vehicles", "inclusions", "exclusions", "terms", "shared_links")
            .filter(is_deleted=False)
        )
        user = self.request.user
        if getattr(user, "role", None) == User.Role.EMPLOYEE:
            profile = getattr(user, "employee_profile", None)
            if profile:
                return qs.filter(created_by=user) | qs.filter(followup_employee=profile)
            return qs.filter(created_by=user)
        return qs

    def get_serializer_class(self):  # type: ignore[override]
        if self.action == "list":
            return ItineraryListSerializer
        return ItineraryDetailSerializer

    def perform_create(self, serializer):
        template = serializer.validated_data.get("template") or Template.objects.filter(is_default=True).first()
        itinerary = serializer.save(created_by=self.request.user, template=template)
        log_activity(self.request, "CREATE_ITINERARY", "Itinerary", itinerary.id, f"Created {itinerary.itinerary_code}")

    def perform_update(self, serializer):
        itinerary = serializer.save()
        log_activity(self.request, "UPDATE_ITINERARY", "Itinerary", itinerary.id, f"Updated {itinerary.itinerary_code}")

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.is_deleted = True
        instance.deleted_at = timezone.now()
        instance.save(update_fields=["is_deleted", "deleted_at"])
        log_activity(request, "DELETE_ITINERARY", "Itinerary", instance.id, f"Soft-deleted {instance.itinerary_code}")
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get"], url_path="preview")
    def preview(self, request, pk=None):
        itinerary = self.get_object()
        company = get_or_create_company_setting()
        snapshot = build_public_snapshot(itinerary, company, request=request)
        return Response(
            {
                "snapshot": snapshot,
                "consistency_warnings": check_itinerary_consistency(itinerary),
            }
        )

    @action(detail=True, methods=["post"], url_path="publish")
    @transaction.atomic
    def publish(self, request, pk=None):
        itinerary = self.get_object()
        warnings = check_itinerary_consistency(itinerary)
        confirm_warnings = bool(request.data.get("confirm_warnings", False))
        if warnings and not confirm_warnings and not itinerary.consistency_confirmed:
            return Response(
                {
                    "detail": "Consistency warnings detected. Please review and confirm before publishing.",
                    "consistency_warnings": warnings,
                    "requires_confirmation": True,
                },
                status=status.HTTP_409_CONFLICT,
            )

        if confirm_warnings:
            itinerary.consistency_confirmed = True

        company = get_or_create_company_setting()
        next_version = itinerary.current_version + 1
        itinerary.current_version = next_version
        itinerary.status = Itinerary.Status.PUBLISHED
        itinerary.consistency_warnings = warnings
        itinerary.save(
            update_fields=["current_version", "status", "consistency_confirmed", "consistency_warnings"]
        )

        snapshot = build_public_snapshot(itinerary, company, request=request)
        ItineraryVersion.objects.create(
            itinerary=itinerary,
            version_number=next_version,
            snapshot_data=snapshot,
            published_by=request.user,
            notes=request.data.get("notes", f"Published version {next_version}"),
        )

        link = itinerary.shared_links.filter(status=SharedLink.Status.ACTIVE).first()
        if not link:
            link = SharedLink.objects.create(
                itinerary=itinerary,
                token=generate_customer_share_token(itinerary),
                created_by=request.user,
            )

        log_activity(
            request,
            "PUBLISH_ITINERARY",
            "Itinerary",
            itinerary.id,
            f"Published {itinerary.itinerary_code} v{next_version}",
        )
        return Response(
            {
                "itinerary_code": itinerary.itinerary_code,
                "version": next_version,
                "share_token": link.token,
                "snapshot": snapshot,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="handover")
    def handover(self, request, pk=None):
        itinerary = self.get_object()
        emp_id = request.data.get("employee_id")
        if not emp_id:
            return Response({"detail": "employee_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        from apps.employees.models import Employee
        emp = Employee.objects.filter(pk=emp_id, is_deleted=False).select_related("user").first()
        if not emp:
            return Response({"detail": "Employee not found."}, status=status.HTTP_404_NOT_FOUND)
        itinerary.followup_employee = emp
        if emp.user:
            itinerary.created_by = emp.user
        itinerary.save(update_fields=["followup_employee", "created_by", "updated_at"])
        log_activity(
            request,
            "HANDOVER_ITINERARY",
            "Itinerary",
            itinerary.pk,
            f"Handed over '{itinerary.title}' to {(emp.user.get_full_name() or emp.user.email) if emp.user else emp.employee_code}",
        )
        return Response({"detail": "Itinerary handed over successfully.", "followup_employee": emp.id})

    @action(detail=True, methods=["post"], url_path="duplicate")
    @transaction.atomic
    def duplicate(self, request, pk=None):
        src = self.get_object()
        from .models import (
            ItineraryCost,
            ItineraryDay,
            ItineraryExclusion,
            ItineraryHotel,
            ItineraryInclusion,
            ItineraryPlace,
            ItineraryTerm,
            ItineraryVehicle,
        )

        clone = Itinerary.objects.create(
            title=f"{src.title} (Copy)",
            short_description=src.short_description,
            cover_image=src.cover_image,
            customer=src.customer,
            followup_employee=src.followup_employee,
            created_by=request.user,
            template=src.template,
            starting_location=src.starting_location,
            destination=src.destination,
            destination_name=src.destination_name,
            start_date=src.start_date,
            end_date=src.end_date,
            number_of_days=src.number_of_days,
            number_of_nights=src.number_of_nights,
            adults=src.adults,
            children=src.children,
            infants=src.infants,
            travel_type=src.travel_type,
            special_requirements=src.special_requirements,
            welcome_message=src.welcome_message,
            status=Itinerary.Status.DRAFT,
            show_bank_details=src.show_bank_details,
            selected_bank_account=src.selected_bank_account,
            payment_methods_text=src.payment_methods_text,
        )

        for d in src.days.prefetch_related("places").all():
            new_day = ItineraryDay.objects.create(
                itinerary=clone,
                day_number=d.day_number,
                date=d.date,
                title=d.title,
                starting_location=d.starting_location,
                pickup_details=d.pickup_details,
                transfer_details=d.transfer_details,
                activities_summary=d.activities_summary,
                breakfast_details=d.breakfast_details,
                lunch_details=d.lunch_details,
                dinner_details=d.dinner_details,
                hotel_checkin=d.hotel_checkin,
                hotel_checkout=d.hotel_checkout,
                night_stay=d.night_stay,
                notes=d.notes,
            )
            for p in d.places.all():
                ItineraryPlace.objects.create(
                    day=new_day,
                    tourist_place=p.tourist_place,
                    name=p.name,
                    description=p.description,
                    location=p.location,
                    duration=p.duration,
                    notes=p.notes,
                    images=p.images,
                    sort_order=p.sort_order,
                )

        for h in src.hotels.all():
            ItineraryHotel.objects.create(
                itinerary=clone,
                hotel=h.hotel,
                hotel_name=h.hotel_name,
                destination_name=h.destination_name,
                room_category=h.room_category,
                sharing_basis=h.sharing_basis,
                number_of_rooms=h.number_of_rooms,
                number_of_nights=h.number_of_nights,
                check_in_date=h.check_in_date,
                check_out_date=h.check_out_date,
                meal_plan=h.meal_plan,
                facilities=h.facilities,
                description=h.description,
                images=h.images,
                additional_details=h.additional_details,
                sort_order=h.sort_order,
            )

        for v in src.vehicles.all():
            ItineraryVehicle.objects.create(
                itinerary=clone,
                vehicle=v.vehicle,
                vehicle_type=v.vehicle_type,
                vehicle_name=v.vehicle_name,
                seating_capacity=v.seating_capacity,
                pickup_location=v.pickup_location,
                drop_location=v.drop_location,
                transportation_details=v.transportation_details,
                transport_price=v.transport_price,
                additional_notes=v.additional_notes,
            )

        src_cost = getattr(src, "cost", None)
        if src_cost:
            ItineraryCost.objects.create(
                itinerary=clone,
                pricing_mode=src_cost.pricing_mode,
                passengers_summary=src_cost.passengers_summary,
                accommodation_label=src_cost.accommodation_label,
                transportation_label=src_cost.transportation_label,
                food_label=src_cost.food_label,
                additional_activities_label=src_cost.additional_activities_label,
                accommodation_cost=src_cost.accommodation_cost,
                transportation_cost=src_cost.transportation_cost,
                food_cost=src_cost.food_cost,
                package_cost=src_cost.package_cost,
                additional_activities_cost=src_cost.additional_activities_cost,
                gst_percentage=src_cost.gst_percentage,
                gst_amount=src_cost.gst_amount,
                other_charges=src_cost.other_charges,
                discount=src_cost.discount,
                final_total=src_cost.final_total,
                per_person_cost=src_cost.per_person_cost,
                manual_override=src_cost.manual_override,
                override_reason=src_cost.override_reason,
                currency=src_cost.currency,
            )

        for inc in src.inclusions.all():
            ItineraryInclusion.objects.create(itinerary=clone, text=inc.text, sort_order=inc.sort_order)
        for exc in src.exclusions.all():
            ItineraryExclusion.objects.create(itinerary=clone, text=exc.text, sort_order=exc.sort_order)
        for t in src.terms.all():
            ItineraryTerm.objects.create(
                itinerary=clone,
                category=t.category,
                title=t.title,
                content=t.content,
                days_prior=t.days_prior,
                charge_percentage=t.charge_percentage,
                sort_order=t.sort_order,
            )

        log_activity(request, "DUPLICATE_ITINERARY", "Itinerary", clone.pk, f"Duplicated {src.itinerary_code} -> {clone.itinerary_code}")
        return Response(ItineraryDetailSerializer(clone, context={"request": request}).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="versions")
    def versions(self, request, pk=None):
        itinerary = self.get_object()
        versions = itinerary.versions.select_related("published_by").all()
        return Response(
            [
                {
                    "id": v.id,
                    "version_number": v.version_number,
                    "published_by": (v.published_by.get_full_name() or v.published_by.email) if v.published_by else "",
                    "published_at": v.published_at,
                    "notes": v.notes,
                }
                for v in versions
            ]
        )
