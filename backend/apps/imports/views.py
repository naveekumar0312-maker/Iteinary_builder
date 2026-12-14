from django.http import HttpResponse
from rest_framework import generics, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManagerOrAdmin, log_activity
from .models import ImportedFile
from .serializers import ImportedFileSerializer
from .services import MODULE_SCHEMAS, generate_sample_workbook, process_excel_import


class ExcelImportUploadView(APIView):
    permission_classes = [IsManagerOrAdmin]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        module = request.data.get("module", "").strip()
        file_obj = request.FILES.get("file")
        if module not in MODULE_SCHEMAS:
            return Response({"detail": f"Invalid module '{module}'."}, status=status.HTTP_400_BAD_REQUEST)
        if not file_obj or not file_obj.name.lower().endswith((".xlsx", ".xlsm")):
            return Response({"detail": "Please upload a valid .xlsx Excel file."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            result = process_excel_import(module, file_obj)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        file_obj.seek(0)
        record = ImportedFile.objects.create(
            module=module,
            file=file_obj,
            original_filename=file_obj.name,
            total_rows=result["total_rows"],
            created_count=result["created_count"],
            skipped_count=result["skipped_count"],
            error_count=result["error_count"],
            errors=result["errors"],
            uploaded_by=request.user,
        )
        log_activity(
            request,
            "EXCEL_IMPORT",
            "ImportedFile",
            record.pk,
            f"Imported {result['created_count']} {module} from {file_obj.name}",
        )
        return Response(ImportedFileSerializer(record).data, status=status.HTTP_201_CREATED)


class ExcelImportHistoryView(generics.ListAPIView):
    queryset = ImportedFile.objects.select_related("uploaded_by").all()
    serializer_class = ImportedFileSerializer
    permission_classes = [IsManagerOrAdmin]
    filterset_fields = ["module"]


class ExcelTemplateDownloadView(APIView):
    permission_classes = [IsManagerOrAdmin]

    def get(self, request, module):
        if module not in MODULE_SCHEMAS:
            return Response({"detail": "Invalid module."}, status=status.HTTP_404_NOT_FOUND)
        content = generate_sample_workbook(module)
        response = HttpResponse(
            content,
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = f'attachment; filename="{module}_template.xlsx"'
        return response
