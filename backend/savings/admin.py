from django.contrib import admin
from .models import SavingsContribution, SavingsGoal


@admin.register(SavingsGoal)
class SavingsGoalAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "current_amount", "target_amount", "status", "target_date")
    list_filter = ("status",)
    search_fields = ("name", "user__email")


@admin.register(SavingsContribution)
class SavingsContributionAdmin(admin.ModelAdmin):
    list_display = ("goal", "amount", "contribution_date", "account")
