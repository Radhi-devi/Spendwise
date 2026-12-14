from django.contrib import admin
from .models import Account, User, UserActivityLog, UserProfile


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


@admin.register(UserActivityLog)
class UserActivityLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "user_email", "action", "model_name", "object_repr", "object_id")
    list_filter = ("action", "model_name", "created_at")
    search_fields = ("user_email", "object_repr", "object_id", "model_name")
    readonly_fields = (
        "id",
        "user",
        "user_email",
        "action",
        "model_name",
        "object_id",
        "object_repr",
        "details",
        "created_at",
    )
    ordering = ("-created_at",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
