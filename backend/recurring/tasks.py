from datetime import timedelta
from celery import shared_task
from django.apps import apps
from django.utils import timezone

from .models import RecurringTransaction
from .services import process_all_due_recurring


@shared_task
def process_due_recurring_transactions():
    """Celery Beat task creating due recurring transactions."""
    return process_all_due_recurring()


@shared_task
def send_recurring_reminders():
    """Send reminders for recurring transactions scheduled within the next 3 days."""
    if not apps.is_installed("notifications"):
        return 0

    from notifications.services import create_recurring_reminder_notification

    today = timezone.localdate()
    horizon = today + timedelta(days=3)
    upcoming = RecurringTransaction.objects.filter(
        is_active=True,
        next_run_date__gte=today,
        next_run_date__lte=horizon,
    ).select_related("user", "category")

    sent = 0
    for rule in upcoming:
        create_recurring_reminder_notification(user=rule.user, recurring=rule)
        sent += 1
    return sent
