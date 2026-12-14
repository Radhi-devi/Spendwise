from datetime import date
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .health import calculate_financial_health
from .insights import get_smart_insights
from .nila import ask_nila
from .reports import get_analytics_report
from .services import get_dashboard_summary


def _parse_int(val):
    try:
        return int(val) if val is not None else None
    except (TypeError, ValueError):
        return None


def _parse_date(val):
    try:
        return date.fromisoformat(val) if val else None
    except (TypeError, ValueError):
        return None


class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        view_mode = request.query_params.get("view", "monthly")
        if view_mode not in ("monthly", "yearly"):
            view_mode = "monthly"
        year = _parse_int(request.query_params.get("year"))
        month = _parse_int(request.query_params.get("month"))
        if month is not None and not (1 <= month <= 12):
            month = None
        start_date = _parse_date(request.query_params.get("start_date"))
        end_date = _parse_date(request.query_params.get("end_date"))

        data = get_dashboard_summary(
            user=request.user,
            view=view_mode,
            year=year,
            month=month,
            start_date=start_date,
            end_date=end_date,
        )
        return Response(data)


class AnalyticsReportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        start_date = _parse_date(request.query_params.get("start_date"))
        end_date = _parse_date(request.query_params.get("end_date"))
        year = _parse_int(request.query_params.get("year"))
        data = get_analytics_report(
            user=request.user,
            start_date=start_date,
            end_date=end_date,
            year=year,
        )
        return Response(data)


class SmartInsightsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        ref_date = _parse_date(request.query_params.get("date"))
        data = get_smart_insights(user=request.user, reference_date=ref_date)
        return Response(data)


class FinancialHealthScoreView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        ref_date = _parse_date(request.query_params.get("date"))
        data = calculate_financial_health(user=request.user, reference_date=ref_date)
        return Response(data)


class NilaChatView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        message = str(request.data.get("message", "")).strip()
        if not message:
            return Response(
                {"detail": "Please enter a message for Nila."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(message) > 1000:
            return Response(
                {"detail": "Message must be 1000 characters or fewer."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        history = request.data.get("history", [])
        if not isinstance(history, list):
            history = []
        data = ask_nila(user=request.user, message=message, history=history)
        return Response(data)
