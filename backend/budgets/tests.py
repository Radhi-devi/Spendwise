from datetime import date
from decimal import Decimal
import pytest
from django.db import IntegrityError
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import Account
from accounts.services import register_user
from budgets.models import Budget
from categories.models import Category
from categories.services import seed_default_categories
from transactions.services import create_transaction


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestBudgets:
    def setup_method(self):
        seed_default_categories()

    def test_budget_utilization_and_threshold_triggers(self, api_client):
        user = register_user(email="budget@spendwise.dev", password="StrongPassword123!")
        acct = Account.objects.get(user=user, is_default=True)
        food = Category.objects.get(name="Food", category_type="EXPENSE", is_system=True)

        api_client.force_authenticate(user=user)
        create_resp = api_client.post(
            reverse("budget-list"),
            {
                "name": "December Food Budget",
                "category": str(food.id),
                "period_type": "MONTHLY",
                "amount_limit": "400.00",
                "start_date": "2026-12-01",
                "alert_thresholds": [75, 90, 100],
            },
            format="json",
        )
        assert create_resp.status_code == status.HTTP_201_CREATED
        assert create_resp.data["end_date"] == "2026-12-31"
        budget_id = create_resp.data["id"]

        # Spend 300.00 (75%)
        create_transaction(
            user=user,
            validated_data={
                "account": acct,
                "category": food,
                "transaction_type": "EXPENSE",
                "amount": Decimal("300.00"),
                "transaction_date": date(2026, 12, 10),
            },
        )
        detail_resp = api_client.get(reverse("budget-detail", args=[budget_id]))
        assert detail_resp.data["spent_amount"] == "300.00"
        assert detail_resp.data["remaining_amount"] == "100.00"
        assert detail_resp.data["utilization_percent"] == "75.00"
        assert detail_resp.data["status"] == "WARNING"
        assert 75 in detail_resp.data["triggered_thresholds"]

        # Spend another 120.00 (total 420.00 = 105%) -> crosses 90 and 100
        create_transaction(
            user=user,
            validated_data={
                "account": acct,
                "category": food,
                "transaction_type": "EXPENSE",
                "amount": Decimal("120.00"),
                "transaction_date": date(2026, 12, 12),
            },
        )
        detail_resp2 = api_client.get(reverse("budget-detail", args=[budget_id]))
        assert detail_resp2.data["utilization_percent"] == "105.00"
        assert detail_resp2.data["status"] == "EXCEEDED"
        assert detail_resp2.data["triggered_thresholds"] == [75, 90, 100]

    def test_budget_history_and_user_isolation(self, api_client):
        user_a = register_user(email="buda@spendwise.dev", password="StrongPassword123!")
        user_b = register_user(email="budb@spendwise.dev", password="StrongPassword123!")

        past_budget = Budget.objects.create(
            user=user_a,
            name="Past Month Budget",
            period_type="CUSTOM",
            amount_limit=Decimal("500.00"),
            start_date=date(2025, 1, 1),
            end_date=date(2025, 1, 31),
        )

        api_client.force_authenticate(user=user_a)
        hist_resp = api_client.get(reverse("budget-history"))
        assert hist_resp.status_code == status.HTTP_200_OK
        assert len(hist_resp.data) == 1

        api_client.force_authenticate(user=user_b)
        other_resp = api_client.get(reverse("budget-detail", args=[past_budget.id]))
        assert other_resp.status_code == status.HTTP_404_NOT_FOUND

    def test_budget_db_constraints(self):
        user = register_user(email="budconst@spendwise.dev", password="StrongPassword123!")
        with pytest.raises(IntegrityError):
            Budget.objects.create(
                user=user,
                name="Invalid Date Range",
                amount_limit=Decimal("100.00"),
                start_date=date(2026, 12, 15),
                end_date=date(2026, 12, 1),
            )
