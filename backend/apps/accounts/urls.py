from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .trash_views import TrashListView, TrashPermanentDeleteView, TrashRestoreView
from .views import ActivityLogViewSet, CustomTokenObtainPairView, LogoutView, MeView

router = DefaultRouter()
router.register("activity-logs", ActivityLogViewSet, basename="activity-logs")

urlpatterns = [
    path("login/", CustomTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", MeView.as_view(), name="me"),
    path("trash/", TrashListView.as_view(), name="trash-list"),
    path("trash/restore/", TrashRestoreView.as_view(), name="trash-restore"),
    path("trash/permanent-delete/", TrashPermanentDeleteView.as_view(), name="trash-permanent-delete"),
    path("", include(router.urls)),
]
