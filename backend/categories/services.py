from .models import Category

DEFAULT_EXPENSE_CATEGORIES = [
    ("Food", "utensils", "#F06449"),
    ("Transportation", "car", "#1E3A6E"),
    ("Shopping", "shopping-bag", "#D97706"),
    ("Education", "graduation-cap", "#2B5091"),
    ("Healthcare", "heart-pulse", "#DC2626"),
    ("Entertainment", "film", "#7C3AED"),
    ("Bills", "receipt", "#0D9468"),
    ("Rent", "home", "#0B1933"),
    ("Travel", "plane", "#0284C7"),
    ("Others", "tag", "#64748B"),
]

DEFAULT_INCOME_CATEGORIES = [
    ("Salary", "briefcase", "#0D9468"),
    ("Freelance", "laptop", "#1E3A6E"),
    ("Business", "building-2", "#0B1933"),
    ("Investments", "trending-up", "#D97706"),
    ("Gifts", "gift", "#F06449"),
    ("Refunds", "rotate-ccw", "#0284C7"),
    ("Others", "plus-circle", "#64748B"),
]


def seed_default_categories():
    """Idempotently ensure all built-in system categories exist."""
    created_count = 0
    for name, icon, color in DEFAULT_EXPENSE_CATEGORIES:
        _, created = Category.objects.get_or_create(
            user=None,
            name=name,
            category_type=Category.CategoryType.EXPENSE,
            defaults={"icon": icon, "color": color, "is_system": True},
        )
        if created:
            created_count += 1

    for name, icon, color in DEFAULT_INCOME_CATEGORIES:
        _, created = Category.objects.get_or_create(
            user=None,
            name=name,
            category_type=Category.CategoryType.INCOME,
            defaults={"icon": icon, "color": color, "is_system": True},
        )
        if created:
            created_count += 1

    return created_count
