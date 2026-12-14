from apps.accounts.mixins import MasterDataViewSet
from .models import Activity, Package, Restaurant
from .serializers import ActivitySerializer, PackageSerializer, RestaurantSerializer


class RestaurantViewSet(MasterDataViewSet):
    queryset = Restaurant.objects.select_related("destination")
    serializer_class = RestaurantSerializer
    filterset_fields = ["destination", "food_category", "is_active"]
    search_fields = ["name", "food_category", "description", "destination__name"]


class ActivityViewSet(MasterDataViewSet):
    queryset = Activity.objects.select_related("destination")
    serializer_class = ActivitySerializer
    filterset_fields = ["destination", "is_active"]
    search_fields = ["name", "description", "destination__name"]


class PackageViewSet(MasterDataViewSet):
    queryset = Package.objects.select_related("destination")
    serializer_class = PackageSerializer
    filterset_fields = ["destination", "is_active"]
    search_fields = ["name", "duration", "description", "destination__name"]
