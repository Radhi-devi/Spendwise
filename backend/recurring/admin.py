from django.contrib import admin
from .models import RecurringExecutionLog, RecurringTransaction


@admin.register(RecurringTransaction)
class RecurringTransactionAdmin(admin.ModelAdmin):
    list_display = ("source_or_merchant", "user", "transaction_type", "amount", "frequency", "next_run_date", "is_active")
    list_filter = ("transaction_type", "frequency", "is_active")


@admin.register(RecurringExecutionLog)
class RecurringExecutionLogAdmin(admin.ModelAdmin):
    list_display = ("recurring_transaction", "scheduled_date", "status", "created_at")
