from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/employees/", include("apps.employees.urls")),
    path("api/customers/", include("apps.customers.urls")),
    path("api/master/", include("apps.destinations.urls")),
    path("api/master/hotels/", include("apps.hotels.urls")),
    path("api/master/vehicles/", include("apps.vehicles.urls")),
    path("api/master/", include("apps.activities.urls")),
    path("api/itineraries/", include("apps.itineraries.urls")),
    path("api/sharing/", include("apps.sharing.urls")),
    path("api/templates/", include("apps.templates.urls")),
    path("api/pdf/", include("apps.pdf_generator.urls")),
    path("api/imports/", include("apps.imports.urls")),
    path("api/reports/", include("apps.reports.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
