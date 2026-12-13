from django.contrib import admin
from .models import Category


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "category_type", "user", "is_system", "color")
    list_filter = ("category_type", "is_system")
    search_fields = ("name", "user__email")
