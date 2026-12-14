from django.urls import path

from .views import DashboardStatsView, ReportsExcelExportView, ReportsSummaryView

urlpatterns = [
    path("dashboard/", DashboardStatsView.as_view(), name="dashboard-stats"),
    path("summary/", ReportsSummaryView.as_view(), name="reports-summary"),
    path("export/", ReportsExcelExportView.as_view(), name="reports-export"),
]
