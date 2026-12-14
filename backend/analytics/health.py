from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from django.apps import apps
from django.db.models import DecimalField, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone

from accounts.models import Account
from transactions.models import Transaction

TWO_PLACES = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return (val or Decimal("0.00")).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def calculate_financial_health(*, user, reference_date: date = None) -> dict:
    """Compute a transparent 0-100 Financial Health Score, Runway, and Safe-to-Spend Daily."""
    today = reference_date or timezone.localdate()
    days_in_month = monthrange(today.year, today.month)[1]
    month_start = date(today.year, today.month, 1)
    month_end = date(today.year, today.month, days_in_month)
    days_remaining = max(1, (month_end - today).days + 1)

    # Liquid balance across non-credit accounts
    liquid_balance = _q2(
        Account.objects.filter(
            user=user,
            is_active=True,
        )
        .exclude(account_type=Account.AccountType.CREDIT_CARD)
        .aggregate(
            total=Coalesce(
                Sum("balance"),
                Value(Decimal("0.00")),
                output_field=DecimalField(max_digits=14, decimal_places=2),
            )
        )["total"]
    )

    month_qs = Transaction.objects.filter(
        user=user, transaction_date__gte=month_start, transaction_date__lte=month_end
    )
    month_income = _q2(
        month_qs.filter(transaction_type=Transaction.TransactionType.INCOME).aggregate(
            t=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
        )["t"]
    )
    month_expense = _q2(
        month_qs.filter(transaction_type=Transaction.TransactionType.EXPENSE).aggregate(
            t=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
        )["t"]
    )

    # 1. Savings Rate Pillar (0-30 pts; 20%+ savings rate = 30 pts)
    if month_income > Decimal("0.00"):
        savings_rate = ((month_income - month_expense) / month_income) * Decimal("100")
        savings_score = int(max(0, min(30, round((float(savings_rate) / 20.0) * 30))))
        savings_detail = f"{_q2(savings_rate)}% net savings rate this month"
    else:
        savings_score = 0
        savings_detail = "Log monthly income to score savings rate"

    # 2. Budget Discipline Pillar (0-25 pts)
    budget_limit_total = Decimal("0.00")
    budget_spent_total = Decimal("0.00")
    if apps.is_installed("budgets"):
        from budgets.services import summarize_user_budgets
        b_summary = summarize_user_budgets(user=user, as_of_date=month_end)
        budget_limit_total = Decimal(b_summary["total_budgeted"])
        budget_spent_total = Decimal(b_summary["total_spent"])
        if b_summary["budgets_count"] > 0 and budget_limit_total > Decimal("0.00"):
            util = float(b_summary["utilization_percent"])
            if util <= 85.0:
                budget_score = 25
            elif util <= 100.0:
                budget_score = max(12, int(round(25 - ((util - 85.0) / 15.0) * 10)))
            else:
                budget_score = max(0, int(round(12 - min(12.0, (util - 100.0) / 5.0))))
            budget_detail = f"{b_summary['utilization_percent']}% average budget utilization"
        else:
            budget_score = 10
            budget_detail = "No active budgets set (baseline 10/25)"
    else:
        budget_score = 10
        budget_detail = "Budgets unavailable"

    # 3. Emergency Runway Pillar (0-25 pts; 3+ months of expenses = 25 pts)
    trailing_start = today - timedelta(days=90)
    trailing_expense = _q2(
        Transaction.objects.filter(
            user=user,
            transaction_type=Transaction.TransactionType.EXPENSE,
            transaction_date__gte=trailing_start,
            transaction_date__lte=today,
        ).aggregate(
            t=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
        )["t"]
    )
    avg_monthly_burn = _q2(trailing_expense / Decimal("3")) if trailing_expense > Decimal("0.00") else month_expense

    if avg_monthly_burn > Decimal("0.00") and liquid_balance > Decimal("0.00"):
        runway_months = _q2(liquid_balance / avg_monthly_burn)
        runway_score = int(max(0, min(25, round((float(runway_months) / 3.0) * 25))))
        runway_detail = f"{runway_months} months of expenses covered"
    elif liquid_balance > Decimal("0.00"):
        runway_months = Decimal("12.00")
        runway_score = 20
        runway_detail = "Positive liquid balance with minimal burn"
    else:
        runway_months = Decimal("0.00")
        runway_score = 0
        runway_detail = "Build liquid cash reserves"

    # 4. Goal Momentum Pillar (0-20 pts)
    if apps.is_installed("savings"):
        from savings.services import summarize_user_savings
        s_summary = summarize_user_savings(user=user)
        if s_summary["goals_count"] > 0:
            pct = float(s_summary["progress_percent"])
            goal_score = int(max(5, min(20, round(5 + (pct / 100.0) * 15))))
            goal_detail = f"{s_summary['progress_percent']}% across {s_summary['goals_count']} goal(s)"
        else:
            goal_score = 5
            goal_detail = "Create a savings goal to boost score"
    else:
        goal_score = 5
        goal_detail = "Savings goals unavailable"

    total_score = max(0, min(100, savings_score + budget_score + runway_score + goal_score))
    if total_score >= 80:
        grade = "Excellent"
    elif total_score >= 60:
        grade = "Strong"
    elif total_score >= 40:
        grade = "Building"
    else:
        grade = "Needs Attention"

    # Safe-to-Spend Daily Allowance
    if budget_limit_total > Decimal("0.00"):
        remaining_cap = max(Decimal("0.00"), budget_limit_total - budget_spent_total)
    elif month_income > Decimal("0.00"):
        remaining_cap = max(Decimal("0.00"), month_income - month_expense)
    else:
        remaining_cap = max(Decimal("0.00"), liquid_balance)

    safe_to_spend_daily = _q2(remaining_cap / Decimal(days_remaining))

    return {
        "score": total_score,
        "grade": grade,
        "runway_months": str(runway_months),
        "safe_to_spend_daily": str(safe_to_spend_daily),
        "days_remaining_in_month": days_remaining,
        "pillars": [
            {"key": "savings_rate", "label": "Savings Rate", "score": savings_score, "max": 30, "detail": savings_detail},
            {"key": "budget_discipline", "label": "Budget Discipline", "score": budget_score, "max": 25, "detail": budget_detail},
            {"key": "emergency_runway", "label": "Cash Runway", "score": runway_score, "max": 25, "detail": runway_detail},
            {"key": "goal_momentum", "label": "Goal Momentum", "score": goal_score, "max": 20, "detail": goal_detail},
        ],
    }
