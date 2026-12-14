from django.db import transaction
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.permissions import IsSuperAdmin, log_activity
from .models import Template
from .serializers import TemplateSerializer


class TemplateViewSet(viewsets.ModelViewSet):
    queryset = Template.objects.all()
    serializer_class = TemplateSerializer
    filterset_fields = ("is_active", "is_default")
    search_fields = ("name", "slug", "description")

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated()]
        return [IsSuperAdmin()]

    @action(detail=True, methods=["post"], url_path="set-default")
    @transaction.atomic
    def set_default(self, request, pk=None):
        template = self.get_object()
        Template.objects.exclude(pk=template.pk).filter(is_default=True).update(is_default=False)
        template.is_default = True
        template.is_active = True
        template.save(update_fields=["is_default", "is_active", "updated_at"])
        log_activity(request, "SET_DEFAULT_TEMPLATE", "Template", template.pk, f"Set default template {template.name}")
        return Response(TemplateSerializer(template, context={"request": request}).data, status=status.HTTP_200_OK)
