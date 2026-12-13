from rest_framework import serializers
from .models import Category


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "category_type",
            "icon",
            "color",
            "is_system",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "is_system", "created_at", "updated_at"]

    def validate_color(self, value):
        cleaned = value.strip()
        if not cleaned.startswith("#") or len(cleaned) != 7:
            raise serializers.ValidationError("Color must be a 7-character hex code (e.g., #F06449).")
        return cleaned

    def validate(self, attrs):
        user = self.context["request"].user
        name = attrs.get("name", getattr(self.instance, "name", "")).strip()
        cat_type = attrs.get(
            "category_type",
            getattr(self.instance, "category_type", Category.CategoryType.EXPENSE),
        )
        attrs["name"] = name

        # Prevent duplicating system categories or user's own categories of same type
        system_dup = Category.objects.filter(
            user__isnull=True, name__iexact=name, category_type=cat_type
        ).exists()
        if system_dup:
            raise serializers.ValidationError(
                {"name": f"'{name}' already exists as a built-in {cat_type.lower()} category."}
            )

        user_qs = Category.objects.filter(user=user, name__iexact=name, category_type=cat_type)
        if self.instance:
            user_qs = user_qs.exclude(pk=self.instance.pk)
        if user_qs.exists():
            raise serializers.ValidationError(
                {"name": f"You already created a {cat_type.lower()} category named '{name}'."}
            )
        return attrs

    def create(self, validated_data):
        return Category.objects.create(
            user=self.context["request"].user,
            is_system=False,
            **validated_data,
        )
