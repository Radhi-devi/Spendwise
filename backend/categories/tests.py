import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from accounts.services import register_user
from categories.models import Category
from categories.services import seed_default_categories


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestCategories:
    def test_system_categories_seeded_and_read_only(self, api_client):
        user = register_user(email="cat@spendwise.dev", password="StrongPassword123!")
        seed_default_categories()
        api_client.force_authenticate(user=user)

        resp = api_client.get(reverse("category-list"))
        assert resp.status_code == status.HTTP_200_OK
        names = {item["name"] for item in resp.data["results"]}
        assert "Food" in names
        assert "Salary" in names

        system_food = Category.objects.get(name="Food", is_system=True)
        patch_resp = api_client.patch(
            reverse("category-detail", args=[system_food.id]),
            {"name": "Renamed Food"},
            format="json",
        )
        assert patch_resp.status_code == status.HTTP_403_FORBIDDEN

    def test_user_can_create_custom_category_and_isolated_from_others(self, api_client):
        user_a = register_user(email="cata@spendwise.dev", password="StrongPassword123!")
        user_b = register_user(email="catb@spendwise.dev", password="StrongPassword123!")

        api_client.force_authenticate(user=user_a)
        create_resp = api_client.post(
            reverse("category-list"),
            {
                "name": "Pet Care",
                "category_type": "EXPENSE",
                "icon": "heart",
                "color": "#F06449",
            },
            format="json",
        )
        assert create_resp.status_code == status.HTTP_201_CREATED
        cat_id = create_resp.data["id"]

        api_client.force_authenticate(user=user_b)
        detail_resp = api_client.get(reverse("category-detail", args=[cat_id]))
        assert detail_resp.status_code == status.HTTP_404_NOT_FOUND
