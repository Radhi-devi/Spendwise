from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from django.apps import apps
from django.db.models import DecimalField, Sum, Value
from django.db.models.functions import Coalesce, TruncMonth
from django.utils import timezone

from accounts.models import Account
from transactions.models import Transaction


TWO_PLACES = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return (val or Decimal("0.00")).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def resolve_period(view: str = "monthly", year: int = None, month: int = None, start_date=None, end_date=None):
    today = timezone.localdate()
    if start_date and end_date:
        return start_date, end_date

    target_year = year or today.year
    target_month = month or today.month
    if view == "yearly":
        return date(target_year, 1, 1), date(target_year, 12, 31)

    last_day = monthrange(target_year, target_month)[1]
    return date(target_year, target_month, 1), date(target_year, target_month, last_day)


def _sum_transactions(qs, tx_type: str) -> Decimal:
    agg = qs.filter(transaction_type=tx_type).aggregate(
        total=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
    )
    return _q2(agg["total"])


def get_dashboard_summary(*, user, view: str = "monthly", year: int = None, month: int = None, start_date=None, end_date=None):
    period_start, period_end = resolve_period(view=view, year=year, month=month, start_date=start_date, end_date=end_date)

    # 1. Total balance across active accounts
    balance_agg = Account.objects.filter(user=user, is_active=True).aggregate(
        total=Coalesce(Sum("balance"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
    )
    total_balance = _q2(balance_agg["total"])

    # 2. Period income, expenses, savings
    period_qs = Transaction.objects.filter(
        user=user,
        transaction_date__gte=period_start,
        transaction_date__lte=period_end,
    )
    total_income = _sum_transactions(period_qs, Transaction.TransactionType.INCOME)
    total_expenses = _sum_transactions(period_qs, Transaction.TransactionType.EXPENSE)
    net_savings = _q2(total_income - total_expenses)
    savings_rate = (
        _q2((net_savings / total_income) * Decimal("100"))
        if total_income > Decimal("0.00")
        else Decimal("0.00")
    )

    # 3. Monthly Income vs Expense chart (12 months of target year or trailing 12 months)
    chart_year = period_end.year
    year_start = date(chart_year, 1, 1)
    year_end = date(chart_year, 12, 31)
    monthly_raw = (
        Transaction.objects.filter(
            user=user,
            transaction_date__gte=year_start,
            transaction_date__lte=year_end,
        )
        .annotate(month=TruncMonth("transaction_date"))
        .values("month", "transaction_type")
        .annotate(total=Sum("amount"))
        .order_by("month")
    )
    month_map = {}
    for m in range(1, 13):
        m_date = date(chart_year, m, 1)
        month_map[m] = {
            "month": m_date.strftime("%b"),
            "month_num": m,
            "income": Decimal("0.00"),
            "expense": Decimal("0.00"),
        }
    for row in monthly_raw:
        m_idx = row["month"].month
        if row["transaction_type"] == Transaction.TransactionType.INCOME:
            month_map[m_idx]["income"] = _q2(row["total"])
        else:
            month_map[m_idx]["expense"] = _q2(row["total"])

    monthly_chart = []
    for m in range(1, 13):
        entry = month_map[m]
        monthly_chart.append(
            {
                "month": entry["month"],
                "income": str(entry["income"]),
                "expense": str(entry["expense"]),
                "savings": str(_q2(entry["income"] - entry["expense"])),
            }
        )

    # 4. Expense Category Breakdown
    category_rows = (
        period_qs.filter(transaction_type=Transaction.TransactionType.EXPENSE)
        .values("category__id", "category__name", "category__color")
        .annotate(total=Sum("amount"))
        .order_by("-total")
    )
    expense_breakdown = [
        {
            "category_id": str(r["category__id"]),
            "name": r["category__name"],
            "color": r["category__color"] or "#F06449",
            "amount": str(_q2(r["total"])),
            "percentage": str(
                _q2((r["total"] / total_expenses) * Decimal("100"))
                if total_expenses > Decimal("0.00")
                else Decimal("0.00")
            ),
        }
        for r in category_rows
    ]

    # 5. Spending Trends (daily for monthly/custom short range, monthly for yearly)
    if (period_end - period_start).days <= 62:
        trend_rows = (
            period_qs.filter(transaction_type=Transaction.TransactionType.EXPENSE)
            .values("transaction_date")
            .annotate(total=Sum("amount"))
            .order_by("transaction_date")
        )
        spending_trends = [
            {"label": r["transaction_date"].strftime("%b %d"), "amount": str(_q2(r["total"]))}
            for r in trend_rows
        ]
    else:
        trend_rows = (
            period_qs.filter(transaction_type=Transaction.TransactionType.EXPENSE)
            .annotate(bucket=TruncMonth("transaction_date"))
            .values("bucket")
            .annotate(total=Sum("amount"))
            .order_by("bucket")
        )
        spending_trends = [
            {"label": r["bucket"].strftime("%b %Y"), "amount": str(_q2(r["total"]))}
            for r in trend_rows
        ]

    # 6. Budget Utilization (dynamic if budgets app is enabled)
    budget_summary = {
        "total_budgeted": "0.00",
        "total_spent": "0.00",
        "utilization_percent": "0.00",
        "budgets_count": 0,
        "items": [],
    }
    if apps.is_installed("budgets"):
        from budgets.services import summarize_user_budgets
        budget_summary = summarize_user_budgets(user=user, as_of_date=period_end)

    # 7. Savings Goals Progress (dynamic if savings app is enabled)
    savings_summary = {
        "total_target": "0.00",
        "total_saved": "0.00",
        "progress_percent": "0.00",
        "goals_count": 0,
        "items": [],
    }
    if apps.is_installed("savings"):
        from savings.services import summarize_user_savings
        savings_summary = summarize_user_savings(user=user)

    # 8. Recent Transactions
    from transactions.serializers import TransactionSerializer
    recent_qs = (
        Transaction.objects.filter(user=user)
        .select_related("account", "category")
        .order_by("-transaction_date", "-created_at")[:8]
    )

    return {
        "period": {
            "view": view,
            "start_date": period_start.isoformat(),
            "end_date": period_end.isoformat(),
        },
        "kpis": {
            "total_balance": str(total_balance),
            "total_income": str(total_income),
            "total_expenses": str(total_expenses),
            "monthly_savings": str(net_savings),
            "savings_rate": str(savings_rate),
            "budget_utilization": budget_summary["utilization_percent"],
        },
        "monthly_chart": monthly_chart,
        "expense_breakdown": expense_breakdown,
        "spending_trends": spending_trends,
        "budget_summary": budget_summary,
        "savings_summary": savings_summary,
        "recent_transactions": TransactionSerializer(recent_qs, many=True).data,
    }
