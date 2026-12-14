from django.urls import path

from .views import InternalItineraryPDFView, PublicItineraryPDFView

urlpatterns = [
    path("internal/<int:itinerary_id>/", InternalItineraryPDFView.as_view(), name="internal-itinerary-pdf"),
    path("public/<str:token>/", PublicItineraryPDFView.as_view(), name="public-itinerary-pdf"),
]
