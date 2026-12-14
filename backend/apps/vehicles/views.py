from rest_framework import status
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from apps.accounts.mixins import MasterDataViewSet
from apps.accounts.permissions import IsMasterDataEditor
from .models import Vehicle, VehicleImage
from .serializers import VehicleImageSerializer, VehicleSerializer


class VehicleViewSet(MasterDataViewSet):
    queryset = Vehicle.objects.prefetch_related("images")
    serializer_class = VehicleSerializer
    filterset_fields = ["vehicle_type", "is_active"]
    search_fields = ["name", "vehicle_type", "pricing_details", "description"]

    @action(
        detail=True,
        methods=["post"],
        url_path="upload-image",
        parser_classes=[MultiPartParser, FormParser],
        permission_classes=[IsMasterDataEditor],
    )
    def upload_image(self, request, pk=None):
        vehicle = self.get_object()
        files = request.FILES.getlist("images") or ([request.FILES["image"]] if "image" in request.FILES else [])
        if not files:
            return Response({"detail": "No image file provided."}, status=status.HTTP_400_BAD_REQUEST)
        created = []
        for f in files:
            img = VehicleImage.objects.create(
                vehicle=vehicle, image=f, caption=request.data.get("caption", "")
            )
            created.append(VehicleImageSerializer(img, context={"request": request}).data)
        return Response(created, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["delete"],
        url_path=r"delete-image/(?P<image_id>\d+)",
        permission_classes=[IsMasterDataEditor],
    )
    def delete_image(self, request, pk=None, image_id=None):
        vehicle = self.get_object()
        deleted, _ = VehicleImage.objects.filter(vehicle=vehicle, id=image_id).delete()
        if not deleted:
            return Response(status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)
