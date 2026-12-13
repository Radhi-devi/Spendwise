from decimal import Decimal
from rest_framework import serializers

from accounts.models import Account
from categories.models import Category
from .models import RecurringExecutionLog, RecurringTransaction


class RecurringExecutionLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = RecurringExecutionLog
        fields = ["id", "scheduled_date", "transaction", "status", "error_message", "created_at"]


class RecurringTransactionSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_color = serializers.CharField(source="category.color", read_only=True)
    account_name = serializers.CharField(source="account.name", read_only=True)
    executions = RecurringExecutionLogSerializer(many=True, read_only=True)
    next_run_date = serializers.DateField(required=False)

    class Meta:
        model = RecurringTransaction
        fields = [
            "id",
            "account",
            "account_name",
            "category",
            "category_name",
            "category_color",
            "transaction_type",
            "amount",
            "currency",
            "source_or_merchant",
            "payment_method",
            "notes",
            "frequency",
            "start_date",
            "next_run_date",
            "last_run_date",
            "end_date",
            "is_active",
            "executions",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "account_name",
            "category_name",
            "category_color",
            "last_run_date",
            "executions",
            "created_at",
            "updated_at",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and request.user and request.user.is_authenticated:
            self.fields["account"].queryset = Account.objects.filter(user=request.user)
            self.fields["category"].queryset = (
                Category.objects.filter(user=request.user)
                | Category.objects.filter(user__isnull=True)
            )

    def validate_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Amount must be greater than zero.")
        return value

    def validate(self, attrs):
        category = attrs.get("category", getattr(self.instance, "category", None))
        tx_type = attrs.get("transaction_type", getattr(self.instance, "transaction_type", None))
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))

        if category and tx_type and category.category_type != tx_type:
            raise serializers.ValidationError(
                {"category": f"Category '{category.name}' does not match {tx_type}."}
            )
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({"end_date": "End date must be on or after start date."})

        if not self.instance and not attrs.get("next_run_date") and start_date:
            attrs["next_run_date"] = start_date
        return attrs

    def create(self, validated_data):
        user = self.context["request"].user
        if not validated_data.get("currency"):
            validated_data["currency"] = validated_data["account"].currency
        return RecurringTransaction.objects.create(user=user, **validated_data)
