from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CompanySettingView, ItineraryMediaUploadView, ItineraryViewSet

router = DefaultRouter()
router.register("", ItineraryViewSet, basename="itineraries")

urlpatterns = [
    path("company-settings/", CompanySettingView.as_view(), name="company-settings"),
    path("upload-media/", ItineraryMediaUploadView.as_view(), name="itinerary-upload-media"),
    path("", include(router.urls)),
]
