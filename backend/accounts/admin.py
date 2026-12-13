from django.contrib import admin
from .models import Account, User, UserProfile


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "first_name", "last_name", "is_active", "is_staff", "date_joined")
    search_fields = ("email", "first_name", "last_name")
    ordering = ("-date_joined",)


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "default_currency", "monthly_income_goal", "timezone")


@admin.register(Account)
class AccountAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "account_type", "currency", "balance", "is_default", "is_active")
    list_filter = ("account_type", "currency", "is_active")
    search_fields = ("name", "user__email")
