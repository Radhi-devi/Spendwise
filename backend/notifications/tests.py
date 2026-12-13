from datetime import date
from decimal import Decimal
import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import Account
from accounts.services import register_user
from budgets.models import Budget
from categories.models import Category
from categories.services import seed_default_categories
from notifications.models import Notification
from transactions.services import create_transaction


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestNotifications:
    def setup_method(self):
        seed_default_categories()

    def test_budget_threshold_creates_notification_and_mark_read(self, api_client):
        user = register_user(email="notif@spendwise.dev", password="StrongPassword123!")
        other = register_user(email="othernotif@spendwise.dev", password="StrongPassword123!")
        acct = Account.objects.get(user=user, is_default=True)
        food = Category.objects.get(name="Food", category_type="EXPENSE", is_system=True)

        Budget.objects.create(
            user=user,
            name="Groceries",
            category=food,
            amount_limit=Decimal("200.00"),
            start_date=date(2026, 12, 1),
            end_date=date(2026, 12, 31),
            alert_thresholds=[75, 90, 100],
        )

        # Spending 160.00 crosses 75% threshold -> creates a BUDGET_ALERT notification
        create_transaction(
            user=user,
            validated_data={
                "account": acct,
                "category": food,
                "transaction_type": "EXPENSE",
                "amount": Decimal("160.00"),
                "transaction_date": date(2026, 12, 8),
            },
        )

        api_client.force_authenticate(user=user)
        unread_resp = api_client.get(reverse("notification-unread-count"))
        assert unread_resp.status_code == status.HTTP_200_OK
        assert unread_resp.data["unread_count"] == 1

        list_resp = api_client.get(reverse("notification-list"))
        assert list_resp.status_code == status.HTTP_200_OK
        notif_id = list_resp.data["results"][0]["id"]
        assert list_resp.data["results"][0]["notification_type"] == "BUDGET_ALERT"

        # Other user cannot read or mark it read
        api_client.force_authenticate(user=other)
        other_resp = api_client.post(reverse("notification-mark-read", args=[notif_id]))
        assert other_resp.status_code == status.HTTP_404_NOT_FOUND

        # Owner marks all read
        api_client.force_authenticate(user=user)
        mark_all = api_client.post(reverse("notification-mark-all-read"))
        assert mark_all.status_code == status.HTTP_200_OK
        assert Notification.objects.filter(user=user, is_read=False).count() == 0
