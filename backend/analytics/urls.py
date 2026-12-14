from django.urls import path
from .views import (
    AnalyticsReportView,
    DashboardSummaryView,
    FinancialHealthScoreView,
    NilaChatView,
    SmartInsightsView,
)

urlpatterns = [
    path("analytics/dashboard/", DashboardSummaryView.as_view(), name="analytics-dashboard"),
    path("analytics/reports/", AnalyticsReportView.as_view(), name="analytics-reports"),
    path("analytics/insights/", SmartInsightsView.as_view(), name="analytics-insights"),
    path("analytics/health-score/", FinancialHealthScoreView.as_view(), name="analytics-health-score"),
    path("analytics/nila/", NilaChatView.as_view(), name="analytics-nila"),
]
