import pytest
from django.core.management import call_command
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestSecurityAndAPIContract:
    @pytest.mark.parametrize(
        "url_name",
        [
            "auth-me",
            "account-list",
            "category-list",
            "transaction-list",
            "budget-list",
            "savings-goal-list",
            "recurring-list",
            "analytics-dashboard",
            "analytics-reports",
            "analytics-insights",
            "notification-list",
        ],
    )
    def test_all_protected_endpoints_require_authentication(self, api_client, url_name):
        resp = api_client.get(reverse(url_name))
        assert resp.status_code == status.HTTP_401_UNAUTHORIZED

    def test_openapi_schema_endpoint_loads(self, api_client):
        resp = api_client.get(reverse("schema"))
        assert resp.status_code == status.HTTP_200_OK

    def test_health_check_endpoint(self, api_client):
        resp = api_client.get(reverse("health-check"))
        assert resp.status_code == status.HTTP_200_OK
        assert resp.json()["status"] == "ok"
