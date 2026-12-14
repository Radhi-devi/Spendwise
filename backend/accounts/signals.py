import logging
from decimal import Decimal
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .models import Account, UserActivityLog, UserProfile

logger = logging.getLogger(__name__)

TRACKED_MODEL_PATHS = {
    "accounts.Account",
    "accounts.UserProfile",
    "categories.Category",
    "transactions.Transaction",
    "budgets.Budget",
    "savings.SavingsGoal",
    "savings.SavingsContribution",
    "recurring.RecurringTransaction",
}

SENSITIVE_FIELDS = {"password", "token", "secret", "refresh", "access"}


def _serialize_snapshot(instance) -> dict:
    """Capture a safe JSON-serializable snapshot of non-sensitive fields."""
    snapshot = {}
    for field in instance._meta.concrete_fields:
        if field.name in SENSITIVE_FIELDS:
            continue
        val = getattr(instance, field.attname, None)
        if val is None or isinstance(val, (bool, int, str)):
            snapshot[field.name] = val
        elif isinstance(val, Decimal):
            snapshot[field.name] = str(val)
        else:
            snapshot[field.name] = str(val)
    return snapshot


def _resolve_user(instance):
    user = getattr(instance, "user", None)
    if user is None and hasattr(instance, "goal"):
        user = getattr(instance.goal, "user", None)
    return user


def _record_activity(sender, instance, action: str):
    label = f"{sender._meta.app_label}.{sender.__name__}"
    if label not in TRACKED_MODEL_PATHS:
        return
    try:
        user = _resolve_user(instance)
        UserActivityLog.objects.create(
            user=user,
            user_email=user.email if user else "",
            action=action,
            model_name=sender.__name__,
            object_id=str(instance.pk),
            object_repr=str(instance)[:255],
            details=_serialize_snapshot(instance),
        )
    except Exception as exc:
        logger.warning("Failed to record activity log for %s: %s", label, exc)


@receiver(post_save)
def log_model_save(sender, instance, created, **kwargs):
    action = UserActivityLog.Action.CREATE if created else UserActivityLog.Action.UPDATE
    _record_activity(sender, instance, action)


@receiver(post_delete)
def log_model_delete(sender, instance, **kwargs):
    _record_activity(sender, instance, UserActivityLog.Action.DELETE)
