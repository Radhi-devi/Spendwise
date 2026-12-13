from calendar import monthrange
from datetime import date
from decimal import Decimal
from rest_framework import serializers

from categories.models import Category
from .models import Budget
from .services import calculate_budget_metrics


class BudgetSerializer(serializers.ModelSerializer):
    end_date = serializers.DateField(required=False)
    category_name = serializers.SerializerMethodField()
    category_color = serializers.SerializerMethodField()
    spent_amount = serializers.SerializerMethodField()
    remaining_amount = serializers.SerializerMethodField()
    utilization_percent = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()

    class Meta:
        model = Budget
        fields = [
            "id",
            "name",
            "category",
            "category_name",
            "category_color",
            "period_type",
            "amount_limit",
            "currency",
            "start_date",
            "end_date",
            "alert_thresholds",
            "triggered_thresholds",
            "is_active",
            "spent_amount",
            "remaining_amount",
            "utilization_percent",
            "status",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "triggered_thresholds", "created_at", "updated_at"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and request.user and request.user.is_authenticated:
            self.fields["category"].queryset = (
                Category.objects.filter(user=request.user, category_type=Category.CategoryType.EXPENSE)
                | Category.objects.filter(user__isnull=True, category_type=Category.CategoryType.EXPENSE)
            )

    def _get_metrics(self, obj):
        cache = getattr(obj, "_cached_metrics", None)
        if cache is None:
            cache = calculate_budget_metrics(obj)
            obj._cached_metrics = cache
        return cache

    def get_category_name(self, obj):
        return obj.category.name if obj.category else "All Expenses"

    def get_category_color(self, obj):
        return obj.category.color if obj.category else "#0B1933"

    def get_spent_amount(self, obj):
        return str(self._get_metrics(obj)["spent_amount"])

    def get_remaining_amount(self, obj):
        return str(self._get_metrics(obj)["remaining_amount"])

    def get_utilization_percent(self, obj):
        return str(self._get_metrics(obj)["utilization_percent"])

    def get_status(self, obj):
        return self._get_metrics(obj)["status"]

    def validate_amount_limit(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Budget limit must be greater than zero.")
        return value

    def validate_alert_thresholds(self, value):
        if not isinstance(value, list) or not value:
            raise serializers.ValidationError("Provide at least one threshold percentage.")
        cleaned = []
        for item in value:
            try:
                num = int(item)
            except (TypeError, ValueError) as exc:
                raise serializers.ValidationError("Thresholds must be integers.") from exc
            if num < 1 or num > 200:
                raise serializers.ValidationError("Thresholds must be between 1 and 200.")
            cleaned.append(num)
        return sorted(set(cleaned))

    def validate(self, attrs):
        period_type = attrs.get("period_type", getattr(self.instance, "period_type", Budget.PeriodType.MONTHLY))
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))
        category = attrs.get("category", getattr(self.instance, "category", None))

        if category and category.category_type != Category.CategoryType.EXPENSE:
            raise serializers.ValidationError({"category": "Budgets can only target expense categories."})

        if period_type == Budget.PeriodType.MONTHLY and start_date and not end_date:
            last_day = monthrange(start_date.year, start_date.month)[1]
            attrs["end_date"] = date(start_date.year, start_date.month, last_day)
            end_date = attrs["end_date"]
        elif not end_date:
            raise serializers.ValidationError({"end_date": "End date is required for custom budgets."})

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({"end_date": "End date cannot be earlier than start date."})

        return attrs

    def create(self, validated_data):
        user = self.context["request"].user
        if not validated_data.get("currency"):
            profile = getattr(user, "profile", None)
            validated_data["currency"] = profile.default_currency if profile else "USD"
        return Budget.objects.create(user=user, **validated_data)
