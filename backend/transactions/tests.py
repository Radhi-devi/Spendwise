from datetime import date
from decimal import Decimal
import pytest
from django.db import IntegrityError
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import Account
from accounts.services import register_user
from categories.models import Category
from categories.services import seed_default_categories
from transactions.models import Transaction


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestTransactions:
    def setup_method(self):
        seed_default_categories()

    def test_income_and_expense_update_account_balance_atomically(self, api_client):
        user = register_user(email="tx@spendwise.dev", password="StrongPassword123!")
        account = Account.objects.get(user=user, is_default=True)
        salary_cat = Category.objects.get(name="Salary", category_type="INCOME", is_system=True)
        food_cat = Category.objects.get(name="Food", category_type="EXPENSE", is_system=True)

        api_client.force_authenticate(user=user)

        # Add income 5000.00
        inc_resp = api_client.post(
            reverse("transaction-list"),
            {
                "account": str(account.id),
                "category": str(salary_cat.id),
                "transaction_type": "INCOME",
                "amount": "5000.00",
                "transaction_date": "2026-12-01",
                "source_or_merchant": "Acme Corp",
                "payment_method": "BANK_TRANSFER",
            },
            format="json",
        )
        assert inc_resp.status_code == status.HTTP_201_CREATED
        account.refresh_from_db()
        assert account.balance == Decimal("5000.00")

        # Add expense 125.50
        exp_resp = api_client.post(
            reverse("transaction-list"),
            {
                "account": str(account.id),
                "category": str(food_cat.id),
                "transaction_type": "EXPENSE",
                "amount": "125.50",
                "transaction_date": "2026-12-02",
                "source_or_merchant": "Whole Foods",
                "payment_method": "CARD",
            },
            format="json",
        )
        assert exp_resp.status_code == status.HTTP_201_CREATED
        account.refresh_from_db()
        assert account.balance == Decimal("4874.50")
        exp_id = exp_resp.data["id"]

        # Edit expense to 200.00
        patch_resp = api_client.patch(
            reverse("transaction-detail", args=[exp_id]),
            {"amount": "200.00"},
            format="json",
        )
        assert patch_resp.status_code == status.HTTP_200_OK
        account.refresh_from_db()
        assert account.balance == Decimal("4800.00")

        # Delete expense reverts balance back to 5000.00
        del_resp = api_client.delete(reverse("transaction-detail", args=[exp_id]))
        assert del_resp.status_code == status.HTTP_204_NO_CONTENT
        account.refresh_from_db()
        assert account.balance == Decimal("5000.00")

    def test_mismatched_category_type_rejected(self, api_client):
        user = register_user(email="mismatch@spendwise.dev", password="StrongPassword123!")
        account = Account.objects.get(user=user, is_default=True)
        food_cat = Category.objects.get(name="Food", category_type="EXPENSE", is_system=True)
        api_client.force_authenticate(user=user)

        resp = api_client.post(
            reverse("transaction-list"),
            {
                "account": str(account.id),
                "category": str(food_cat.id),
                "transaction_type": "INCOME",
                "amount": "100.00",
                "transaction_date": "2026-12-01",
            },
            format="json",
        )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST

    def test_cross_user_transaction_isolation_and_csv_export(self, api_client):
        user_a = register_user(email="txa@spendwise.dev", password="StrongPassword123!")
        user_b = register_user(email="txb@spendwise.dev", password="StrongPassword123!")
        acct_a = Account.objects.get(user=user_a, is_default=True)
        food_cat = Category.objects.get(name="Food", category_type="EXPENSE", is_system=True)

        api_client.force_authenticate(user=user_a)
        tx_resp = api_client.post(
            reverse("transaction-list"),
            {
                "account": str(acct_a.id),
                "category": str(food_cat.id),
                "transaction_type": "EXPENSE",
                "amount": "45.00",
                "transaction_date": "2026-12-05",
                "source_or_merchant": "=HYPERLINK(\"http://evil\")",
            },
            format="json",
        )
        assert tx_resp.status_code == status.HTTP_201_CREATED
        tx_id = tx_resp.data["id"]

        # CSV export escapes formula injection
        csv_resp = api_client.get(reverse("transaction-export-csv"))
        assert csv_resp.status_code == status.HTTP_200_OK
        csv_text = csv_resp.content.decode("utf-8")
        assert "'=HYPERLINK" in csv_text

        # User B cannot view User A's transaction
        api_client.force_authenticate(user=user_b)
        detail_resp = api_client.get(reverse("transaction-detail", args=[tx_id]))
        assert detail_resp.status_code == status.HTTP_404_NOT_FOUND

    def test_db_constraint_rejects_non_positive_amount(self):
        user = register_user(email="dbconst@spendwise.dev", password="StrongPassword123!")
        acct = Account.objects.get(user=user, is_default=True)
        food_cat = Category.objects.get(name="Food", category_type="EXPENSE", is_system=True)
        with pytest.raises(IntegrityError):
            Transaction.objects.create(
                user=user,
                account=acct,
                category=food_cat,
                transaction_type="EXPENSE",
                amount=Decimal("0.00"),
                transaction_date=date(2026, 12, 1),
            )
