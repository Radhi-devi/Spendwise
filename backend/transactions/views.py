import csv
from django.http import HttpResponse
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated

from .filters import TransactionFilter
from .models import Transaction
from .permissions import IsOwner
from .serializers import TransactionSerializer
from .services import delete_transaction


def _csv_safe(value: str) -> str:
    """Prevent CSV formula injection in spreadsheet clients."""
    text = str(value or "")
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


class TransactionViewSet(viewsets.ModelViewSet):
    serializer_class = TransactionSerializer
    permission_classes = [IsAuthenticated, IsOwner]
    filterset_class = TransactionFilter
    search_fields = ["source_or_merchant", "notes", "category__name", "account__name"]
    ordering_fields = ["transaction_date", "amount", "created_at"]
    ordering = ["-transaction_date", "-created_at"]

    def get_queryset(self):
        return (
            Transaction.objects.filter(user=self.request.user)
            .select_related("account", "category")
        )

    def perform_destroy(self, instance):
        delete_transaction(instance=instance)

    @action(detail=False, methods=["get"], url_path="export-csv")
    def export_csv(self, request):
        queryset = self.filter_queryset(self.get_queryset())
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="spendwise_transactions.csv"'

        writer = csv.writer(response)
        writer.writerow(
            [
                "Date",
                "Type",
                "Category",
                "Account",
                "Source / Merchant",
                "Payment Method",
                "Amount",
                "Currency",
                "Notes",
            ]
        )
        for tx in queryset.iterator(chunk_size=500):
            writer.writerow(
                [
                    tx.transaction_date.isoformat(),
                    tx.transaction_type,
                    _csv_safe(tx.category.name),
                    _csv_safe(tx.account.name),
                    _csv_safe(tx.source_or_merchant),
                    tx.get_payment_method_display(),
                    str(tx.amount),
                    tx.currency,
                    _csv_safe(tx.notes),
                ]
            )
        return response
