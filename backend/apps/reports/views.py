import io
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.http import HttpResponse
import openpyxl
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import ActivityLog, User
from apps.accounts.serializers import ActivityLogSerializer
from apps.customers.models import Customer
from apps.itineraries.models import Itinerary
from apps.itineraries.serializers import ItineraryListSerializer
from apps.sharing.models import SharedLink


def _filtered_itineraries(request):
    qs = Itinerary.objects.select_related("customer", "followup_employee__user", "cost").filter(
        is_deleted=False
    )
    user = request.user
    if user.role == User.Role.EMPLOYEE:
        profile = getattr(user, "employee_profile", None)
        if profile:
            qs = qs.filter(Q(created_by=user) | Q(followup_employee=profile))
        else:
            qs = qs.filter(created_by=user)

    start_date = request.query_params.get("start_date")
    end_date = request.query_params.get("end_date")
    if start_date:
        qs = qs.filter(created_at__date__gte=start_date)
    if end_date:
        qs = qs.filter(created_at__date__lte=end_date)
    return qs


class DashboardStatsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        itineraries = _filtered_itineraries(request)
        total_itineraries = itineraries.count()
        draft_itineraries = itineraries.filter(status=Itinerary.Status.DRAFT).count()
        published_itineraries = itineraries.filter(status=Itinerary.Status.PUBLISHED).count()
        total_customers = Customer.objects.filter(is_deleted=False).count()
        total_link_views = (
            SharedLink.objects.filter(itinerary__in=itineraries).aggregate(total=Sum("total_views"))["total"] or 0
        )

        recent = ItineraryListSerializer(itineraries[:6], many=True, context={"request": request}).data

        from collections import OrderedDict
        month_buckets: OrderedDict = OrderedDict()
        for dt, st in itineraries.order_by("created_at").values_list("created_at", "status"):
            if not dt:
                continue
            key = dt.strftime("%b %Y")
            if key not in month_buckets:
                month_buckets[key] = {"month": key, "total": 0, "published": 0, "draft": 0}
            month_buckets[key]["total"] += 1
            if st == Itinerary.Status.PUBLISHED:
                month_buckets[key]["published"] += 1
            elif st == Itinerary.Status.DRAFT:
                month_buckets[key]["draft"] += 1
        monthly_formatted = list(month_buckets.values())

        employee_activity = []
        if request.user.role == User.Role.SUPER_ADMIN:
            logs = ActivityLog.objects.select_related("actor").all()[:10]
            employee_activity = ActivityLogSerializer(logs, many=True).data

        return Response(
            {
                "total_itineraries": total_itineraries,
                "draft_itineraries": draft_itineraries,
                "published_itineraries": published_itineraries,
                "total_customers": total_customers,
                "total_link_views": total_link_views,
                "recent_itineraries": recent,
                "monthly_reports": monthly_formatted,
                "employee_activity": employee_activity,
            }
        )


class ReportsSummaryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        qs = _filtered_itineraries(request)
        by_employee = list(
            qs.values(
                "followup_employee__id",
                "followup_employee__employee_code",
                "followup_employee__user__first_name",
                "followup_employee__user__last_name",
            )
            .annotate(
                total=Count("id"),
                published=Count("id", filter=Q(status=Itinerary.Status.PUBLISHED)),
                draft=Count("id", filter=Q(status=Itinerary.Status.DRAFT)),
                total_value=Sum("cost__final_total"),
            )
            .order_by("-total")
        )
        by_destination = list(
            qs.values("destination_name")
            .annotate(
                total=Count("id"),
                published=Count("id", filter=Q(status=Itinerary.Status.PUBLISHED)),
                total_value=Sum("cost__final_total"),
            )
            .order_by("-total")
        )
        from collections import OrderedDict
        sum_buckets: OrderedDict = OrderedDict()
        for dt, st, val in qs.order_by("created_at").values_list("created_at", "status", "cost__final_total"):
            if not dt:
                continue
            key = dt.strftime("%Y-%m-01")
            if key not in sum_buckets:
                sum_buckets[key] = {"month": dt.replace(day=1), "total": 0, "published": 0, "draft": 0, "total_value": 0}
            sum_buckets[key]["total"] += 1
            if st == Itinerary.Status.PUBLISHED:
                sum_buckets[key]["published"] += 1
            elif st == Itinerary.Status.DRAFT:
                sum_buckets[key]["draft"] += 1
            sum_buckets[key]["total_value"] += float(val or 0)
        by_month = list(sum_buckets.values())
        links = SharedLink.objects.filter(itinerary__in=qs).select_related("itinerary", "itinerary__customer")
        link_stats = [
            {
                "itinerary_code": l.itinerary.itinerary_code,
                "customer_name": l.itinerary.customer.name,
                "destination_name": l.itinerary.destination_name,
                "token": l.token,
                "status": l.status,
                "total_views": l.total_views,
                "unique_views": l.unique_views,
                "last_viewed_at": l.last_viewed_at,
            }
            for l in links[:50]
        ]
        return Response(
            {
                "by_employee": [
                    {
                        "employee_code": e["followup_employee__employee_code"] or "Unassigned",
                        "employee_name": (
                            f"{e['followup_employee__user__first_name'] or ''} {e['followup_employee__user__last_name'] or ''}".strip()
                            or "Unassigned"
                        ),
                        "total": e["total"],
                        "published": e["published"],
                        "draft": e["draft"],
                        "total_value": str(e["total_value"] or 0),
                    }
                    for e in by_employee
                ],
                "by_destination": [
                    {
                        "destination_name": d["destination_name"] or "Unspecified",
                        "total": d["total"],
                        "published": d["published"],
                        "total_value": str(d["total_value"] or 0),
                    }
                    for d in by_destination
                ],
                "by_month": [
                    {
                        "month": m["month"].strftime("%b %Y") if m["month"] else "",
                        "total": m["total"],
                        "published": m["published"],
                        "draft": m["draft"],
                        "total_value": str(m["total_value"] or 0),
                    }
                    for m in by_month
                ],
                "link_views": link_stats,
            }
        )


class ReportsExcelExportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        qs = _filtered_itineraries(request)
        wb = openpyxl.Workbook()
        ws = wb.active
        assert ws is not None
        ws.title = "Itineraries Report"
        ws.append(
            [
                "Itinerary Code",
                "Title",
                "Customer",
                "Mobile",
                "Destination",
                "Duration",
                "Travel Type",
                "Followup Employee",
                "Status",
                "Final Total (INR)",
                "Created At",
            ]
        )
        for it in qs:
            emp = ""
            if it.followup_employee:
                emp = it.followup_employee.user.get_full_name() or it.followup_employee.user.email
            ws.append(
                [
                    it.itinerary_code,
                    it.title,
                    it.customer.name,
                    it.customer.mobile,
                    it.destination_name,
                    f"{it.number_of_nights}N / {it.number_of_days}D",
                    it.travel_type,
                    emp,
                    it.status,
                    float(cost.final_total) if (cost := getattr(it, "cost", None)) is not None else 0.0,
                    it.created_at.strftime("%Y-%m-%d %H:%M"),
                ]
            )
        buf = io.BytesIO()
        wb.save(buf)
        response = HttpResponse(
            buf.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = 'attachment; filename="itineraries_report.xlsx"'
        return response
