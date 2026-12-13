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
from recurring.models import RecurringExecutionLog, RecurringTransaction
from recurring.services import compute_next_date, execute_recurring_transaction, process_all_due_recurring
from transactions.models import Transaction


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestRecurringTransactions:
    def setup_method(self):
        seed_default_categories()

    def test_recurring_execution_creates_transaction_and_prevents_duplicates(self, api_client):
        user = register_user(email="rec@spendwise.dev", password="StrongPassword123!")
        acct = Account.objects.get(user=user, is_default=True)
        rent = Category.objects.get(name="Rent", category_type="EXPENSE", is_system=True)

        api_client.force_authenticate(user=user)
        create_resp = api_client.post(
            reverse("recurring-list"),
            {
                "account": str(acct.id),
                "category": str(rent.id),
                "transaction_type": "EXPENSE",
                "amount": "1500.00",
                "source_or_merchant": "Apex Apartments",
                "frequency": "MONTHLY",
                "start_date": "2026-10-31",
            },
            format="json",
        )
        assert create_resp.status_code == status.HTTP_201_CREATED
        rec_id = create_resp.data["id"]

        # Process up to 2026-12-05 -> should create Oct 31 and Nov 30 (month-end clamped!), next_run_date = Dec 30
        count = process_all_due_recurring(as_of_date=date(2026, 12, 5))
        assert count == 2
        assert Transaction.objects.filter(user=user).count() == 2
        assert RecurringExecutionLog.objects.filter(recurring_transaction_id=rec_id).count() == 2

        rule = RecurringTransaction.objects.get(pk=rec_id)
        assert rule.last_run_date == date(2026, 11, 30)
        assert rule.next_run_date == date(2026, 12, 30)

        # Re-running on same date must not duplicate transactions
        count_again = process_all_due_recurring(as_of_date=date(2026, 12, 5))
        assert count_again == 0
        assert Transaction.objects.filter(user=user).count() == 2

        acct.refresh_from_db()
        assert acct.balance == Decimal("-3000.00")

    def test_pause_and_resume_skips_execution_when_paused(self, api_client):
        user = register_user(email="recpause@spendwise.dev", password="StrongPassword123!")
        acct = Account.objects.get(user=user, is_default=True)
        salary = Category.objects.get(name="Salary", category_type="INCOME", is_system=True)

        rule = RecurringTransaction.objects.create(
            user=user,
            account=acct,
            category=salary,
            transaction_type="INCOME",
            amount=Decimal("2500.00"),
            source_or_merchant="Employer",
            frequency="WEEKLY",
            start_date=date(2026, 12, 1),
            next_run_date=date(2026, 12, 1),
        )

        api_client.force_authenticate(user=user)
        pause_resp = api_client.post(reverse("recurring-pause", args=[rule.id]))
        assert pause_resp.status_code == status.HTTP_200_OK
        assert pause_resp.data["is_active"] is False

        created = execute_recurring_transaction(rule.id, as_of_date=date(2026, 12, 10))
        assert created == []

        resume_resp = api_client.post(reverse("recurring-resume", args=[rule.id]))
        assert resume_resp.status_code == status.HTTP_200_OK
        assert resume_resp.data["is_active"] is True

    def test_compute_next_date_frequencies(self):
        assert compute_next_date(date(2026, 12, 1), "DAILY") == date(2026, 12, 2)
        assert compute_next_date(date(2026, 12, 1), "WEEKLY") == date(2026, 12, 8)
        assert compute_next_date(date(2026, 1, 31), "MONTHLY") == date(2026, 2, 28)
        assert compute_next_date(date(2024, 2, 29), "YEARLY") == date(2025, 2, 28)
