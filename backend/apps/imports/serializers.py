from rest_framework import serializers

from .models import ImportedFile


class ImportedFileSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ImportedFile
        fields = [
            "id",
            "module",
            "original_filename",
            "total_rows",
            "created_count",
            "skipped_count",
            "error_count",
            "errors",
            "uploaded_by",
            "uploaded_by_name",
            "created_at",
        ]

    def get_uploaded_by_name(self, obj):
        if not obj.uploaded_by:
            return ""
        return obj.uploaded_by.get_full_name() or obj.uploaded_by.email
