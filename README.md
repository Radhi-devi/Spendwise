# SpendWise — Smart Personal Finance Management Platform

**Tagline:** *Track Smarter. Spend Better. Save More.*

SpendWise is a full-stack personal finance management platform built with a **React + Vite + Tailwind CSS** frontend and a modular monolithic **Django + Django REST Framework + PostgreSQL + Celery + Redis + Channels** backend.

## Live Deployment

- **Frontend (Netlify)**: https://spenwisetracker.netlify.app
- **Backend API (Render)**: https://spendwise-api-hx50.onrender.com/api/v1/ ([Health Check](https://spendwise-api-hx50.onrender.com/api/health/))
- **Django Admin**: https://spendwise-api-hx50.onrender.com/admin/
- **Interactive API Docs (Swagger UI)**: https://spendwise-api-hx50.onrender.com/api/docs/
- **Database (Neon)**: [Neon PostgreSQL Console](https://console.neon.tech) (`aws-ap-southeast-1`)

> *(Note: The Render free tier sleeps after 15 minutes of inactivity, so the first request after idle may take ~30–50 seconds to wake up.)*

## Tech Stack

- **Frontend**: React, Vite, Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React
- **Backend**: Python, Django, Django REST Framework, Django SimpleJWT, Django Channels, Daphne (ASGI), Celery, WhiteNoise, `drf-spectacular` (OpenAPI/Swagger)
- **Database**: PostgreSQL (`psycopg[binary]`) — *relational ACID transactions, exact `Decimal` precision, and database-level constraints (not NoSQL/MongoDB)*
- **Testing & Tooling**: Pytest, `pytest-django`, Django Test Framework, Git & GitHub
- **Hosting & Infrastructure**: Netlify (Frontend), Render + Docker (Backend ASGI), Neon (Managed Serverless PostgreSQL), Redis (Celery broker & Channels layer)

## Key Capabilities

- **Financial Health Score & Runway**: Live 0–100 score across 4 pillars (Savings Rate, Budget Discipline, Cash Runway, Goal Momentum), plus **Safe-to-Spend Daily** allowance.
- **JWT Authentication & Security**: Registration, login, logout (refresh token blacklisting), automatic token rotation & refresh, password reset flow, user profile & multi-account management, strict per-user data isolation, and scoped rate limiting.
- **Unified Ledger (Income & Expenses)**: Atomic balance updates (`select_for_update`), system + custom categories, search, date/type/category filters, sorting, pagination, and formula-injection-safe CSV export.
- **Interactive Dashboard**: Dynamic database-computed KPIs (Total Balance, Income, Expenses, Net Savings, Budget Utilization), Monthly vs. Yearly views, custom date ranges, Recharts visualizations, and recent activity.
- **Budgets & Threshold Alerts**: Monthly and custom-period category/overall budgets with configurable alert thresholds (`75%`, `90%`, `100%`) and historical budget reports.
- **Savings Goals & What-If Simulator**: Target amounts & dates, atomic contributions (optionally deducting from an account), interactive monthly pace simulator, progress percentage, and automatic completion status.
- **Recurring Transactions**: Daily, weekly, monthly, and yearly rules processed by Celery Beat with pause/resume controls and database-level unique execution constraints to prevent duplicates.
- **Analytics & Smart Insights**: Monthly/yearly comparisons, category rankings, savings rate trends, and an extensible rule-based insights engine (with clear non-advisory disclaimer).
- **Real-Time Notifications**: Persistent notifications for budget alerts, savings milestones, recurring reminders, and monthly digests pushed over Django Channels WebSockets (`/ws/notifications/`).
- **Admin Audit Trail (`UserActivityLog`)**: Immutable read-only history in Django Admin tracking `CREATE`, `UPDATE`, and `DELETE` events across user financial records.
- **API Documentation**: Interactive OpenAPI / Swagger UI at `/api/docs/` and ReDoc at `/api/redoc/`.

## Quick Start (Docker Compose — PostgreSQL + Redis + Backend + Celery + Frontend)

```bash
cp backend/.env.example backend/.env
docker compose up --build -d
docker compose exec backend python manage.py migrate
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000/api/v1/`
- Swagger Docs: `http://localhost:8000/api/docs/`

## Local Development Setup

### Backend (Python 3.12+ / Django)

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # Configure PostgreSQL credentials (or DB_ENGINE=sqlite for isolated dev)
python manage.py migrate
daphne -b 0.0.0.0 -p 8000 config.asgi:application
```

Run Celery worker and beat (with Redis running):

```bash
celery -A config worker -l info
celery -A config beat -l info
```

Run backend tests:

```bash
pytest
```

### Frontend (React + Vite + Tailwind CSS)

```bash
cd frontend
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Documentation

- [Architecture & Phase Log](docs/ARCHITECTURE.md)
