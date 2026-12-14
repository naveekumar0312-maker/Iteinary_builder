from django.urls import path

from .views import ExcelImportHistoryView, ExcelImportUploadView, ExcelTemplateDownloadView

urlpatterns = [
    path("upload/", ExcelImportUploadView.as_view(), name="excel-import-upload"),
    path("history/", ExcelImportHistoryView.as_view(), name="excel-import-history"),
    path("template/<str:module>/", ExcelTemplateDownloadView.as_view(), name="excel-import-template"),
]
