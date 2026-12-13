from django.contrib import admin
from .models import Transaction


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = (
        "transaction_date",
        "user",
        "transaction_type",
        "category",
        "amount",
        "currency",
        "account",
    )
    list_filter = ("transaction_type", "payment_method", "currency")
    search_fields = ("source_or_merchant", "notes", "user__email")
