import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models

from accounts.models import Account
from categories.models import Category


class Transaction(models.Model):
    """Unified atomic financial ledger entry for Income and Expense."""

    class TransactionType(models.TextChoices):
        INCOME = "INCOME", "Income"
        EXPENSE = "EXPENSE", "Expense"

    class PaymentMethod(models.TextChoices):
        BANK_TRANSFER = "BANK_TRANSFER", "Bank Transfer"
        CARD = "CARD", "Debit / Credit Card"
        CASH = "CASH", "Cash"
        DIGITAL_WALLET = "DIGITAL_WALLET", "Digital Wallet"
        CHECK = "CHECK", "Check"
        OTHER = "OTHER", "Other"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="transactions",
    )
    account = models.ForeignKey(
        Account,
        on_delete=models.PROTECT,
        related_name="transactions",
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name="transactions",
    )
    transaction_type = models.CharField(
        max_length=10,
        choices=TransactionType.choices,
    )
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, default="USD")
    transaction_date = models.DateField(db_index=True)
    source_or_merchant = models.CharField(max_length=150, blank=True)
    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
        default=PaymentMethod.CARD,
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-transaction_date", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(amount__gt=Decimal("0.00")),
                name="transaction_amount_positive",
            ),
        ]
        indexes = [
            models.Index(fields=["user", "-transaction_date"]),
            models.Index(fields=["user", "transaction_type", "-transaction_date"]),
            models.Index(fields=["user", "category"]),
        ]

    def __str__(self):
        return f"{self.transaction_type} {self.amount} {self.currency} ({self.transaction_date})"
