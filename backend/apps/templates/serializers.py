from rest_framework import serializers

from .models import Template


class TemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Template
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "preview_image",
            "is_default",
            "is_active",
            "config",
            "created_at",
            "updated_at",
        ]
