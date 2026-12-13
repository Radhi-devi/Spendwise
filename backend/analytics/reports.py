from calendar import monthrange
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from django.apps import apps
from django.db.models import Count, DecimalField, Sum, Value
from django.db.models.functions import Coalesce, TruncMonth
from django.utils import timezone

from transactions.models import Transaction

TWO_PLACES = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return (val or Decimal("0.00")).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _pct_change(current: Decimal, previous: Decimal) -> str:
    if previous == Decimal("0.00"):
        return "100.00" if current > Decimal("0.00") else "0.00"
    return str(_q2(((current - previous) / previous) * Decimal("100")))


def _month_bounds(year: int, month: int) -> tuple[date, date]:
    last_day = monthrange(year, month)[1]
    return date(year, month, 1), date(year, month, last_day)


def get_analytics_report(*, user, start_date: date = None, end_date: date = None, year: int = None):
    today = timezone.localdate()
    target_year = year or (end_date.year if end_date else today.year)

    if not start_date or not end_date:
        start_date = date(target_year, 1, 1)
        end_date = date(target_year, 12, 31)

    qs = Transaction.objects.filter(
        user=user,
        transaction_date__gte=start_date,
        transaction_date__lte=end_date,
    )

    # Monthly income, expense & savings rate trends across range
    monthly_raw = (
        qs.annotate(month=TruncMonth("transaction_date"))
        .values("month", "transaction_type")
        .annotate(total=Sum("amount"))
        .order_by("month")
    )
    bucket_map = {}
    for row in monthly_raw:
        key = row["month"].strftime("%Y-%m")
        if key not in bucket_map:
            bucket_map[key] = {
                "period": row["month"].strftime("%b %Y"),
                "month_key": key,
                "income": Decimal("0.00"),
                "expense": Decimal("0.00"),
            }
        if row["transaction_type"] == Transaction.TransactionType.INCOME:
            bucket_map[key]["income"] = _q2(row["total"])
        else:
            bucket_map[key]["expense"] = _q2(row["total"])

    monthly_trends = []
    for key in sorted(bucket_map.keys()):
        b = bucket_map[key]
        inc = b["income"]
        exp = b["expense"]
        net = _q2(inc - exp)
        rate = _q2((net / inc) * Decimal("100")) if inc > Decimal("0.00") else Decimal("0.00")
        monthly_trends.append(
            {
                "period": b["period"],
                "month_key": key,
                "income": str(inc),
                "expense": str(exp),
                "net_savings": str(net),
                "savings_rate": str(rate),
            }
        )

    # Category-wise expenses and highest spending categories
    total_expense = _q2(
        qs.filter(transaction_type=Transaction.TransactionType.EXPENSE).aggregate(
            total=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
        )["total"]
    )
    total_income = _q2(
        qs.filter(transaction_type=Transaction.TransactionType.INCOME).aggregate(
            total=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
        )["total"]
    )

    cat_rows = (
        qs.filter(transaction_type=Transaction.TransactionType.EXPENSE)
        .values("category__id", "category__name", "category__color")
        .annotate(total=Sum("amount"), tx_count=Count("id"))
        .order_by("-total")
    )
    category_expenses = []
    for r in cat_rows:
        amt = _q2(r["total"])
        cnt = r["tx_count"]
        pct = _q2((amt / total_expense) * Decimal("100")) if total_expense > Decimal("0.00") else Decimal("0.00")
        avg_ticket = _q2(amt / Decimal(cnt)) if cnt else Decimal("0.00")
        category_expenses.append(
            {
                "category_id": str(r["category__id"]),
                "name": r["category__name"],
                "color": r["category__color"] or "#F06449",
                "amount": str(amt),
                "percentage": str(pct),
                "transaction_count": cnt,
                "average_amount": str(avg_ticket),
            }
        )

    # Monthly comparison: current month vs previous month
    cur_start, cur_end = _month_bounds(today.year, today.month)
    prev_month = today.month - 1 if today.month > 1 else 12
    prev_year = today.year if today.month > 1 else today.year - 1
    prev_start, prev_end = _month_bounds(prev_year, prev_month)

    def _period_totals(p_start, p_end):
        p_qs = Transaction.objects.filter(
            user=user, transaction_date__gte=p_start, transaction_date__lte=p_end
        )
        inc = _q2(
            p_qs.filter(transaction_type=Transaction.TransactionType.INCOME).aggregate(
                t=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
            )["t"]
        )
        exp = _q2(
            p_qs.filter(transaction_type=Transaction.TransactionType.EXPENSE).aggregate(
                t=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
            )["t"]
        )
        return inc, exp, _q2(inc - exp)

    c_inc, c_exp, c_sav = _period_totals(cur_start, cur_end)
    p_inc, p_exp, p_sav = _period_totals(prev_start, prev_end)

    monthly_comparison = {
        "current_month": cur_start.strftime("%B %Y"),
        "previous_month": prev_start.strftime("%B %Y"),
        "current_income": str(c_inc),
        "previous_income": str(p_inc),
        "income_change_percent": _pct_change(c_inc, p_inc),
        "current_expense": str(c_exp),
        "previous_expense": str(p_exp),
        "expense_change_percent": _pct_change(c_exp, p_exp),
        "current_savings": str(c_sav),
        "previous_savings": str(p_sav),
    }

    # Yearly financial report (target_year vs target_year - 1)
    y_inc, y_exp, y_sav = _period_totals(date(target_year, 1, 1), date(target_year, 12, 31))
    py_inc, py_exp, py_sav = _period_totals(date(target_year - 1, 1, 1), date(target_year - 1, 12, 31))
    yearly_savings_rate = (
        _q2((y_sav / y_inc) * Decimal("100")) if y_inc > Decimal("0.00") else Decimal("0.00")
    )

    yearly_report = {
        "year": target_year,
        "total_income": str(y_inc),
        "total_expense": str(y_exp),
        "net_savings": str(y_sav),
        "savings_rate": str(yearly_savings_rate),
        "previous_year_income": str(py_inc),
        "previous_year_expense": str(py_exp),
        "previous_year_savings": str(py_sav),
    }

    # Budget performance
    budget_performance = []
    if apps.is_installed("budgets"):
        from budgets.services import summarize_user_budgets
        budget_performance = summarize_user_budgets(user=user, as_of_date=end_date)["items"]

    range_net = _q2(total_income - total_expense)
    range_savings_rate = (
        _q2((range_net / total_income) * Decimal("100"))
        if total_income > Decimal("0.00")
        else Decimal("0.00")
    )

    return {
        "range": {"start_date": start_date.isoformat(), "end_date": end_date.isoformat()},
        "summary": {
            "total_income": str(total_income),
            "total_expense": str(total_expense),
            "net_savings": str(range_net),
            "savings_rate": str(range_savings_rate),
        },
        "monthly_trends": monthly_trends,
        "category_expenses": category_expenses,
        "highest_spending_categories": category_expenses[:5],
        "monthly_comparison": monthly_comparison,
        "yearly_report": yearly_report,
        "budget_performance": budget_performance,
    }
