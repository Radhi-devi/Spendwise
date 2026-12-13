import logging
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

from .models import Notification

logger = logging.getLogger(__name__)


def _broadcast_notification(notification: Notification) -> None:
    """Push newly created notification to the user's Channels WebSocket group."""
    channel_layer = get_channel_layer()
    if not channel_layer:
        return
    group_name = f"user_{notification.user_id}"
    payload = {
        "id": str(notification.id),
        "notification_type": notification.notification_type,
        "title": notification.title,
        "message": notification.message,
        "metadata": notification.metadata,
        "is_read": notification.is_read,
        "created_at": notification.created_at.isoformat(),
    }
    try:
        async_to_sync(channel_layer.group_send)(
            group_name,
            {"type": "notification.message", "payload": payload},
        )
    except Exception as exc:
        logger.warning("Channels broadcast skipped: %s", exc)


def create_notification(*, user, notification_type: str, title: str, message: str, metadata: dict = None) -> Notification:
    notification = Notification.objects.create(
        user=user,
        notification_type=notification_type,
        title=title,
        message=message,
        metadata=metadata or {},
    )
    _broadcast_notification(notification)
    return notification


def create_budget_alert_notification(*, user, budget, threshold: int, utilization_percent, spent_amount):
    title = f"Budget Alert: {budget.name} reached {threshold}%"
    message = (
        f"Spending for '{budget.name}' is at {utilization_percent}% "
        f"({spent_amount} {budget.currency} of {budget.amount_limit} {budget.currency})."
    )
    return create_notification(
        user=user,
        notification_type=Notification.NotificationType.BUDGET_ALERT,
        title=title,
        message=message,
        metadata={
            "budget_id": str(budget.id),
            "threshold": threshold,
            "utilization_percent": str(utilization_percent),
        },
    )


def create_savings_goal_notification(*, user, goal, contribution_amount, completed: bool = False):
    if completed:
        title = f"Goal Reached: {goal.name}!"
        message = (
            f"Congratulations! Your savings goal '{goal.name}' reached its target of "
            f"{goal.target_amount} {goal.currency}."
        )
    else:
        title = f"Savings Contribution Logged: {goal.name}"
        message = (
            f"Added {contribution_amount} {goal.currency} toward '{goal.name}' "
            f"({goal.progress_percent}% complete)."
        )
    return create_notification(
        user=user,
        notification_type=Notification.NotificationType.SAVINGS_UPDATE,
        title=title,
        message=message,
        metadata={"goal_id": str(goal.id), "completed": completed},
    )


def create_recurring_reminder_notification(*, user, recurring):
    label = recurring.source_or_merchant or recurring.category.name
    title = f"Upcoming Recurring {recurring.transaction_type.title()}: {label}"
    message = (
        f"Scheduled {recurring.frequency.lower()} {recurring.transaction_type.lower()} of "
        f"{recurring.amount} {recurring.currency} on {recurring.next_run_date.isoformat()}."
    )
    return create_notification(
        user=user,
        notification_type=Notification.NotificationType.RECURRING_REMINDER,
        title=title,
        message=message,
        metadata={"recurring_id": str(recurring.id)},
    )


def create_monthly_summary_notification(*, user, title: str, message: str):
    return create_notification(
        user=user,
        notification_type=Notification.NotificationType.MONTHLY_SUMMARY,
        title=title,
        message=message,
    )
