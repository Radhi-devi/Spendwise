import logging
from decimal import Decimal
from django.conf import settings
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core.mail import send_mail
from django.db import transaction
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from .models import Account, User, UserProfile

logger = logging.getLogger(__name__)
token_generator = PasswordResetTokenGenerator()


@transaction.atomic
def register_user(
    *,
    email: str,
    password: str,
    first_name: str = "",
    last_name: str = "",
    default_currency: str = "USD",
) -> User:
    """Create a user, profile, and default checking account atomically."""
    user = User.objects.create_user(
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
    )
    UserProfile.objects.create(
        user=user,
        default_currency=default_currency.upper(),
    )
    Account.objects.create(
        user=user,
        name="Primary Checking",
        account_type=Account.AccountType.CHECKING,
        currency=default_currency.upper(),
        balance=Decimal("0.00"),
        is_default=True,
    )
    logger.info("New user account provisioned: %s", user.id)
    return user


def send_password_reset_email(user: User) -> dict:
    """Generate a single-use password reset token and dispatch an email."""
    uid = urlsafe_base64_encode(force_bytes(str(user.pk)))
    token = token_generator.make_token(user)
    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?uid={uid}&token={token}"
    subject = "Reset your SpendWise password"
    message = (
        f"Hello {user.full_name},\n\n"
        f"Use the link below to reset your SpendWise password:\n{reset_url}\n\n"
        "If you did not request this change, you can safely ignore this email."
    )
    send_mail(
        subject=subject,
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )
    return {"uid": uid, "token": token}


@transaction.atomic
def set_default_account(user: User, account: Account) -> Account:
    """Mark one account as default while clearing the flag on sibling accounts."""
    Account.objects.filter(user=user, is_default=True).exclude(pk=account.pk).update(
        is_default=False
    )
    account.is_default = True
    account.save(update_fields=["is_default", "updated_at"])
    return account
