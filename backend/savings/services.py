from decimal import Decimal, ROUND_HALF_UP
from django.apps import apps
from django.db import transaction
from rest_framework.exceptions import ValidationError

from accounts.models import Account
from .models import SavingsContribution, SavingsGoal

TWO_PLACES = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return (val or Decimal("0.00")).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


@transaction.atomic
def add_savings_contribution(*, user, goal_id, validated_data: dict) -> SavingsContribution:
    """Atomically record a savings contribution and update goal progress."""
    goal = SavingsGoal.objects.select_for_update().get(pk=goal_id, user=user)
    amount = validated_data["amount"]
    account_obj = validated_data.get("account")

    if account_obj:
        account = Account.objects.select_for_update().get(pk=account_obj.pk)
        if account.user_id != user.id:
            raise ValidationError({"account": "Selected account does not belong to you."})
        account.balance = account.balance - amount
        account.save(update_fields=["balance", "updated_at"])
    else:
        account = None

    was_completed = goal.status == SavingsGoal.Status.COMPLETED
    contribution = SavingsContribution.objects.create(
        goal=goal,
        account=account,
        amount=amount,
        contribution_date=validated_data["contribution_date"],
        notes=validated_data.get("notes", ""),
    )

    goal.current_amount = _q2(goal.current_amount + amount)
    if goal.current_amount >= goal.target_amount:
        goal.status = SavingsGoal.Status.COMPLETED
    goal.save(update_fields=["current_amount", "status", "updated_at"])

    if apps.is_installed("notifications"):
        from notifications.services import create_savings_goal_notification
        just_completed = (not was_completed) and (goal.status == SavingsGoal.Status.COMPLETED)
        create_savings_goal_notification(
            user=user,
            goal=goal,
            contribution_amount=amount,
            completed=just_completed,
        )

    return contribution


def summarize_user_savings(*, user) -> dict:
    """Summarize all user savings goals for dashboard and analytics."""
    goals = list(SavingsGoal.objects.filter(user=user))
    total_target = sum((g.target_amount for g in goals), Decimal("0.00"))
    total_saved = sum((g.current_amount for g in goals), Decimal("0.00"))
    progress = (
        _q2(min(Decimal("100.00"), (total_saved / total_target) * Decimal("100")))
        if total_target > Decimal("0.00")
        else Decimal("0.00")
    )
    return {
        "total_target": str(_q2(total_target)),
        "total_saved": str(_q2(total_saved)),
        "progress_percent": str(progress),
        "goals_count": len(goals),
        "items": [
            {
                "id": str(g.id),
                "name": g.name,
                "target_amount": str(_q2(g.target_amount)),
                "current_amount": str(_q2(g.current_amount)),
                "remaining_amount": str(g.remaining_amount),
                "progress_percent": str(g.progress_percent),
                "status": g.status,
                "target_date": g.target_date.isoformat() if g.target_date else None,
            }
            for g in goals
        ],
    }
