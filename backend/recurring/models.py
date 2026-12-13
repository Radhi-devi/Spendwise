import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models

from accounts.models import Account
from categories.models import Category
from transactions.models import Transaction


class RecurringTransaction(models.Model):
    """Scheduled recurring income or expense rule processed automatically."""

    class Frequency(models.TextChoices):
        DAILY = "DAILY", "Daily"
        WEEKLY = "WEEKLY", "Weekly"
        MONTHLY = "MONTHLY", "Monthly"
        YEARLY = "YEARLY", "Yearly"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="recurring_transactions",
    )
    account = models.ForeignKey(
        Account,
        on_delete=models.PROTECT,
        related_name="recurring_transactions",
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name="recurring_transactions",
    )
    transaction_type = models.CharField(
        max_length=10,
        choices=Transaction.TransactionType.choices,
    )
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, default="USD")
    source_or_merchant = models.CharField(max_length=150, blank=True)
    payment_method = models.CharField(
        max_length=20,
        choices=Transaction.PaymentMethod.choices,
        default=Transaction.PaymentMethod.BANK_TRANSFER,
    )
    notes = models.TextField(blank=True)
    frequency = models.CharField(
        max_length=10,
        choices=Frequency.choices,
        default=Frequency.MONTHLY,
    )
    start_date = models.DateField()
    next_run_date = models.DateField(db_index=True)
    last_run_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["next_run_date", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(amount__gt=Decimal("0.00")),
                name="recurring_amount_positive",
            ),
        ]
        indexes = [
            models.Index(fields=["user", "is_active", "next_run_date"]),
        ]

    def __str__(self):
        return f"{self.source_or_merchant or self.category.name} ({self.frequency})"


class RecurringExecutionLog(models.Model):
    """Idempotent execution audit log preventing duplicate recurring transactions."""

    class Status(models.TextChoices):
        SUCCESS = "SUCCESS", "Success"
        FAILED = "FAILED", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recurring_transaction = models.ForeignKey(
        RecurringTransaction,
        on_delete=models.CASCADE,
        related_name="executions",
    )
    scheduled_date = models.DateField()
    transaction = models.OneToOneField(
        Transaction,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recurring_execution",
    )
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.SUCCESS,
    )
    error_message = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-scheduled_date", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["recurring_transaction", "scheduled_date"],
                name="unique_recurring_execution_per_date",
            )
        ]
