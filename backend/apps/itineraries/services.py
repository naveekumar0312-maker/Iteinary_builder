from decimal import Decimal
import re


def check_itinerary_consistency(itinerary) -> list[dict]:
    """
    Detect inconsistencies (such as mismatched day/night counts or conflicting pickup/drop cities)
    and return warnings for employee confirmation instead of silently altering data.
    """
    warnings = []
    days = list(itinerary.days.order_by("day_number"))
    day_count = len(days)

    if day_count > 0 and itinerary.number_of_days != day_count:
        warnings.append(
            {
                "code": "DAYS_COUNT_MISMATCH",
                "field": "number_of_days",
                "severity": "warning",
                "message": (
                    f"Trip duration says {itinerary.number_of_days} day(s), "
                    f"but {day_count} day schedule(s) are entered."
                ),
            }
        )

    if itinerary.number_of_days > 0 and itinerary.number_of_nights not in (
        itinerary.number_of_days - 1,
        itinerary.number_of_days,
    ):
        warnings.append(
            {
                "code": "NIGHTS_DAYS_MISMATCH",
                "field": "number_of_nights",
                "severity": "warning",
                "message": (
                    f"{itinerary.number_of_nights} Night(s) / {itinerary.number_of_days} Day(s) "
                    f"is unusual. Please confirm if this is intentional."
                ),
            }
        )

    if itinerary.start_date and itinerary.end_date:
        span_days = (itinerary.end_date - itinerary.start_date).days + 1
        if span_days > 0 and span_days != itinerary.number_of_days:
            warnings.append(
                {
                    "code": "DATE_SPAN_MISMATCH",
                    "field": "start_date",
                    "severity": "warning",
                    "message": (
                        f"Selected dates ({itinerary.start_date} to {itinerary.end_date}) span "
                        f"{span_days} day(s), but Number of Days is {itinerary.number_of_days}."
                    ),
                }
            )

    # Check pickup/drop city consistency between Day 1 / Last Day, Vehicles, and Inclusions
    starting_loc = (itinerary.starting_location or "").strip().lower()
    if starting_loc and days:
        first_pickup = (days[0].pickup_details or "").strip().lower()
        if first_pickup and starting_loc not in first_pickup and first_pickup not in starting_loc:
            warnings.append(
                {
                    "code": "PICKUP_MISMATCH",
                    "field": "starting_location",
                    "severity": "warning",
                    "message": (
                        f"Trip starting location is '{itinerary.starting_location}', "
                        f"but Day 1 pickup says '{days[0].pickup_details}'."
                    ),
                }
            )

    inclusions_text = " ".join(inc.text.lower() for inc in itinerary.inclusions.all())
    for vehicle in itinerary.vehicles.all():
        if vehicle.pickup_location and inclusions_text:
            pickup_word = re.split(r"[\s,]+", vehicle.pickup_location.strip().lower())[0]
            if (
                "pick up" in inclusions_text or "pickup" in inclusions_text
            ) and pickup_word and len(pickup_word) > 3 and pickup_word not in inclusions_text:
                warnings.append(
                    {
                        "code": "INCLUSION_PICKUP_MISMATCH",
                        "field": "inclusions",
                        "severity": "warning",
                        "message": (
                            f"Transport pickup is '{vehicle.pickup_location}', which is not matched "
                            f"in the Package Inclusions pickup/drop line. Please confirm."
                        ),
                    }
                )

    cost = getattr(itinerary, "cost", None)
    if not cost or Decimal(cost.final_total or 0) <= 0:
        warnings.append(
            {
                "code": "ZERO_PACKAGE_COST",
                "field": "cost",
                "severity": "warning",
                "message": "Final package total is 0. Please confirm if this quotation is intentionally zero.",
            }
        )

    return warnings


def calculate_cost_totals(cost_data: dict, total_travellers: int, can_override: bool) -> dict:
    manual_override = bool(cost_data.get("manual_override", False)) and can_override
    accom = Decimal(str(cost_data.get("accommodation_cost") or 0))
    trans = Decimal(str(cost_data.get("transportation_cost") or 0))
    food = Decimal(str(cost_data.get("food_cost") or 0))
    pkg = Decimal(str(cost_data.get("package_cost") or 0))
    act = Decimal(str(cost_data.get("additional_activities_cost") or 0))
    other = Decimal(str(cost_data.get("other_charges") or 0))
    discount = Decimal(str(cost_data.get("discount") or 0))
    gst_pct = Decimal(str(cost_data.get("gst_percentage") or 0))

    subtotal = pkg if pkg > 0 else (accom + trans + food + act)
    taxable = max(Decimal("0"), subtotal + other - discount)
    gst_amount = (taxable * gst_pct / Decimal("100")).quantize(Decimal("0.01"))

    if not manual_override:
        final_total = (taxable + gst_amount).quantize(Decimal("0.01"))
    else:
        final_total = Decimal(str(cost_data.get("final_total") or 0)).quantize(Decimal("0.01"))

    pax = max(1, total_travellers)
    per_person = (final_total / Decimal(pax)).quantize(Decimal("0.01"))

    cost_data["gst_amount"] = gst_amount
    cost_data["final_total"] = final_total
    cost_data["per_person_cost"] = per_person
    cost_data["manual_override"] = manual_override
    return cost_data


def build_public_snapshot(itinerary, company_setting, request=None) -> dict:
    """
    Build a sanitized, customer-approved snapshot of the itinerary.
    Never exposes database IDs, internal notes, employee private info, or disabled bank details.
    """
    def abs_url(path_or_url: str) -> str:
        if not path_or_url:
            return ""
        return path_or_url

    cover_url = ""
    if itinerary.cover_image:
        cover_url = abs_url(itinerary.cover_image.url)
    elif itinerary.destination and itinerary.destination.cover_image:
        cover_url = abs_url(itinerary.destination.cover_image.url)

    logo_url = abs_url(company_setting.logo.url) if company_setting and company_setting.logo else ""

    cost = getattr(itinerary, "cost", None)
    days_data = []
    for day in itinerary.days.order_by("day_number"):
        places_data = []
        for p in day.places.order_by("sort_order", "id"):
            imgs = [abs_url(img) for img in (p.images or []) if img]
            if not imgs and p.tourist_place:
                imgs = [abs_url(ti.image.url) for ti in p.tourist_place.images.all()[:4]]
            places_data.append(
                {
                    "name": p.name,
                    "description": p.description,
                    "location": p.location,
                    "duration": p.duration,
                    "notes": p.notes,
                    "images": imgs,
                }
            )
        days_data.append(
            {
                "day_number": day.day_number,
                "date": day.date.isoformat() if day.date else None,
                "title": day.title,
                "starting_location": day.starting_location,
                "pickup_details": day.pickup_details,
                "transfer_details": day.transfer_details,
                "activities_summary": day.activities_summary,
                "breakfast_details": day.breakfast_details,
                "lunch_details": day.lunch_details,
                "dinner_details": day.dinner_details,
                "hotel_checkin": day.hotel_checkin,
                "hotel_checkout": day.hotel_checkout,
                "night_stay": day.night_stay,
                "notes": day.notes,
                "places": places_data,
            }
        )

    hotels_data = []
    for h in itinerary.hotels.order_by("sort_order", "id"):
        imgs = [abs_url(img) for img in (h.images or []) if img]
        if not imgs and h.hotel:
            imgs = [abs_url(hi.image.url) for hi in h.hotel.images.all()[:4]]
        hotels_data.append(
            {
                "hotel_name": h.hotel_name,
                "destination_name": h.destination_name,
                "room_category": h.room_category,
                "sharing_basis": h.sharing_basis,
                "number_of_rooms": h.number_of_rooms,
                "number_of_nights": h.number_of_nights,
                "check_in_date": h.check_in_date.isoformat() if h.check_in_date else None,
                "check_out_date": h.check_out_date.isoformat() if h.check_out_date else None,
                "meal_plan": h.meal_plan,
                "facilities": h.facilities or [],
                "description": h.description,
                "images": imgs,
                "additional_details": h.additional_details,
            }
        )

    vehicles_data = []
    for v in itinerary.vehicles.all():
        imgs = []
        if v.vehicle:
            imgs = [abs_url(vi.image.url) for vi in v.vehicle.images.all()[:3]]
        vehicles_data.append(
            {
                "vehicle_type": v.vehicle_type,
                "vehicle_name": v.vehicle_name,
                "seating_capacity": v.seating_capacity,
                "pickup_location": v.pickup_location,
                "drop_location": v.drop_location,
                "dep_time": v.dep_time,
                "arr_time": v.arr_time,
                "schedule_legs": v.schedule_legs or [],
                "transportation_details": v.transportation_details,
                "additional_notes": v.additional_notes,
                "images": imgs,
            }
        )

    terms_by_cat = {"NOTE": [], "PAYMENT_TERM": [], "CANCELLATION_NOTE": [], "CANCELLATION_RULE": [], "GENERAL_TERM": []}
    for t in itinerary.terms.order_by("sort_order", "id"):
        terms_by_cat.setdefault(t.category, []).append(
            {
                "title": t.title,
                "content": t.content,
                "days_prior": t.days_prior,
                "charge_percentage": t.charge_percentage,
            }
        )

    followup_name = ""
    if itinerary.followup_employee:
        followup_name = (
            itinerary.followup_employee.user.get_full_name()
            or itinerary.followup_employee.user.email
        )

    default_tpl = None
    if not itinerary.template:
        from apps.templates.models import Template
        default_tpl = Template.objects.filter(is_default=True).first()

    return {
        "itinerary_code": itinerary.itinerary_code,
        "version": itinerary.current_version or 1,
        "template_slug": itinerary.template.slug if itinerary.template else (default_tpl.slug if default_tpl else "editorial-navy"),
        "company": {
            "company_name": company_setting.company_name if company_setting else "Aspire Holidays",
            "tagline": company_setting.tagline if company_setting else "Go anywhere...",
            "legal_entity_name": company_setting.legal_entity_name if company_setting else "",
            "logo": logo_url,
            "address": company_setting.address if company_setting else "",
            "phone": company_setting.phone if company_setting else "",
            "mobile": company_setting.mobile if company_setting else "",
            "email": company_setting.email if company_setting else "",
            "website": company_setting.website if company_setting else "",
            "gstin": company_setting.gstin if company_setting else "",
            "support_contact": company_setting.support_contact if company_setting else "",
            "services_summary": company_setting.services_summary if company_setting else [],
        },
        "trip": {
            "title": itinerary.title,
            "short_description": itinerary.short_description,
            "cover_image": cover_url,
            "customer_name": itinerary.customer.name,
            "followup_person": followup_name,
            "trips_planned": (
                type(itinerary).objects.filter(followup_employee=itinerary.followup_employee, is_deleted=False).count()
                if itinerary.followup_employee_id
                else type(itinerary).objects.filter(is_deleted=False).count()
            ),
            "starting_location": itinerary.starting_location,
            "destination_name": itinerary.destination_name or (itinerary.destination.name if itinerary.destination else ""),
            "start_date": itinerary.start_date.isoformat() if itinerary.start_date else None,
            "end_date": itinerary.end_date.isoformat() if itinerary.end_date else None,
            "number_of_days": itinerary.number_of_days,
            "number_of_nights": itinerary.number_of_nights,
            "adults": itinerary.adults,
            "children": itinerary.children,
            "infants": itinerary.infants,
            "travel_type": itinerary.travel_type,
            "special_requirements": itinerary.special_requirements,
            "welcome_message": itinerary.welcome_message,
            "follow_up_employee_name": (
                (itinerary.followup_employee.user.get_full_name() or itinerary.followup_employee.user.email)
                if itinerary.followup_employee
                else ""
            ),
        },
        "days": days_data,
        "hotels": hotels_data,
        "vehicles": vehicles_data,
        "tariff": {
            "pricing_mode": cost.pricing_mode if cost else "GROUP",
            "passengers_summary": (cost.passengers_summary if cost and cost.passengers_summary else f"{itinerary.adults} Adults" + (f", {itinerary.children} Children" if itinerary.children else "")),
            "accommodation_label": cost.accommodation_label if cost else "",
            "transportation_label": cost.transportation_label if cost else "",
            "food_label": cost.food_label if cost else "",
            "additional_activities_label": cost.additional_activities_label if cost else "Nil",
            "override_reason": cost.override_reason if cost else "",
            "accommodation_cost": str(cost.accommodation_cost) if cost else "0.00",
            "transportation_cost": str(cost.transportation_cost) if cost else "0.00",
            "food_cost": str(cost.food_cost) if cost else "0.00",
            "package_cost": str(cost.package_cost) if cost else "0.00",
            "additional_activities_cost": str(cost.additional_activities_cost) if cost else "0.00",
            "gst_percentage": str(cost.gst_percentage) if cost else "5.00",
            "gst_amount": str(cost.gst_amount) if cost else "0.00",
            "other_charges": str(cost.other_charges) if cost else "0.00",
            "discount": str(cost.discount) if cost else "0.00",
            "final_total": str(cost.final_total) if cost else "0.00",
            "per_person_cost": str(cost.per_person_cost) if cost else "0.00",
            "currency": cost.currency if cost else "INR",
        },
        "inclusions": [i.text for i in itinerary.inclusions.order_by("sort_order", "id")],
        "exclusions": [e.text for e in itinerary.exclusions.order_by("sort_order", "id")],
        "important_notes": [n["content"] for n in terms_by_cat["NOTE"]],
        "payment_terms": [p["content"] for p in terms_by_cat["PAYMENT_TERM"]],
        "payment_methods_text": itinerary.payment_methods_text,
        "closing_note": getattr(itinerary, "closing_note", "") or "*** Expecting your esteemed presence with us ***\nTHANK YOU",
        "show_bank_details": itinerary.show_bank_details,
        "bank_details": itinerary.selected_bank_account if itinerary.show_bank_details else None,
        "cancellation_notes": [c["content"] for c in terms_by_cat["CANCELLATION_NOTE"]],
        "cancellation_rules": terms_by_cat["CANCELLATION_RULE"],
        "general_terms": [g["content"] for g in terms_by_cat["GENERAL_TERM"]],
    }
