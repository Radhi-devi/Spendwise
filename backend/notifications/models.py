import uuid
from django.conf import settings
from django.db import models


class Notification(models.Model):
    """Persistent user notifications delivered in-app and over Django Channels."""

    class NotificationType(models.TextChoices):
        BUDGET_ALERT = "BUDGET_ALERT", "Budget Alert"
        SAVINGS_UPDATE = "SAVINGS_UPDATE", "Savings Goal Update"
        RECURRING_REMINDER = "RECURRING_REMINDER", "Recurring Reminder"
        MONTHLY_SUMMARY = "MONTHLY_SUMMARY", "Monthly Summary"
        SYSTEM = "SYSTEM", "System"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    notification_type = models.CharField(
        max_length=25,
        choices=NotificationType.choices,
        default=NotificationType.SYSTEM,
    )
    title = models.CharField(max_length=160)
    message = models.TextField()
    metadata = models.JSONField(default=dict, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "is_read", "-created_at"]),
        ]

    def __str__(self):
        return f"[{self.notification_type}] {self.title}"
