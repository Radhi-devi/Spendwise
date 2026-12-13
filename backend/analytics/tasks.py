from celery import shared_task
from django.apps import apps
from django.contrib.auth import get_user_model
from django.utils import timezone

from .insights import get_smart_insights


@shared_task
def send_monthly_summaries():
    """Generate monthly financial summary notifications for active users."""
    if not apps.is_installed("notifications"):
        return 0

    from notifications.services import create_monthly_summary_notification

    User = get_user_model()
    sent = 0
    today = timezone.localdate()

    for user in User.objects.filter(is_active=True).select_related("profile"):
        profile = getattr(user, "profile", None)
        if profile and not profile.email_notifications_enabled:
            continue
        summary_data = get_smart_insights(user=user, reference_date=today)
        summary_item = next(
            (i for i in summary_data["insights"] if i["id"] == "monthly-summary"),
            None,
        )
        if summary_item:
            create_monthly_summary_notification(
                user=user,
                title=summary_item["title"],
                message=summary_item["description"],
            )
            sent += 1
    return sent
