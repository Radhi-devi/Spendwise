from decimal import Decimal
from django.db import transaction
from rest_framework.exceptions import ValidationError

from accounts.models import Account
from .models import Transaction


def _signed_delta(tx_type: str, amount: Decimal) -> Decimal:
    return amount if tx_type == Transaction.TransactionType.INCOME else -amount


def _validate_ownership_and_type(user, account, category, transaction_type):
    if account.user_id != user.id:
        raise ValidationError({"account": "Selected account does not belong to you."})
    if category.user_id is not None and category.user_id != user.id:
        raise ValidationError({"category": "Selected category does not belong to you."})
    if category.category_type != transaction_type:
        raise ValidationError(
            {
                "category": (
                    f"Category '{category.name}' is a {category.category_type.lower()} category "
                    f"and cannot be used for {transaction_type.lower()}."
                )
            }
        )


def _after_expense_change(user, tx_date, category):
    """Evaluate budget thresholds when available without creating circular import dependencies."""
    from django.apps import apps
    if apps.is_installed("budgets"):
        from budgets.services import evaluate_budgets_for_expense
        evaluate_budgets_for_expense(user=user, expense_date=tx_date, category=category)


@transaction.atomic
def create_transaction(*, user, validated_data: dict) -> Transaction:
    """Create a transaction and atomically update the target account balance."""
    account = Account.objects.select_for_update().get(pk=validated_data["account"].pk)
    category = validated_data["category"]
    tx_type = validated_data["transaction_type"]
    amount = validated_data["amount"]

    _validate_ownership_and_type(user, account, category, tx_type)

    currency = validated_data.get("currency") or account.currency
    tx = Transaction.objects.create(
        user=user,
        account=account,
        category=category,
        transaction_type=tx_type,
        amount=amount,
        currency=currency.upper(),
        transaction_date=validated_data["transaction_date"],
        source_or_merchant=validated_data.get("source_or_merchant", ""),
        payment_method=validated_data.get("payment_method", Transaction.PaymentMethod.CARD),
        notes=validated_data.get("notes", ""),
    )

    account.balance = account.balance + _signed_delta(tx_type, amount)
    account.save(update_fields=["balance", "updated_at"])

    if tx_type == Transaction.TransactionType.EXPENSE:
        _after_expense_change(user, tx.transaction_date, tx.category)

    return tx


@transaction.atomic
def update_transaction(*, instance: Transaction, validated_data: dict) -> Transaction:
    """Update a transaction and reconcile account balance deltas atomically."""
    old_account = Account.objects.select_for_update().get(pk=instance.account_id)
    old_delta = _signed_delta(instance.transaction_type, instance.amount)

    new_account_obj = validated_data.get("account", instance.account)
    if new_account_obj.pk == old_account.pk:
        new_account = old_account
    else:
        new_account = Account.objects.select_for_update().get(pk=new_account_obj.pk)

    new_category = validated_data.get("category", instance.category)
    new_type = validated_data.get("transaction_type", instance.transaction_type)
    new_amount = validated_data.get("amount", instance.amount)

    _validate_ownership_and_type(instance.user, new_account, new_category, new_type)

    # Reverse old balance effect
    old_account.balance = old_account.balance - old_delta
    if new_account.pk == old_account.pk:
        new_delta = _signed_delta(new_type, new_amount)
        old_account.balance = old_account.balance + new_delta
        old_account.save(update_fields=["balance", "updated_at"])
    else:
        old_account.save(update_fields=["balance", "updated_at"])
        new_delta = _signed_delta(new_type, new_amount)
        new_account.balance = new_account.balance + new_delta
        new_account.save(update_fields=["balance", "updated_at"])

    for field in [
        "account",
        "category",
        "transaction_type",
        "amount",
        "currency",
        "transaction_date",
        "source_or_merchant",
        "payment_method",
        "notes",
    ]:
        if field in validated_data:
            setattr(instance, field, validated_data[field])
    instance.currency = instance.currency.upper()
    instance.save()

    if instance.transaction_type == Transaction.TransactionType.EXPENSE:
        _after_expense_change(instance.user, instance.transaction_date, instance.category)

    return instance


@transaction.atomic
def delete_transaction(*, instance: Transaction) -> None:
    """Delete a transaction and revert its effect on the account balance."""
    account = Account.objects.select_for_update().get(pk=instance.account_id)
    delta = _signed_delta(instance.transaction_type, instance.amount)
    account.balance = account.balance - delta
    account.save(update_fields=["balance", "updated_at"])
    instance.delete()
