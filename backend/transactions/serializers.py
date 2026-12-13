from decimal import Decimal
from rest_framework import serializers

from accounts.models import Account
from categories.models import Category
from .models import Transaction
from .services import create_transaction, update_transaction


class TransactionSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_color = serializers.CharField(source="category.color", read_only=True)
    category_icon = serializers.CharField(source="category.icon", read_only=True)
    account_name = serializers.CharField(source="account.name", read_only=True)

    class Meta:
        model = Transaction
        fields = [
            "id",
            "account",
            "account_name",
            "category",
            "category_name",
            "category_color",
            "category_icon",
            "transaction_type",
            "amount",
            "currency",
            "transaction_date",
            "source_or_merchant",
            "payment_method",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "account_name",
            "category_name",
            "category_color",
            "category_icon",
            "created_at",
            "updated_at",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and request.user and request.user.is_authenticated:
            self.fields["account"].queryset = Account.objects.filter(user=request.user)
            self.fields["category"].queryset = Category.objects.filter(
                user=request.user
            ) | Category.objects.filter(user__isnull=True)

    def validate_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Amount must be greater than zero.")
        return value

    def validate(self, attrs):
        category = attrs.get("category", getattr(self.instance, "category", None))
        tx_type = attrs.get("transaction_type", getattr(self.instance, "transaction_type", None))
        if category and tx_type and category.category_type != tx_type:
            raise serializers.ValidationError(
                {
                    "category": (
                        f"Category '{category.name}' is for {category.category_type.lower()}, "
                        f"not {tx_type.lower()}."
                    )
                }
            )
        return attrs

    def create(self, validated_data):
        return create_transaction(
            user=self.context["request"].user,
            validated_data=validated_data,
        )

    def update(self, instance, validated_data):
        return update_transaction(instance=instance, validated_data=validated_data)
