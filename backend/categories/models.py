import uuid
from django.conf import settings
from django.db import models


class Category(models.Model):
    """Income and Expense categories (system defaults + user-defined custom categories)."""

    class CategoryType(models.TextChoices):
        INCOME = "INCOME", "Income"
        EXPENSE = "EXPENSE", "Expense"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="categories",
        null=True,
        blank=True,
    )
    name = models.CharField(max_length=80)
    category_type = models.CharField(
        max_length=10,
        choices=CategoryType.choices,
        default=CategoryType.EXPENSE,
    )
    icon = models.CharField(max_length=40, default="tag")
    color = models.CharField(max_length=7, default="#0B1933")
    is_system = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Categories"
        ordering = ["category_type", "-is_system", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "name", "category_type"],
                condition=models.Q(user__isnull=False),
                name="unique_custom_category_per_user_type",
            ),
            models.UniqueConstraint(
                fields=["name", "category_type"],
                condition=models.Q(user__isnull=True),
                name="unique_system_category_per_type",
            ),
        ]
        indexes = [
            models.Index(fields=["user", "category_type"]),
        ]

    def __str__(self):
        return f"{self.name} ({self.category_type})"
