from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from config.permissions import IsOwner
from .models import Budget
from .serializers import BudgetSerializer


class BudgetViewSet(viewsets.ModelViewSet):
    serializer_class = BudgetSerializer
    permission_classes = [IsAuthenticated, IsOwner]
    filterset_fields = ["period_type", "category", "is_active"]
    search_fields = ["name", "category__name"]
    ordering_fields = ["start_date", "end_date", "amount_limit", "created_at"]

    def get_queryset(self):
        return Budget.objects.filter(user=self.request.user).select_related("category")

    @action(detail=False, methods=["get"], url_path="history")
    def history(self, request):
        today = timezone.localdate()
        qs = self.get_queryset().filter(end_date__lt=today).order_by("-end_date")
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)
