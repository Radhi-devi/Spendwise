from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import RecurringTransactionViewSet

router = DefaultRouter()
router.register(r"recurring", RecurringTransactionViewSet, basename="recurring")

urlpatterns = [
    path("", include(router.urls)),
]
