from decimal import Decimal, InvalidOperation
import io
import openpyxl

from apps.activities.models import Activity, Package, Restaurant
from apps.destinations.models import Destination, TouristPlace
from apps.hotels.models import Hotel, HotelRoomType
from apps.vehicles.models import Vehicle

MODULE_SCHEMAS = {
    "destinations": ["name", "state", "country", "description"],
    "tourist_places": ["destination", "name", "location", "approximate_duration", "opening_hours", "description", "notes"],
    "hotels": ["destination", "name", "address", "room_category", "sharing_type", "price", "meal_plan", "facilities", "description"],
    "vehicles": ["name", "vehicle_type", "seating_capacity", "base_price", "pricing_details", "description"],
    "restaurants": ["destination", "name", "food_category", "description"],
    "activities": ["destination", "name", "price", "description"],
    "packages": ["destination", "name", "duration", "package_price", "included_services", "description"],
}


def generate_sample_workbook(module: str) -> bytes:
    headers = MODULE_SCHEMAS[module]
    wb = openpyxl.Workbook()
    ws = wb.active
    assert ws is not None
    ws.title = module
    ws.append(headers)
    samples = {
        "destinations": ["Ooty", "Tamil Nadu", "India", "Queen of Hill Stations"],
        "tourist_places": ["Munnar", "Echo Point", "Munnar", "1 Hour", "6:00 AM - 6:00 PM", "Scenic echo valley", ""],
        "hotels": ["Munnar", "Tea Valley Resort", "Chithirapuram, Munnar", "Deluxe", "2 Sharing Basis", 4500, "Breakfast", "Wi-Fi, Parking, Restaurant", "Scenic tea garden resort"],
        "vehicles": ["Force Tempo Traveller", "Tempo traveller", 12, 18000, "Includes driver allowance & toll", "AC Pushback 12-seater"],
        "restaurants": ["Munnar", "Saravana Bhavan", "South Indian Vegetarian", "Authentic breakfast & lunch"],
        "activities": ["Munnar", "Jeep Safari", 2500, "Off-road jeep safari to viewpoints"],
        "packages": ["Munnar", "Munnar Alleppey Honeymoon", "3 Nights / 4 Days", 49500, "Hotel, Houseboat, Sedan Cab, Breakfast", "Romantic Kerala getaway"],
    }
    ws.append(samples[module])
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _parse_decimal(value, default="0"):
    if value is None or str(value).strip() == "":
        return Decimal(default)
    try:
        return Decimal(str(value).strip())
    except InvalidOperation:
        raise ValueError(f"Invalid numeric value: {value}")


def process_excel_import(module: str, file_obj) -> dict:
    if module not in MODULE_SCHEMAS:
        raise ValueError(f"Unsupported import module: {module}")

    wb = openpyxl.load_workbook(file_obj, data_only=True)
    ws = wb.active
    if ws is None:
        raise ValueError("The uploaded Excel file has no active worksheet.")
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        raise ValueError("The uploaded Excel file is empty.")

    raw_headers = [str(h).strip().lower() if h is not None else "" for h in rows[0]]
    required_first = MODULE_SCHEMAS[module][0]
    if required_first not in raw_headers:
        raise ValueError(f"Missing required column '{required_first}' in header row.")

    col_idx = {h: i for i, h in enumerate(raw_headers) if h}
    created_count = 0
    skipped_count = 0
    errors = []

    def get_val(row, col):
        idx = col_idx.get(col)
        if idx is None or idx >= len(row):
            return ""
        val = row[idx]
        return "" if val is None else str(val).strip()

    for row_num, row in enumerate(rows[1:], start=2):
        if all(c is None or str(c).strip() == "" for c in row):
            continue
        try:
            if module == "destinations":
                name = get_val(row, "name")
                state = get_val(row, "state")
                country = get_val(row, "country") or "India"
                if not name:
                    raise ValueError("Destination 'name' is required.")
                if Destination.objects.filter(name__iexact=name, state__iexact=state, country__iexact=country, is_deleted=False).exists():
                    skipped_count += 1
                    continue
                Destination.objects.create(
                    name=name, state=state, country=country, description=get_val(row, "description")
                )
                created_count += 1

            elif module == "tourist_places":
                dest_name = get_val(row, "destination")
                name = get_val(row, "name")
                if not dest_name or not name:
                    raise ValueError("'destination' and 'name' are required.")
                dest, _ = Destination.objects.get_or_create(
                    name=dest_name, defaults={"country": "India"}
                )
                if TouristPlace.objects.filter(destination=dest, name__iexact=name, is_deleted=False).exists():
                    skipped_count += 1
                    continue
                TouristPlace.objects.create(
                    destination=dest,
                    name=name,
                    location=get_val(row, "location"),
                    approximate_duration=get_val(row, "approximate_duration"),
                    opening_hours=get_val(row, "opening_hours"),
                    description=get_val(row, "description"),
                    notes=get_val(row, "notes"),
                )
                created_count += 1

            elif module == "hotels":
                dest_name = get_val(row, "destination")
                name = get_val(row, "name")
                if not dest_name or not name:
                    raise ValueError("'destination' and 'name' are required.")
                dest, _ = Destination.objects.get_or_create(name=dest_name, defaults={"country": "India"})
                if Hotel.objects.filter(destination=dest, name__iexact=name, is_deleted=False).exists():
                    skipped_count += 1
                    continue
                facilities = [f.strip() for f in get_val(row, "facilities").split(",") if f.strip()]
                hotel = Hotel.objects.create(
                    destination=dest,
                    name=name,
                    address=get_val(row, "address"),
                    facilities=facilities,
                    description=get_val(row, "description"),
                )
                room_cat = get_val(row, "room_category")
                if room_cat:
                    HotelRoomType.objects.create(
                        hotel=hotel,
                        room_category=room_cat,
                        sharing_type=get_val(row, "sharing_type") or "2 Sharing Basis",
                        price=_parse_decimal(get_val(row, "price")),
                        meal_plan=get_val(row, "meal_plan") or "Breakfast Only",
                    )
                created_count += 1

            elif module == "vehicles":
                name = get_val(row, "name")
                vtype = get_val(row, "vehicle_type") or name
                if not name:
                    raise ValueError("'name' is required.")
                if Vehicle.objects.filter(name__iexact=name, vehicle_type__iexact=vtype, is_deleted=False).exists():
                    skipped_count += 1
                    continue
                cap = int(_parse_decimal(get_val(row, "seating_capacity") or "4"))
                Vehicle.objects.create(
                    name=name,
                    vehicle_type=vtype,
                    seating_capacity=cap,
                    base_price=_parse_decimal(get_val(row, "base_price")),
                    pricing_details=get_val(row, "pricing_details"),
                    description=get_val(row, "description"),
                )
                created_count += 1

            elif module == "restaurants":
                dest_name = get_val(row, "destination")
                name = get_val(row, "name")
                if not dest_name or not name:
                    raise ValueError("'destination' and 'name' are required.")
                dest, _ = Destination.objects.get_or_create(name=dest_name, defaults={"country": "India"})
                if Restaurant.objects.filter(destination=dest, name__iexact=name, is_deleted=False).exists():
                    skipped_count += 1
                    continue
                Restaurant.objects.create(
                    destination=dest,
                    name=name,
                    food_category=get_val(row, "food_category"),
                    description=get_val(row, "description"),
                )
                created_count += 1

            elif module == "activities":
                dest_name = get_val(row, "destination")
                name = get_val(row, "name")
                if not dest_name or not name:
                    raise ValueError("'destination' and 'name' are required.")
                dest, _ = Destination.objects.get_or_create(name=dest_name, defaults={"country": "India"})
                if Activity.objects.filter(destination=dest, name__iexact=name, is_deleted=False).exists():
                    skipped_count += 1
                    continue
                Activity.objects.create(
                    destination=dest,
                    name=name,
                    price=_parse_decimal(get_val(row, "price")),
                    description=get_val(row, "description"),
                )
                created_count += 1

            elif module == "packages":
                dest_name = get_val(row, "destination")
                name = get_val(row, "name")
                if not dest_name or not name:
                    raise ValueError("'destination' and 'name' are required.")
                dest, _ = Destination.objects.get_or_create(name=dest_name, defaults={"country": "India"})
                if Package.objects.filter(destination=dest, name__iexact=name, is_deleted=False).exists():
                    skipped_count += 1
                    continue
                services = [s.strip() for s in get_val(row, "included_services").split(",") if s.strip()]
                Package.objects.create(
                    destination=dest,
                    name=name,
                    duration=get_val(row, "duration") or "2 Nights / 3 Days",
                    package_price=_parse_decimal(get_val(row, "package_price")),
                    included_services=services,
                    description=get_val(row, "description"),
                )
                created_count += 1
        except Exception as exc:
            errors.append({"row": row_num, "error": str(exc)})

    return {
        "total_rows": max(0, len(rows) - 1),
        "created_count": created_count,
        "skipped_count": skipped_count,
        "error_count": len(errors),
        "errors": errors,
    }
