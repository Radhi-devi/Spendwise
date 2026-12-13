from abc import ABC, abstractmethod
from calendar import monthrange
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from math import sqrt
from django.apps import apps
from django.db.models import DecimalField, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone

from transactions.models import Transaction

TWO_PLACES = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return (val or Decimal("0.00")).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


class BaseInsightProvider(ABC):
    """Extensible interface so optional AI providers can plug in alongside rule-based logic."""

    @abstractmethod
    def generate(self, *, user, reference_date: date = None) -> dict:
        raise NotImplementedError


class RuleBasedInsightProvider(BaseInsightProvider):
    """Transparent deterministic financial insights derived strictly from user ledger data."""

    def generate(self, *, user, reference_date: date = None) -> dict:
        today = reference_date or timezone.localdate()
        cur_start = date(today.year, today.month, 1)
        cur_end = date(today.year, today.month, monthrange(today.year, today.month)[1])

        prev_month = today.month - 1 if today.month > 1 else 12
        prev_year = today.year if today.month > 1 else today.year - 1
        prev_start = date(prev_year, prev_month, 1)
        prev_end = date(prev_year, prev_month, monthrange(prev_year, prev_month)[1])

        cur_qs = Transaction.objects.filter(
            user=user, transaction_date__gte=cur_start, transaction_date__lte=cur_end
        ).select_related("category")
        prev_qs = Transaction.objects.filter(
            user=user, transaction_date__gte=prev_start, transaction_date__lte=prev_end
        ).select_related("category")

        cur_income = _q2(
            cur_qs.filter(transaction_type=Transaction.TransactionType.INCOME).aggregate(
                t=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
            )["t"]
        )
        cur_expense = _q2(
            cur_qs.filter(transaction_type=Transaction.TransactionType.EXPENSE).aggregate(
                t=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
            )["t"]
        )
        prev_expense = _q2(
            prev_qs.filter(transaction_type=Transaction.TransactionType.EXPENSE).aggregate(
                t=Coalesce(Sum("amount"), Value(Decimal("0.00")), output_field=DecimalField(max_digits=14, decimal_places=2))
            )["t"]
        )

        insights = []

        # 1. Monthly Financial Activity Summary
        net_cashflow = _q2(cur_income - cur_expense)
        savings_rate = (
            _q2((net_cashflow / cur_income) * Decimal("100"))
            if cur_income > Decimal("0.00")
            else Decimal("0.00")
        )
        insights.append(
            {
                "id": "monthly-summary",
                "category": "SUMMARY",
                "severity": "positive" if net_cashflow >= Decimal("0.00") else "warning",
                "title": f"{cur_start.strftime('%B %Y')} Cash-Flow Summary",
                "description": (
                    f"Recorded {cur_income} in income and {cur_expense} in expenses "
                    f"(net {net_cashflow}, savings rate {savings_rate}%)."
                ),
                "metric": f"{savings_rate}% savings rate",
            }
        )

        # 2. Month-over-Month Expense Comparison
        if prev_expense > Decimal("0.00") or cur_expense > Decimal("0.00"):
            if prev_expense > Decimal("0.00"):
                delta_pct = _q2(((cur_expense - prev_expense) / prev_expense) * Decimal("100"))
                direction = "increased" if delta_pct > 0 else "decreased"
                insights.append(
                    {
                        "id": "mom-comparison",
                        "category": "COMPARISON",
                        "severity": "warning" if delta_pct >= Decimal("15.00") else "info",
                        "title": f"Overall Spending {direction.title()} vs. {prev_start.strftime('%B')}",
                        "description": (
                            f"Total expenses {direction} by {abs(delta_pct)}% compared to "
                            f"{prev_start.strftime('%B %Y')} ({prev_expense} -> {cur_expense})."
                        ),
                        "metric": f"{'+' if delta_pct > 0 else ''}{delta_pct}%",
                    }
                )

        # 3. Increased Spending Categories (current vs previous month)
        cur_by_cat = {
            r["category__name"]: _q2(r["total"])
            for r in cur_qs.filter(transaction_type=Transaction.TransactionType.EXPENSE)
            .values("category__name")
            .annotate(total=Sum("amount"))
        }
        prev_by_cat = {
            r["category__name"]: _q2(r["total"])
            for r in prev_qs.filter(transaction_type=Transaction.TransactionType.EXPENSE)
            .values("category__name")
            .annotate(total=Sum("amount"))
        }

        for cat_name, cur_amt in sorted(cur_by_cat.items(), key=lambda x: x[1], reverse=True):
            prev_amt = prev_by_cat.get(cat_name, Decimal("0.00"))
            if prev_amt > Decimal("0.00") and cur_amt > prev_amt * Decimal("1.20"):
                jump = _q2(((cur_amt - prev_amt) / prev_amt) * Decimal("100"))
                insights.append(
                    {
                        "id": f"spike-{cat_name.lower()}",
                        "category": "CATEGORY_SPIKE",
                        "severity": "warning",
                        "title": f"Higher {cat_name} Spending",
                        "description": (
                            f"Your {cat_name} spending rose {jump}% from {prev_amt} last month to {cur_amt} this month."
                        ),
                        "metric": f"+{jump}%",
                    }
                )

        # 4. Unusual Spending Pattern Detection (mean + 2*std or >2.5x average across recent 90 days)
        recent_expenses = list(
            Transaction.objects.filter(
                user=user,
                transaction_type=Transaction.TransactionType.EXPENSE,
                transaction_date__lte=cur_end,
            )
            .select_related("category")
            .order_by("-transaction_date")[:120]
        )
        if len(recent_expenses) >= 4:
            amounts = [float(t.amount) for t in recent_expenses]
            mean_val = sum(amounts) / len(amounts)
            variance = sum((x - mean_val) ** 2 for x in amounts) / len(amounts)
            std_val = sqrt(variance)
            threshold = max(mean_val + (2.0 * std_val), mean_val * 2.5)
            outliers = [
                t for t in recent_expenses if t.transaction_date >= cur_start and float(t.amount) > threshold
            ]
            for tx in outliers[:2]:
                insights.append(
                    {
                        "id": f"anomaly-{tx.id}",
                        "category": "ANOMALY",
                        "severity": "alert",
                        "title": f"Unusual Expense in {tx.category.name}",
                        "description": (
                            f"Transaction '{tx.source_or_merchant or tx.category.name}' of {tx.amount} on "
                            f"{tx.transaction_date.isoformat()} is significantly higher than your typical expense ({_q2(Decimal(str(mean_val)))})."
                        ),
                        "metric": str(tx.amount),
                    }
                )

        # 5. Savings Suggestions & Budget Improvement Suggestions
        if cur_by_cat:
            top_cat, top_amt = max(cur_by_cat.items(), key=lambda x: x[1])
            suggested_cut = _q2(top_amt * Decimal("0.10"))
            insights.append(
                {
                    "id": "savings-opportunity",
                    "category": "SAVINGS_SUGGESTION",
                    "severity": "positive",
                    "title": f"Potential Savings Opportunity in {top_cat}",
                    "description": (
                        f"{top_cat} is your highest expense category this month ({top_amt}). "
                        f"Trimming 10% could free up {suggested_cut} toward your savings goals."
                    ),
                    "metric": f"+{suggested_cut} potential",
                }
            )

        if apps.is_installed("budgets"):
            from budgets.services import summarize_user_budgets
            budget_summary = summarize_user_budgets(user=user, as_of_date=cur_end)
            exceeded = [b for b in budget_summary["items"] if b["status"] in ("CRITICAL", "EXCEEDED")]
            if exceeded:
                names = ", ".join(b["name"] for b in exceeded[:3])
                insights.append(
                    {
                        "id": "budget-improvement",
                        "category": "BUDGET_ADVICE",
                        "severity": "alert",
                        "title": "Budgets Requiring Attention",
                        "description": (
                            f"The following budget(s) have reached >=90% utilization: {names}. "
                            "Consider reallocating discretionary spending or adjusting limits."
                        ),
                        "metric": f"{len(exceeded)} budget(s)",
                    }
                )
            elif budget_summary["budgets_count"] == 0 and cur_by_cat:
                top_cat = max(cur_by_cat.items(), key=lambda x: x[1])[0]
                insights.append(
                    {
                        "id": "budget-suggestion-create",
                        "category": "BUDGET_ADVICE",
                        "severity": "info",
                        "title": f"Set a Budget for {top_cat}",
                        "description": (
                            f"You do not have active budgets configured yet. Creating a monthly guardrail for "
                            f"{top_cat} can help keep spending predictable."
                        ),
                        "metric": "0 budgets active",
                    }
                )

        return {
            "provider": "rule_based_v1",
            "generated_at": timezone.now().isoformat(),
            "disclaimer": (
                "Insights are generated using transparent rule-based analysis of your historical "
                "records for informational purposes only and do not constitute guaranteed financial advice."
            ),
            "insights": insights,
        }


def get_smart_insights(*, user, reference_date: date = None) -> dict:
    provider = RuleBasedInsightProvider()
    return provider.generate(user=user, reference_date=reference_date)
