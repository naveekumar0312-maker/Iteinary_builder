from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import DestinationViewSet, TouristPlaceViewSet

router = DefaultRouter()
router.register("destinations", DestinationViewSet, basename="destinations")
router.register("tourist-places", TouristPlaceViewSet, basename="tourist-places")

urlpatterns = [
    path("", include(router.urls)),
]
