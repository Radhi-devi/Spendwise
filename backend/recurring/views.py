from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from config.permissions import IsOwner
from .models import RecurringTransaction
from .serializers import RecurringExecutionLogSerializer, RecurringTransactionSerializer
from .services import execute_recurring_transaction


class RecurringTransactionViewSet(viewsets.ModelViewSet):
    serializer_class = RecurringTransactionSerializer
    permission_classes = [IsAuthenticated, IsOwner]
    filterset_fields = ["transaction_type", "frequency", "is_active"]
    search_fields = ["source_or_merchant", "category__name", "notes"]
    ordering_fields = ["next_run_date", "amount", "created_at"]

    def get_queryset(self):
        return (
            RecurringTransaction.objects.filter(user=self.request.user)
            .select_related("account", "category")
            .prefetch_related("executions")
        )

    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        rule = self.get_object()
        rule.is_active = False
        rule.save(update_fields=["is_active", "updated_at"])
        return Response(self.get_serializer(rule).data)

    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        rule = self.get_object()
        rule.is_active = True
        rule.save(update_fields=["is_active", "updated_at"])
        return Response(self.get_serializer(rule).data)

    @action(detail=True, methods=["post"], url_path="run-now")
    def run_now(self, request, pk=None):
        rule = self.get_object()
        created = execute_recurring_transaction(rule.id, as_of_date=rule.next_run_date)
        rule.refresh_from_db()
        return Response(
            {
                "created_count": len(created),
                "recurring": self.get_serializer(rule).data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        rule = self.get_object()
        logs = rule.executions.all()
        return Response(RecurringExecutionLogSerializer(logs, many=True).data)
