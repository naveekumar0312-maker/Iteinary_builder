import base64
import os
import mimetypes
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from django.conf import settings
from django.template.loader import render_to_string
from playwright.sync_api import sync_playwright


def format_inr(value: Any) -> str:
    try:
        num = float(value or 0)
    except (TypeError, ValueError):
        return "0"
    is_neg = num < 0
    num = abs(num)
    integer_part = round(num)
    s = str(integer_part)
    if len(s) <= 3:
        res = s
    else:
        last3 = s[-3:]
        rest = s[:-3]
        groups: list[str] = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        res = ",".join(groups) + "," + last3
    return f"-{res}" if is_neg else res


def _inline_local_media(url: str) -> str:
    """Convert local /media/... URLs into base64 data URIs so Playwright renders them reliably."""
    if not url:
        return ""
    if url.startswith("data:"):
        return url
    parsed = urlparse(url)
    path = parsed.path if parsed.scheme else url
    media_url = settings.MEDIA_URL.rstrip("/")
    if media_url and path.startswith(media_url + "/"):
        rel = path[len(media_url) + 1 :]
        file_path = Path(settings.MEDIA_ROOT) / rel
        if file_path.is_file():
            mime, _ = mimetypes.guess_type(str(file_path))
            mime = mime or "image/jpeg"
            data = base64.b64encode(file_path.read_bytes()).decode("ascii")
            return f"data:{mime};base64,{data}"
    return url


def _prepare_snapshot_for_pdf(snapshot: dict[str, Any]) -> dict[str, Any]:
    data = dict(snapshot)
    company = dict(data.get("company") or {})
    company["logo"] = _inline_local_media(company.get("logo", ""))
    data["company"] = company

    trip = dict(data.get("trip") or {})
    trip["cover_image"] = _inline_local_media(trip.get("cover_image", ""))
    data["trip"] = trip

    days: list[dict[str, Any]] = []
    for d in data.get("days", []):
        d_copy = dict(d)
        places: list[dict[str, Any]] = []
        for p in d_copy.get("places", []):
            p_copy = dict(p)
            p_copy["images"] = [_inline_local_media(i) for i in p_copy.get("images", []) if i]
            places.append(p_copy)
        d_copy["places"] = places
        days.append(d_copy)
    data["days"] = days

    hotels: list[dict[str, Any]] = []
    for h in data.get("hotels", []):
        h_copy = dict(h)
        h_copy["images"] = [_inline_local_media(i) for i in h_copy.get("images", []) if i]
        hotels.append(h_copy)
    data["hotels"] = hotels

    vehicles: list[dict[str, Any]] = []
    for v in data.get("vehicles", []):
        v_copy = dict(v)
        v_copy["images"] = [_inline_local_media(i) for i in v_copy.get("images", []) if i]
        vehicles.append(v_copy)
    data["vehicles"] = vehicles

    tariff = dict(data.get("tariff") or {})
    for key in (
        "accommodation_cost",
        "transportation_cost",
        "food_cost",
        "package_cost",
        "additional_activities_cost",
        "gst_amount",
        "other_charges",
        "discount",
        "final_total",
        "per_person_cost",
    ):
        tariff[f"{key}_formatted"] = format_inr(tariff.get(key, 0))
    data["tariff"] = tariff
    return data


def _asset_b64(filename: str) -> str:
    p = os.path.join(os.path.dirname(__file__), "assets", filename)
    if os.path.exists(p):
        with open(p, "rb") as f:
            return "data:image/jpeg;base64," + base64.b64encode(f.read()).decode("ascii")
    return ""


def render_itinerary_pdf(snapshot: dict[str, Any], page_mode: str = "auto", cartoon_x: str = "35", cartoon_y: str = "62") -> bytes:
    if page_mode not in ("auto", "1", "2", "3"):
        page_mode = "auto"
    context = _prepare_snapshot_for_pdf(snapshot)
    html = render_to_string(
        "pdf_generator/itinerary_pdf.html",
        {
            "data": context,
            "page_mode": page_mode,
            "cartoon_x": cartoon_x,
            "cartoon_y": cartoon_y,
            "page1_img": _asset_b64("page1.jpg"),
            "page2_img": _asset_b64("page2.jpg"),
            "last_page_img": _asset_b64("last_page.jpg"),
        },
    )
    company = context.get("company", {})
    footer_html = f"""
    <div style="width:100%;font-family:Poppins,Arial,sans-serif;font-weight:400;font-size:8px;color:#64748b;border-top:1px solid #e2e8f0;padding:6px 28px 0;display:flex;justify-content:space-between;align-items:center;">
      <span>{company.get('company_name', '')} &bull; {company.get('mobile', '')} &bull; {company.get('email', '')}</span>
      <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
    </div>
    """

    channel = getattr(settings, "PDF_BROWSER_CHANNEL", "chrome")
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel=channel, headless=True)
        except Exception:
            browser = p.chromium.launch(headless=True)
        try:
            page = browser.new_page(viewport={"width": 794, "height": 1123})
            page.set_content(html, wait_until="load")
            pdf_scale = 1.0
            if page_mode in ("1", "2", "3"):
                target_pages = int(page_mode)
                # Printable A4 height at 96dpi with 10mm top + 14mm bottom margins (~1030px per page)
                printable_per_page_px = 1015.0
                target_height = target_pages * printable_per_page_px
                scroll_height = float(page.evaluate("document.documentElement.scrollHeight") or 0)
                if scroll_height > target_height:
                    pdf_scale = max(0.35, min(1.0, (target_height - 20.0) / scroll_height))

            margins: Any = (
                {"top": "8mm", "bottom": "12mm", "left": "10mm", "right": "10mm"}
                if page_mode == "1"
                else {"top": "12mm", "bottom": "16mm", "left": "12mm", "right": "12mm"}
            )
            pdf_bytes = page.pdf(
                format="A4",
                scale=pdf_scale,
                print_background=True,
                display_header_footer=True,
                header_template="<div></div>",
                footer_template=footer_html,
                margin=margins,
            )
        finally:
            browser.close()
    return pdf_bytes
