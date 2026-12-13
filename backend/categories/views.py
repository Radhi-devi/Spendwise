from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated

from .models import Category
from .permissions import IsCategoryOwnerOrReadOnlySystem
from .serializers import CategorySerializer
from .services import seed_default_categories


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsAuthenticated, IsCategoryOwnerOrReadOnlySystem]
    filterset_fields = ["category_type", "is_system"]
    search_fields = ["name"]
    ordering_fields = ["name", "category_type", "created_at"]

    def get_queryset(self):
        # Ensure built-in categories exist even on a fresh test DB
        if not Category.objects.filter(user__isnull=True, is_system=True).exists():
            seed_default_categories()
        return Category.objects.filter(Q(user=self.request.user) | Q(user__isnull=True))

    def perform_destroy(self, instance):
        if instance.transactions.exists():
            raise ValidationError(
                {"detail": "Cannot delete a category that has existing transactions."}
            )
        instance.delete()
