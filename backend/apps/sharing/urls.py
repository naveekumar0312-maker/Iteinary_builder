from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import PublicItineraryView, SharedLinkViewSet

router = DefaultRouter()
router.register("links", SharedLinkViewSet, basename="shared-links")

urlpatterns = [
    path("public/<str:token>/", PublicItineraryView.as_view(), name="public-itinerary"),
    path("", include(router.urls)),
]
