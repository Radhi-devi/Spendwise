import uuid
from decimal import Decimal, ROUND_HALF_UP
from django.conf import settings
from django.db import models

from accounts.models import Account

TWO_PLACES = Decimal("0.01")


class SavingsGoal(models.Model):
    """User savings target with atomic contribution tracking."""

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        COMPLETED = "COMPLETED", "Completed"
        PAUSED = "PAUSED", "Paused"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="savings_goals",
    )
    name = models.CharField(max_length=120)
    target_amount = models.DecimalField(max_digits=14, decimal_places=2)
    current_amount = models.DecimalField(
        max_digits=14, decimal_places=2, default=Decimal("0.00")
    )
    currency = models.CharField(max_length=3, default="USD")
    target_date = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=15,
        choices=Status.choices,
        default=Status.ACTIVE,
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["status", "target_date", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(target_amount__gt=Decimal("0.00")),
                name="savings_goal_target_positive",
            ),
            models.CheckConstraint(
                condition=models.Q(current_amount__gte=Decimal("0.00")),
                name="savings_goal_current_non_negative",
            ),
        ]
        indexes = [models.Index(fields=["user", "status"])]

    def __str__(self):
        return f"{self.name} ({self.current_amount}/{self.target_amount})"

    @property
    def remaining_amount(self) -> Decimal:
        diff = self.target_amount - self.current_amount
        return max(Decimal("0.00"), diff).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)

    @property
    def progress_percent(self) -> Decimal:
        if self.target_amount <= Decimal("0.00"):
            return Decimal("0.00")
        pct = min(Decimal("100.00"), (self.current_amount / self.target_amount) * Decimal("100"))
        return pct.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


class SavingsContribution(models.Model):
    """Individual deposit toward a SavingsGoal."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    goal = models.ForeignKey(
        SavingsGoal,
        on_delete=models.CASCADE,
        related_name="contributions",
    )
    account = models.ForeignKey(
        Account,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="savings_contributions",
    )
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    contribution_date = models.DateField()
    notes = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-contribution_date", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(amount__gt=Decimal("0.00")),
                name="savings_contribution_amount_positive",
            ),
        ]

    def __str__(self):
        return f"+{self.amount} -> {self.goal.name}"
