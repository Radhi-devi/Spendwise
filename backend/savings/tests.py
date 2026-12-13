from datetime import date
from decimal import Decimal
import pytest
from django.db import IntegrityError
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import Account
from accounts.services import register_user
from savings.models import SavingsGoal


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestSavingsGoals:
    def test_create_goal_and_contribute_atomically_updates_account_and_completes_goal(self, api_client):
        user = register_user(email="save@spendwise.dev", password="StrongPassword123!")
        account = Account.objects.get(user=user, is_default=True)
        account.balance = Decimal("2000.00")
        account.save()

        api_client.force_authenticate(user=user)
        create_resp = api_client.post(
            reverse("savings-goal-list"),
            {
                "name": "Emergency Fund",
                "target_amount": "1000.00",
                "target_date": "2027-06-01",
            },
            format="json",
        )
        assert create_resp.status_code == status.HTTP_201_CREATED
        goal_id = create_resp.data["id"]

        # First contribution: 400.00 from Checking account
        c1_resp = api_client.post(
            reverse("savings-goal-contribute", args=[goal_id]),
            {
                "account": str(account.id),
                "amount": "400.00",
                "contribution_date": "2026-12-10",
                "notes": "Initial deposit",
            },
            format="json",
        )
        assert c1_resp.status_code == status.HTTP_201_CREATED
        assert c1_resp.data["current_amount"] == "400.00"
        assert c1_resp.data["remaining_amount"] == "600.00"
        assert c1_resp.data["progress_percent"] == "40.00"
        assert c1_resp.data["status"] == "ACTIVE"

        account.refresh_from_db()
        assert account.balance == Decimal("1600.00")

        # Second contribution: 600.00 -> goal reaches 100% and marks COMPLETED
        c2_resp = api_client.post(
            reverse("savings-goal-contribute", args=[goal_id]),
            {
                "amount": "600.00",
                "contribution_date": "2026-12-12",
            },
            format="json",
        )
        assert c2_resp.status_code == status.HTTP_201_CREATED
        assert c2_resp.data["current_amount"] == "1000.00"
        assert c2_resp.data["remaining_amount"] == "0.00"
        assert c2_resp.data["progress_percent"] == "100.00"
        assert c2_resp.data["status"] == "COMPLETED"
        assert c2_resp.data["is_completed"] is True

    def test_cross_user_savings_goal_isolation(self, api_client):
        user_a = register_user(email="savea@spendwise.dev", password="StrongPassword123!")
        user_b = register_user(email="saveb@spendwise.dev", password="StrongPassword123!")
        goal = SavingsGoal.objects.create(
            user=user_a,
            name="Private Goal",
            target_amount=Decimal("500.00"),
        )

        api_client.force_authenticate(user=user_b)
        resp = api_client.get(reverse("savings-goal-detail", args=[goal.id]))
        assert resp.status_code == status.HTTP_404_NOT_FOUND

    def test_savings_goal_db_constraint(self):
        user = register_user(email="saveconst@spendwise.dev", password="StrongPassword123!")
        with pytest.raises(IntegrityError):
            SavingsGoal.objects.create(
                user=user,
                name="Zero Target",
                target_amount=Decimal("0.00"),
            )
