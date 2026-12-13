from decimal import Decimal, ROUND_HALF_UP
from django.apps import apps
from django.db.models import DecimalField, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone

from transactions.models import Transaction
from .models import Budget

TWO_PLACES = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return (val or Decimal("0.00")).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def calculate_budget_metrics(budget: Budget) -> dict:
    """Compute spent, remaining, and utilization percentage for a single budget."""
    tx_qs = Transaction.objects.filter(
        user=budget.user,
        transaction_type=Transaction.TransactionType.EXPENSE,
        transaction_date__gte=budget.start_date,
        transaction_date__lte=budget.end_date,
    )
    if budget.category_id:
        tx_qs = tx_qs.filter(category_id=budget.category_id)

    agg = tx_qs.aggregate(
        total=Coalesce(
            Sum("amount"),
            Value(Decimal("0.00")),
            output_field=DecimalField(max_digits=14, decimal_places=2),
        )
    )
    spent = _q2(agg["total"])
    limit_amt = _q2(budget.amount_limit)
    remaining = _q2(limit_amt - spent)
    utilization = (
        _q2((spent / limit_amt) * Decimal("100"))
        if limit_amt > Decimal("0.00")
        else Decimal("0.00")
    )

    if utilization >= Decimal("100.00"):
        status_label = "EXCEEDED"
    elif utilization >= Decimal("90.00"):
        status_label = "CRITICAL"
    elif utilization >= Decimal("75.00"):
        status_label = "WARNING"
    else:
        status_label = "ON_TRACK"

    return {
        "spent_amount": spent,
        "remaining_amount": remaining,
        "utilization_percent": utilization,
        "status": status_label,
    }


def summarize_user_budgets(*, user, as_of_date=None) -> dict:
    """Summarize all active budgets covering as_of_date (or latest active budgets)."""
    ref_date = as_of_date or timezone.localdate()
    active_budgets = list(
        Budget.objects.filter(
            user=user,
            is_active=True,
            start_date__lte=ref_date,
            end_date__gte=ref_date,
        ).select_related("category")
    )
    if not active_budgets:
        active_budgets = list(
            Budget.objects.filter(user=user, is_active=True)
            .select_related("category")
            .order_by("-start_date")[:6]
        )

    total_budgeted = Decimal("0.00")
    total_spent = Decimal("0.00")
    items = []

    for b in active_budgets:
        metrics = calculate_budget_metrics(b)
        total_budgeted += b.amount_limit
        total_spent += metrics["spent_amount"]
        items.append(
            {
                "id": str(b.id),
                "name": b.name,
                "category_name": b.category.name if b.category else "All Expenses",
                "amount_limit": str(_q2(b.amount_limit)),
                "spent_amount": str(metrics["spent_amount"]),
                "remaining_amount": str(metrics["remaining_amount"]),
                "utilization_percent": str(metrics["utilization_percent"]),
                "status": metrics["status"],
            }
        )

    utilization_pct = (
        _q2((total_spent / total_budgeted) * Decimal("100"))
        if total_budgeted > Decimal("0.00")
        else Decimal("0.00")
    )

    return {
        "total_budgeted": str(_q2(total_budgeted)),
        "total_spent": str(_q2(total_spent)),
        "utilization_percent": str(utilization_pct),
        "budgets_count": len(items),
        "items": items,
    }


def evaluate_budgets_for_expense(*, user, expense_date, category) -> list:
    """Check matching budgets when an expense is recorded and emit newly crossed threshold alerts."""
    matching_budgets = Budget.objects.filter(
        user=user,
        is_active=True,
        start_date__lte=expense_date,
        end_date__gte=expense_date,
    ).filter(Q(category=category) | Q(category__isnull=True))

    newly_triggered = []
    profile = getattr(user, "profile", None)
    alerts_enabled = profile.budget_alerts_enabled if profile else True

    for budget in matching_budgets:
        metrics = calculate_budget_metrics(budget)
        pct = metrics["utilization_percent"]
        thresholds = sorted(int(t) for t in (budget.alert_thresholds or [75, 90, 100]))
        already = set(int(t) for t in (budget.triggered_thresholds or []))
        crossed_now = [t for t in thresholds if pct >= Decimal(t) and t not in already]

        if crossed_now:
            highest = max(crossed_now)
            budget.triggered_thresholds = sorted(already | set(crossed_now))
            budget.save(update_fields=["triggered_thresholds", "updated_at"])
            newly_triggered.append((budget, highest, metrics))

            if alerts_enabled and apps.is_installed("notifications"):
                from notifications.services import create_budget_alert_notification
                create_budget_alert_notification(
                    user=user,
                    budget=budget,
                    threshold=highest,
                    utilization_percent=metrics["utilization_percent"],
                    spent_amount=metrics["spent_amount"],
                )

    return newly_triggered
