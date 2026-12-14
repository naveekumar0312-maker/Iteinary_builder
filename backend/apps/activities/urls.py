from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import ActivityViewSet, PackageViewSet, RestaurantViewSet

router = DefaultRouter()
router.register("restaurants", RestaurantViewSet, basename="restaurants")
router.register("activities", ActivityViewSet, basename="activities")
router.register("packages", PackageViewSet, basename="packages")

urlpatterns = [
    path("", include(router.urls)),
]
