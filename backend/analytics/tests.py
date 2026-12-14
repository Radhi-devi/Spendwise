from datetime import date
from decimal import Decimal
import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import Account
from accounts.services import register_user
from categories.models import Category
from categories.services import seed_default_categories
from transactions.services import create_transaction


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestDashboardAndReportsAnalytics:
    def setup_method(self):
        seed_default_categories()

    def test_dashboard_calculates_dynamic_kpis_and_isolates_user(self, api_client):
        user = register_user(email="dash@spendwise.dev", password="StrongPassword123!")
        other = register_user(email="otherdash@spendwise.dev", password="StrongPassword123!")

        acct = Account.objects.get(user=user, is_default=True)
        other_acct = Account.objects.get(user=other, is_default=True)
        salary = Category.objects.get(name="Salary", category_type="INCOME", is_system=True)
        food = Category.objects.get(name="Food", category_type="EXPENSE", is_system=True)

        create_transaction(
            user=user,
            validated_data={
                "account": acct,
                "category": salary,
                "transaction_type": "INCOME",
                "amount": Decimal("4000.00"),
                "transaction_date": date(2026, 12, 1),
            },
        )
        create_transaction(
            user=user,
            validated_data={
                "account": acct,
                "category": food,
                "transaction_type": "EXPENSE",
                "amount": Decimal("500.00"),
                "transaction_date": date(2026, 12, 5),
            },
        )
        create_transaction(
            user=other,
            validated_data={
                "account": other_acct,
                "category": salary,
                "transaction_type": "INCOME",
                "amount": Decimal("9999.00"),
                "transaction_date": date(2026, 12, 5),
            },
        )

        api_client.force_authenticate(user=user)
        resp = api_client.get(
            reverse("analytics-dashboard"),
            {"view": "monthly", "year": 2026, "month": 12},
        )
        assert resp.status_code == status.HTTP_200_OK
        kpis = resp.data["kpis"]
        assert kpis["total_balance"] == "3500.00"
        assert kpis["total_income"] == "4000.00"
        assert kpis["total_expenses"] == "500.00"
        assert kpis["monthly_savings"] == "3500.00"
        assert len(resp.data["expense_breakdown"]) == 1
        assert resp.data["expense_breakdown"][0]["name"] == "Food"
        assert len(resp.data["recent_transactions"]) == 2

    def test_reports_and_smart_insights_endpoints(self, api_client):
        user = register_user(email="rep@spendwise.dev", password="StrongPassword123!")
        acct = Account.objects.get(user=user, is_default=True)
        salary = Category.objects.get(name="Salary", category_type="INCOME", is_system=True)
        food = Category.objects.get(name="Food", category_type="EXPENSE", is_system=True)

        create_transaction(
            user=user,
            validated_data={
                "account": acct,
                "category": salary,
                "transaction_type": "INCOME",
                "amount": Decimal("5000.00"),
                "transaction_date": date(2026, 12, 1),
            },
        )
        # Previous month food: 100
        create_transaction(
            user=user,
            validated_data={
                "account": acct,
                "category": food,
                "transaction_type": "EXPENSE",
                "amount": Decimal("100.00"),
                "transaction_date": date(2026, 11, 10),
            },
        )
        # Current month food: 250 (+150% spike)
        create_transaction(
            user=user,
            validated_data={
                "account": acct,
                "category": food,
                "transaction_type": "EXPENSE",
                "amount": Decimal("250.00"),
                "transaction_date": date(2026, 12, 10),
            },
        )

        api_client.force_authenticate(user=user)
        rep_resp = api_client.get(
            reverse("analytics-reports"),
            {"start_date": "2026-01-01", "end_date": "2026-12-31", "year": 2026},
        )
        assert rep_resp.status_code == status.HTTP_200_OK
        assert rep_resp.data["summary"]["total_income"] == "5000.00"
        assert rep_resp.data["summary"]["total_expense"] == "350.00"
        assert rep_resp.data["yearly_report"]["year"] == 2026
        assert len(rep_resp.data["highest_spending_categories"]) == 1

        ins_resp = api_client.get(
            reverse("analytics-insights"),
            {"date": "2026-12-12"},
        )
        assert ins_resp.status_code == status.HTTP_200_OK
        assert "disclaimer" in ins_resp.data
        assert "not constitute guaranteed financial advice" in ins_resp.data["disclaimer"]
        categories_found = {item["category"] for item in ins_resp.data["insights"]}
        assert "SUMMARY" in categories_found
        assert "CATEGORY_SPIKE" in categories_found

        health_resp = api_client.get(
            reverse("analytics-health-score"),
            {"date": "2026-12-12"},
        )
        assert health_resp.status_code == status.HTTP_200_OK
        assert 0 <= health_resp.data["score"] <= 100
        assert len(health_resp.data["pillars"]) == 4
        assert "safe_to_spend_daily" in health_resp.data
        assert "runway_months" in health_resp.data

        nila_resp = api_client.post(
            reverse("analytics-nila"),
            {"message": "What is my financial health score?"},
            format="json",
        )
        assert nila_resp.status_code == status.HTTP_200_OK
        assert nila_resp.data["assistant"] == "Nila"
        assert "Health Score" in nila_resp.data["reply"]

        casual_resp = api_client.post(
            reverse("analytics-nila"),
            {"message": "How are you?"},
            format="json",
        )
        assert casual_resp.status_code == status.HTTP_200_OK
        assert "doing great" in casual_resp.data["reply"].lower()
