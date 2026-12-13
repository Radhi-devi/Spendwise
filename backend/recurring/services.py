from calendar import monthrange
from datetime import date, timedelta
from django.db import IntegrityError, transaction
from django.utils import timezone

from transactions.services import create_transaction
from .models import RecurringExecutionLog, RecurringTransaction


def compute_next_date(current_date: date, frequency: str) -> date:
    """Calculate the next occurrence date cleanly handling month-end and leap years."""
    if frequency == RecurringTransaction.Frequency.DAILY:
        return current_date + timedelta(days=1)
    if frequency == RecurringTransaction.Frequency.WEEKLY:
        return current_date + timedelta(days=7)
    if frequency == RecurringTransaction.Frequency.MONTHLY:
        next_month = current_date.month + 1
        next_year = current_date.year
        if next_month > 12:
            next_month = 1
            next_year += 1
        max_day = monthrange(next_year, next_month)[1]
        return date(next_year, next_month, min(current_date.day, max_day))
    if frequency == RecurringTransaction.Frequency.YEARLY:
        next_year = current_date.year + 1
        max_day = monthrange(next_year, current_date.month)[1]
        return date(next_year, current_date.month, min(current_date.day, max_day))
    return current_date + timedelta(days=30)


@transaction.atomic
def execute_recurring_transaction(recurring_id, as_of_date: date = None) -> list:
    """Process all due occurrences for a recurring schedule without duplicating dates."""
    target_date = as_of_date or timezone.localdate()
    rule = (
        RecurringTransaction.objects.select_for_update()
        .select_related("user", "account", "category")
        .get(pk=recurring_id)
    )
    if not rule.is_active:
        return []

    created_transactions = []
    while rule.is_active and rule.next_run_date <= target_date:
        if rule.end_date and rule.next_run_date > rule.end_date:
            rule.is_active = False
            break

        run_date = rule.next_run_date
        already_logged = RecurringExecutionLog.objects.filter(
            recurring_transaction=rule,
            scheduled_date=run_date,
        ).exists()

        if not already_logged:
            try:
                with transaction.atomic():
                    tx = create_transaction(
                        user=rule.user,
                        validated_data={
                            "account": rule.account,
                            "category": rule.category,
                            "transaction_type": rule.transaction_type,
                            "amount": rule.amount,
                            "currency": rule.currency,
                            "transaction_date": run_date,
                            "source_or_merchant": rule.source_or_merchant,
                            "payment_method": rule.payment_method,
                            "notes": rule.notes or f"Recurring ({rule.get_frequency_display()})",
                        },
                    )
                    RecurringExecutionLog.objects.create(
                        recurring_transaction=rule,
                        scheduled_date=run_date,
                        transaction=tx,
                        status=RecurringExecutionLog.Status.SUCCESS,
                    )
                    created_transactions.append(tx)
            except IntegrityError:
                # Duplicate execution prevented by unique constraint
                pass

        rule.last_run_date = run_date
        next_date = compute_next_date(run_date, rule.frequency)
        rule.next_run_date = next_date
        if rule.end_date and next_date > rule.end_date:
            rule.is_active = False

    rule.save(update_fields=["last_run_date", "next_run_date", "is_active", "updated_at"])
    return created_transactions


def process_all_due_recurring(as_of_date: date = None) -> int:
    """Iterate all active recurring rules due on or before as_of_date."""
    target_date = as_of_date or timezone.localdate()
    due_ids = list(
        RecurringTransaction.objects.filter(
            is_active=True,
            next_run_date__lte=target_date,
        ).values_list("id", flat=True)
    )
    total_created = 0
    for rid in due_ids:
        txs = execute_recurring_transaction(rid, as_of_date=target_date)
        total_created += len(txs)
    return total_created
