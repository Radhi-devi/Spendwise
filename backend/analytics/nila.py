import json
import logging
import os
import urllib.error
import urllib.request
from decimal import Decimal
from django.utils import timezone

from accounts.models import Account
from recurring.models import RecurringTransaction
from savings.services import summarize_user_savings
from .health import calculate_financial_health
from .insights import get_smart_insights
from .services import get_dashboard_summary

logger = logging.getLogger(__name__)


def _build_user_context(user) -> dict:
    today = timezone.localdate()
    dash = get_dashboard_summary(user=user, view="monthly", year=today.year, month=today.month)
    health = calculate_financial_health(user=user, reference_date=today)
    insights = get_smart_insights(user=user, reference_date=today)
    savings = summarize_user_savings(user=user)
    upcoming_recurring = list(
        RecurringTransaction.objects.filter(user=user, is_active=True)
        .select_related("category")
        .order_by("next_run_date")[:5]
    )
    profile = getattr(user, "profile", None)
    currency = profile.default_currency if profile else "USD"
    accounts_count = Account.objects.filter(user=user, is_active=True).count()

    return {
        "user_name": user.first_name or user.full_name,
        "currency": currency,
        "accounts_count": accounts_count,
        "kpis": dash["kpis"],
        "top_expenses": dash["expense_breakdown"][:5],
        "budgets": dash["budget_summary"],
        "savings": savings,
        "health": health,
        "insights": insights["insights"][:4],
        "upcoming_recurring": [
            {
                "label": r.source_or_merchant or r.category.name,
                "type": r.transaction_type,
                "amount": str(r.amount),
                "frequency": r.frequency,
                "next_run_date": r.next_run_date.isoformat(),
            }
            for r in upcoming_recurring
        ],
    }


def _call_gemini_if_configured(message: str, context: dict, history: list) -> str | None:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    system_instruction = (
        "You are Nila, the friendly, warm, concise AI assistant inside SpendWise. "
        "For casual/conversational messages (like 'how are you', 'thank you', 'i love you', greetings), "
        "reply naturally, warmly, and appropriately without forcing financial numbers. "
        "For financial questions, answer using ONLY the user's real financial context JSON provided below and never invent numbers. "
        "Keep answers concise (1-4 sentences) and do not present financial responses as guaranteed financial advice.\n\n"
        f"USER_FINANCIAL_CONTEXT:\n{json.dumps(context)}"
    )

    contents = []
    for turn in (history or [])[-6:]:
        role = "user" if turn.get("role") == "user" else "model"
        text = str(turn.get("content", "")).strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})
    contents.append({"role": "user", "parts": [{"text": message}]})

    payload = json.dumps(
        {
            "system_instruction": {"parts": [{"text": system_instruction}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.4, "maxOutputTokens": 350},
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            candidates = body.get("candidates") or []
            if candidates:
                parts = candidates[0].get("content", {}).get("parts") or []
                if parts and parts[0].get("text"):
                    return parts[0]["text"].strip()
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, KeyError) as exc:
        logger.warning("Nila Gemini fallback triggered: %s", exc)
    return None


def _rule_based_reply(message: str, ctx: dict) -> str:
    q = message.lower().strip()
    cur = ctx["currency"]
    kpis = ctx["kpis"]
    health = ctx["health"]
    name = ctx["user_name"]

    if any(p in q for p in ("how are you", "how r u", "how are u", "hows it going", "how's it going", "what's up", "whats up")):
        return (
            f"I'm doing great, thanks for asking, {name}! "
            "Always energized and ready to help you track smarter and save more. How's your day going?"
        )

    if any(p in q for p in ("i love you", "love you", "love u", "you are awesome", "you're awesome", "best bot", "cute")):
        return (
            f"Aww, thank you, {name}! That's so sweet of you. "
            "I'm always cheering for you and your financial goals!"
        )

    if any(p in q for p in ("thank you", "thanks", "thx", "ty")):
        return (
            f"You're very welcome, {name}! Anytime you want to check your spending, budgets, or savings goals, I'm right here."
        )

    if any(p in q for p in ("good morning", "good afternoon", "good evening", "good night")):
        return (
            f"A very {next(g for g in ('good morning', 'good afternoon', 'good evening', 'good night') if g in q)} to you, {name}! "
            "Let me know if you'd like a quick look at your numbers or safe-to-spend allowance."
        )

    if any(p in q for p in ("bye", "goodbye", "see you", "cya")):
        return f"See you soon, {name}! Keep up the great momentum."

    if any(p in q for p in ("who made you", "who created you", "what is spendwise", "your name")):
        return (
            "I'm **Nila**, your built-in SpendWise assistant! I'm connected directly to your SpendWise ledger "
            "to give you real-time insights on your Health Score, budgets, and savings goals."
        )

    if "joke" in q:
        return (
            "Why did the budget go to therapy? Because it had too many *unresolved expenses*! "
            f"Good thing your Health Score is **{health['score']}/100**."
        )

    if any(w in q for w in ("hello", "hi", "hey", "who are you", "help")):
        return (
            f"Hi {name}! I'm **Nila**, your SpendWise financial assistant. "
            f"Your current balance is **{kpis['total_balance']} {cur}** and your Health Score is "
            f"**{health['score']}/100 ({health['grade']})**. Ask me about your safe-to-spend allowance, "
            "top expenses, budgets, savings goals, or upcoming recurring bills!"
        )

    if any(w in q for w in ("health", "score", "grade", "runway")):
        pillars = ", ".join(f"{p['label']}: {p['score']}/{p['max']}" for p in health["pillars"])
        return (
            f"Your **SpendWise Health Score is {health['score']}/100 ({health['grade']})**.\n"
            f"• Breakdown — {pillars}\n"
            f"• Cash Runway: **{health['runway_months']} months** at your 90-day spending pace."
        )

    if any(w in q for w in ("safe", "today", "daily", "allowance", "spend")):
        if "top" in q or "most" in q or "where" in q or "category" in q or "expense" in q:
            pass
        else:
            return (
                f"Your **Safe-to-Spend Today** allowance is **{health['safe_to_spend_daily']} {cur}** "
                f"across the {health['days_remaining_in_month']} day(s) left this month. "
                f"So far this month you've earned **{kpis['total_income']} {cur}** and spent **{kpis['total_expenses']} {cur}**."
            )

    if any(w in q for w in ("expense", "spending", "top", "most", "where", "category")):
        top = ctx["top_expenses"]
        if not top:
            return (
                f"You haven't recorded any expenses this month yet, {name}. "
                "Add an expense from the Expenses page and I'll break down your top categories!"
            )
        lines = "\n".join(
            f"• **{c['name']}**: {c['amount']} {cur} ({c['percentage']}%)" for c in top[:4]
        )
        return f"Here are your top spending categories this month (total **{kpis['total_expenses']} {cur}**):\n{lines}"

    if any(w in q for w in ("budget", "limit", "over")):
        b = ctx["budgets"]
        if b["budgets_count"] == 0:
            return (
                "You don't have any active budgets configured yet. "
                "Create a monthly category budget on the Budgets page to track 75%, 90%, and 100% alerts!"
            )
        items = "\n".join(
            f"• **{item['name']}**: {item['spent_amount']}/{item['amount_limit']} {cur} ({item['utilization_percent']}% — {item['status']})"
            for item in b["items"][:4]
        )
        return (
            f"Overall budget utilization is **{b['utilization_percent']}%** "
            f"({b['total_spent']} of {b['total_budgeted']} {cur}):\n{items}"
        )

    if any(w in q for w in ("saving", "goal", "save", "tip", "advice", "insight")):
        s = ctx["savings"]
        insight_text = ctx["insights"][0]["description"] if ctx["insights"] else ""
        if s["goals_count"] == 0:
            return (
                f"Your net savings this month is **{kpis['monthly_savings']} {cur}** "
                f"(savings rate **{kpis['savings_rate']}%**). {insight_text} "
                "Try creating a Savings Goal and using the What-If pace simulator!"
            )
        return (
            f"Across **{s['goals_count']} savings goal(s)**, you've saved **{s['total_saved']} {cur}** "
            f"of **{s['total_target']} {cur}** ({s['progress_percent']}% complete). "
            f"This month's savings rate is **{kpis['savings_rate']}%**. {insight_text}"
        )

    if any(w in q for w in ("recurring", "bill", "subscription", "upcoming", "due")):
        rec = ctx["upcoming_recurring"]
        if not rec:
            return "You have no active recurring schedules right now. Set them up on the Recurring page!"
        lines = "\n".join(
            f"• **{r['label']}** ({r['frequency']}): {r['amount']} {cur} — next on {r['next_run_date']}"
            for r in rec
        )
        return f"Here are your upcoming recurring schedules:\n{lines}"

    if any(w in q for w in ("balance", "income", "summary", "overview")):
        return (
            f"Here's your live snapshot: Total Balance **{kpis['total_balance']} {cur}**, "
            f"Monthly Income **{kpis['total_income']} {cur}**, Monthly Expenses **{kpis['total_expenses']} {cur}**, "
            f"and Net Savings **{kpis['monthly_savings']} {cur}**."
        )

    return (
        f"Right now your balance is **{kpis['total_balance']} {cur}**, monthly expenses are "
        f"**{kpis['total_expenses']} {cur}**, and your Financial Health Score is **{health['score']}/100**. "
        "Try asking: *\"What's my safe to spend today?\"*, *\"Top expenses this month\"*, "
        "*\"How are my budgets?\"*, or *\"Show my savings progress\"*."
    )


def ask_nila(*, user, message: str, history: list = None) -> dict:
    """Generate a response from Nila using Gemini if configured, or deterministic ledger analysis."""
    context = _build_user_context(user)
    llm_reply = _call_gemini_if_configured(message, context, history or [])
    if llm_reply:
        reply = llm_reply
        engine = "gemini"
    else:
        reply = _rule_based_reply(message, context)
        engine = "spendwise_assistant"

    return {
        "assistant": "Nila",
        "engine": engine,
        "reply": reply,
        "disclaimer": (
            "Nila provides informational insights from your SpendWise records and does not "
            "constitute guaranteed financial advice."
        ),
    }
