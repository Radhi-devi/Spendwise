from decimal import Decimal
from rest_framework import serializers

from accounts.models import Account
from .models import SavingsContribution, SavingsGoal
from .services import add_savings_contribution


class SavingsContributionSerializer(serializers.ModelSerializer):
    account_name = serializers.CharField(source="account.name", read_only=True, default=None)

    class Meta:
        model = SavingsContribution
        fields = [
            "id",
            "goal",
            "account",
            "account_name",
            "amount",
            "contribution_date",
            "notes",
            "created_at",
        ]
        read_only_fields = ["id", "goal", "account_name", "created_at"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and request.user and request.user.is_authenticated:
            self.fields["account"].queryset = Account.objects.filter(user=request.user)

    def validate_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Contribution amount must be positive.")
        return value

    def create(self, validated_data):
        return add_savings_contribution(
            user=self.context["request"].user,
            goal_id=self.context["goal"].id,
            validated_data=validated_data,
        )


class SavingsGoalSerializer(serializers.ModelSerializer):
    remaining_amount = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    progress_percent = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)
    is_completed = serializers.SerializerMethodField()
    contributions = SavingsContributionSerializer(many=True, read_only=True)

    class Meta:
        model = SavingsGoal
        fields = [
            "id",
            "name",
            "target_amount",
            "current_amount",
            "remaining_amount",
            "progress_percent",
            "is_completed",
            "currency",
            "target_date",
            "status",
            "notes",
            "contributions",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "current_amount", "created_at", "updated_at"]

    def get_is_completed(self, obj):
        return obj.status == SavingsGoal.Status.COMPLETED or obj.current_amount >= obj.target_amount

    def validate_target_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Target amount must be greater than zero.")
        return value

    def create(self, validated_data):
        user = self.context["request"].user
        if not validated_data.get("currency"):
            profile = getattr(user, "profile", None)
            validated_data["currency"] = profile.default_currency if profile else "USD"
        return SavingsGoal.objects.create(user=user, **validated_data)
