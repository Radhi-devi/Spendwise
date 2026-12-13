from django.contrib import admin
from .models import Budget


@admin.register(Budget)
class BudgetAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "category", "period_type", "amount_limit", "start_date", "end_date", "is_active")
    list_filter = ("period_type", "is_active")
    search_fields = ("name", "user__email")
