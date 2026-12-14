from rest_framework import status
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from apps.accounts.mixins import MasterDataViewSet
from apps.accounts.permissions import IsMasterDataEditor
from .models import Hotel, HotelImage
from .serializers import HotelImageSerializer, HotelSerializer


class HotelViewSet(MasterDataViewSet):
    queryset = Hotel.objects.select_related("destination").prefetch_related("images", "room_types")
    serializer_class = HotelSerializer
    filterset_fields = ["destination", "is_active"]
    search_fields = ["name", "address", "description", "destination__name"]

    @action(
        detail=True,
        methods=["post"],
        url_path="upload-image",
        parser_classes=[MultiPartParser, FormParser],
        permission_classes=[IsMasterDataEditor],
    )
    def upload_image(self, request, pk=None):
        hotel = self.get_object()
        files = request.FILES.getlist("images") or ([request.FILES["image"]] if "image" in request.FILES else [])
        if not files:
            return Response({"detail": "No image file provided."}, status=status.HTTP_400_BAD_REQUEST)
        created = []
        for f in files:
            img = HotelImage.objects.create(
                hotel=hotel, image=f, caption=request.data.get("caption", "")
            )
            created.append(HotelImageSerializer(img, context={"request": request}).data)
        return Response(created, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["delete"],
        url_path=r"delete-image/(?P<image_id>\d+)",
        permission_classes=[IsMasterDataEditor],
    )
    def delete_image(self, request, pk=None, image_id=None):
        hotel = self.get_object()
        deleted, _ = HotelImage.objects.filter(hotel=hotel, id=image_id).delete()
        if not deleted:
            return Response(status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)
