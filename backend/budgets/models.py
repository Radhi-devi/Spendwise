import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models

from categories.models import Category


def default_thresholds():
    return [75, 90, 100]


class Budget(models.Model):
    """Category-wise or overall spending budget with configurable threshold alerts."""

    class PeriodType(models.TextChoices):
        MONTHLY = "MONTHLY", "Monthly"
        CUSTOM = "CUSTOM", "Custom Period"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="budgets",
    )
    name = models.CharField(max_length=120)
    category = models.ForeignKey(
        Category,
        on_delete=models.CASCADE,
        related_name="budgets",
        null=True,
        blank=True,
    )
    period_type = models.CharField(
        max_length=10,
        choices=PeriodType.choices,
        default=PeriodType.MONTHLY,
    )
    amount_limit = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, default="USD")
    start_date = models.DateField(db_index=True)
    end_date = models.DateField(db_index=True)
    alert_thresholds = models.JSONField(default=default_thresholds)
    triggered_thresholds = models.JSONField(default=list)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-start_date", "name"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(amount_limit__gt=Decimal("0.00")),
                name="budget_amount_limit_positive",
            ),
            models.CheckConstraint(
                condition=models.Q(end_date__gte=models.F("start_date")),
                name="budget_end_date_after_start",
            ),
        ]
        indexes = [
            models.Index(fields=["user", "start_date", "end_date"]),
        ]

    def __str__(self):
        return f"{self.name} ({self.start_date} - {self.end_date})"
