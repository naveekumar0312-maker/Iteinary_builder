from rest_framework import generics, permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import ActivityLog
from .permissions import IsManagerOrAdmin, log_activity
from .serializers import ActivityLogSerializer, CustomTokenObtainPairSerializer, UserSerializer


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200 and isinstance(response.data, dict):
            user_data = response.data.get("user", {})
            ActivityLog.objects.create(
                actor_id=user_data.get("id"),
                action="LOGIN",
                target_type="User",
                target_id=str(user_data.get("id", "")),
                description=f"User {user_data.get('email', '')} logged in",
            )
        return response


class LogoutView(APIView):
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        log_activity(request, "LOGOUT", "User", request.user.id, "User logged out")
        return Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_object(self):  # type: ignore[override]
        return self.request.user


class ActivityLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ActivityLog.objects.select_related("actor").all()
    serializer_class = ActivityLogSerializer
    permission_classes = (IsManagerOrAdmin,)
    filterset_fields = ("action", "target_type", "actor")
    search_fields = ("description", "actor__email", "actor__first_name")
