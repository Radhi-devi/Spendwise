from decimal import Decimal
import re
import pytest
from django.core import mail
from django.db import IntegrityError
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import Account, User, UserActivityLog, UserProfile
from accounts.services import register_user


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user_factory(db):
    def create_user(email="alice@spendwise.dev", password="StrongPassword123!", **kwargs):
        return register_user(email=email, password=password, **kwargs)
    return create_user


@pytest.mark.django_db
class TestAuthentication:
    def test_register_creates_user_profile_and_default_account(self, api_client):
        url = reverse("auth-register")
        payload = {
            "email": "Alice@Example.com",
            "password": "StrongPassword123!",
            "password_confirm": "StrongPassword123!",
            "first_name": "Alice",
            "last_name": "Morgan",
            "default_currency": "usd",
        }
        response = api_client.post(url, payload, format="json")
        assert response.status_code == status.HTTP_201_CREATED
        assert "access" in response.data
        assert "refresh" in response.data
        assert response.data["user"]["email"] == "alice@example.com"
        assert response.data["user"]["profile"]["default_currency"] == "USD"

        user = User.objects.get(email="alice@example.com")
        assert UserProfile.objects.filter(user=user).exists()
        default_acct = Account.objects.get(user=user, is_default=True)
        assert default_acct.name == "Primary Checking"
        assert default_acct.balance == Decimal("0.00")

    def test_duplicate_email_registration_rejected(self, api_client, user_factory):
        user_factory(email="dup@spendwise.dev")
        response = api_client.post(
            reverse("auth-register"),
            {
                "email": "DUP@spendwise.dev",
                "password": "StrongPassword123!",
                "password_confirm": "StrongPassword123!",
            },
            format="json",
        )
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_login_refresh_and_logout_blacklists_token(self, api_client, user_factory):
        user_factory(email="bob@spendwise.dev", password="StrongPassword123!")
        login_resp = api_client.post(
            reverse("auth-login"),
            {"email": "bob@spendwise.dev", "password": "StrongPassword123!"},
            format="json",
        )
        assert login_resp.status_code == status.HTTP_200_OK
        access = login_resp.data["access"]
        refresh = login_resp.data["refresh"]

        # Refresh token rotation
        refresh_resp = api_client.post(
            reverse("auth-token-refresh"),
            {"refresh": refresh},
            format="json",
        )
        assert refresh_resp.status_code == status.HTTP_200_OK
        new_refresh = refresh_resp.data["refresh"]
        new_access = refresh_resp.data["access"]

        # Logout blacklists the active refresh token
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {new_access}")
        logout_resp = api_client.post(
            reverse("auth-logout"),
            {"refresh": new_refresh},
            format="json",
        )
        assert logout_resp.status_code == status.HTTP_200_OK

        # Using blacklisted refresh token fails
        reuse_resp = api_client.post(
            reverse("auth-token-refresh"),
            {"refresh": new_refresh},
            format="json",
        )
        assert reuse_resp.status_code == status.HTTP_401_UNAUTHORIZED

    def test_unauthenticated_me_rejected(self, api_client):
        resp = api_client.get(reverse("auth-me"))
        assert resp.status_code == status.HTTP_401_UNAUTHORIZED

    def test_profile_update_and_change_password(self, api_client, user_factory):
        user = user_factory(email="carol@spendwise.dev", password="OldPassword123!")
        api_client.force_authenticate(user=user)

        patch_resp = api_client.patch(
            reverse("auth-me"),
            {
                "first_name": "Carol",
                "profile": {
                    "default_currency": "EUR",
                    "monthly_income_goal": "6500.00",
                    "timezone": "Europe/Berlin",
                },
            },
            format="json",
        )
        assert patch_resp.status_code == status.HTTP_200_OK
        assert patch_resp.data["first_name"] == "Carol"
        assert patch_resp.data["profile"]["default_currency"] == "EUR"
        assert patch_resp.data["profile"]["monthly_income_goal"] == "6500.00"

        pw_resp = api_client.post(
            reverse("auth-change-password"),
            {
                "current_password": "OldPassword123!",
                "new_password": "NewStrongPassword456!",
                "new_password_confirm": "NewStrongPassword456!",
            },
            format="json",
        )
        assert pw_resp.status_code == status.HTTP_200_OK
        user.refresh_from_db()
        assert user.check_password("NewStrongPassword456!")

    def test_password_reset_flow(self, api_client, user_factory):
        user = user_factory(email="reset@spendwise.dev", password="InitialPassword123!")
        req_resp = api_client.post(
            reverse("auth-password-reset"),
            {"email": "reset@spendwise.dev"},
            format="json",
        )
        assert req_resp.status_code == status.HTTP_200_OK
        assert len(mail.outbox) == 1

        body = mail.outbox[0].body
        match = re.search(r"uid=([^&\s]+)&token=([^\s]+)", body)
        assert match is not None
        uid, token = match.group(1), match.group(2)

        confirm_resp = api_client.post(
            reverse("auth-password-reset-confirm"),
            {
                "uid": uid,
                "token": token,
                "new_password": "ResetPassword999!",
                "new_password_confirm": "ResetPassword999!",
            },
            format="json",
        )
        assert confirm_resp.status_code == status.HTTP_200_OK
        user.refresh_from_db()
        assert user.check_password("ResetPassword999!")


@pytest.mark.django_db
class TestAccountsAndIsolation:
    def test_user_cannot_access_other_users_accounts(self, api_client, user_factory):
        user_a = user_factory(email="usera@spendwise.dev")
        user_b = user_factory(email="userb@spendwise.dev")
        acct_a = Account.objects.get(user=user_a, is_default=True)

        api_client.force_authenticate(user=user_b)
        list_resp = api_client.get(reverse("account-list"))
        assert list_resp.status_code == status.HTTP_200_OK
        ids = [item["id"] for item in list_resp.data["results"]]
        assert str(acct_a.id) not in ids

        detail_resp = api_client.get(reverse("account-detail", args=[acct_a.id]))
        assert detail_resp.status_code == status.HTTP_404_NOT_FOUND

    def test_negative_monthly_income_goal_constraint(self, user_factory):
        user = user_factory(email="constraint@spendwise.dev")
        with pytest.raises(IntegrityError):
            UserProfile.objects.filter(user=user).update(monthly_income_goal=Decimal("-10.00"))

    def test_activity_log_records_create_update_and_delete(self, api_client, user_factory):
        user = user_factory(email="audit@spendwise.dev")
        api_client.force_authenticate(user=user)

        create_resp = api_client.post(
            reverse("account-list"),
            {"name": "Travel Wallet", "account_type": "CASH", "currency": "USD", "balance": "100.00"},
            format="json",
        )
        assert create_resp.status_code == status.HTTP_201_CREATED
        acct_id = create_resp.data["id"]

        patch_resp = api_client.patch(
            reverse("account-detail", args=[acct_id]),
            {"name": "Vacation Wallet"},
            format="json",
        )
        assert patch_resp.status_code == status.HTTP_200_OK

        del_resp = api_client.delete(reverse("account-detail", args=[acct_id]))
        assert del_resp.status_code == status.HTTP_204_NO_CONTENT

        actions = list(
            UserActivityLog.objects.filter(object_id=acct_id)
            .order_by("created_at")
            .values_list("action", flat=True)
        )
        assert actions == ["CREATE", "UPDATE", "DELETE"]
