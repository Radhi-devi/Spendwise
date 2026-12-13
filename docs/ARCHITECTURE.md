# SpendWise Architecture & Phase Documentation

**Tagline:** *Track Smarter. Spend Better. Save More.*

## Architecture Overview

SpendWise uses a **modular monolithic backend** (Django 6.1 + DRF + SimpleJWT + Channels + Celery) backed by **PostgreSQL** and **Redis**, paired with a **React 19 + Vite + Tailwind CSS** SPA frontend.

### Repository Layout

```text
spendwise/
├── backend/
│   ├── config/          # Settings, URLs, ASGI/Channels, Celery, Pagination, Exception Handler
│   ├── accounts/        # Custom User (UUID PK, email auth), UserProfile, Account, JWT Auth
│   ├── categories/      # Income & Expense Categories (seeded defaults + custom categories)
│   ├── transactions/    # Atomic Income/Expense ledger, filters, CSV export
│   ├── budgets/         # Category/overall budgets, utilization, 75/90/100% threshold alerts
│   ├── savings/         # Savings goals & atomic contributions
│   ├── recurring/       # Recurring schedules, idempotent execution logs & Celery tasks
│   ├── analytics/       # Dashboard KPIs, reports & extensible rule-based Smart Insights
│   ├── notifications/   # Persistent notifications & Channels JWT WebSocket consumer
│   └── manage.py
├── frontend/
│   └── src/
│       ├── components/  # UI primitives, Recharts wrappers, TransactionFormModal, CategoryModal
│       ├── context/     # AuthContext, ToastContext
│       ├── hooks/       # useNotifications (REST + WebSocket)
│       ├── layouts/     # Responsive AppLayout sidebar & topbar
│       ├── pages/       # Public (Landing, Login, Register, Forgot/Reset) & Authenticated pages
│       ├── services/    # Centralized Axios client with JWT refresh queueing
│       └── utils/       # Decimal-safe currency/date formatters & error extraction
├── docs/
└── docker-compose.yml
```

## Database Design Principles

- **Exact Decimal Monetary Storage**: All balances, transaction amounts, budget limits, and goal amounts use `DecimalField(max_digits=14, decimal_places=2)` — never floats.
- **UUID Primary Keys**: Prevent ID enumeration across API endpoints.
- **Atomic Transactions & Row Locking**: `transactions`, `savings`, and `recurring` services wrap balance mutations in `@transaction.atomic` with `select_for_update()`.
- **Database-Level Constraints**: Check constraints enforce positive amounts, non-negative targets, and valid date ranges; unique constraints prevent duplicate recurring executions (`unique_recurring_execution_per_date`) and duplicate account/category names per user.

## Completed Implementation Phases

- **Phase 1**: Project setup, `.env` configuration, PostgreSQL & Docker Compose setup, Custom User, UserProfile, Account, JWT Auth + refresh/blacklist/reset, Auth frontend pages & ProtectedRoutes.
- **Phase 2**: Categories (seeded system defaults + custom), unified Transaction model, atomic balance service, pagination/search/filtering/CSV export.
- **Phase 3**: Income Management, Expense Management, Transactions Ledger UI, custom CategoryModal, category-wise spending bar charts.
- **Phase 4**: Dynamic Main Dashboard with Monthly/Yearly views, custom date filters, Recharts Income vs Expense, Expense Breakdown, Spending Trends, and Recent Transactions.
- **Phase 5**: Budget Management with monthly/custom periods, utilization tracking, 75/90/100% threshold alerts, and Historical Budget Reports.
- **Phase 6**: Savings Goals with atomic contributions, optional account deduction, progress bars, and auto-completion.
- **Phase 7**: Recurring Transactions (daily/weekly/monthly/yearly), duplicate-safe `RecurringExecutionLog`, pause/resume, manual trigger, and Celery Beat schedule.
- **Phase 8**: Advanced Analytics & Reports (monthly/yearly comparisons, category rankings, savings rate trends, budget performance).
- **Phase 9**: Extensible Rule-Based Smart Insights (`BaseInsightProvider` + `RuleBasedInsightProvider`) with disclaimer, plus persistent Notifications & Django Channels WebSocket delivery.
- **Phase 10**: Full security & isolation test suite, OpenAPI schema validation, Vite production build, and documentation.
