from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView


def health_check(request):
    return JsonResponse({"status": "ok", "service": "spendwise-api", "version": "1.0.0"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    # OpenAPI / Swagger Documentation
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    # API v1 Modular Endpoints
    path("api/v1/", include("accounts.urls")),
    path("api/v1/", include("categories.urls")),
    path("api/v1/", include("transactions.urls")),
    path("api/v1/", include("budgets.urls")),
    path("api/v1/", include("savings.urls")),
    path("api/v1/", include("recurring.urls")),
    path("api/v1/", include("analytics.urls")),
    path("api/v1/", include("notifications.urls")),
]
