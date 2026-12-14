# SpendWise — Smart Personal Finance Management Platform

**Tagline:** *Track Smarter. Spend Better. Save More.*

SpendWise is a production-oriented, full-stack personal finance management platform built with a **React + Vite + Tailwind CSS** frontend and a modular monolithic **Django + Django REST Framework + PostgreSQL + Celery + Redis + Django Channels** backend, featuring an integrated AI financial assistant (**Nila**).

---

## Live Deployment

- **Frontend / Mobile PWA (Netlify)**: https://spenwisetracker.netlify.app
- **Backend API (Render)**: https://spendwise-api-hx50.onrender.com/api/v1/ ([Health Check](https://spendwise-api-hx50.onrender.com/api/health/))
- **Django Admin**: https://spendwise-api-hx50.onrender.com/admin/
- **User Activity History (Admin Audit)**: https://spendwise-api-hx50.onrender.com/admin/accounts/useractivitylog/
- **Interactive API Docs (Swagger UI)**: https://spendwise-api-hx50.onrender.com/api/docs/
- **Database (Neon)**: [Neon PostgreSQL Console](https://console.neon.tech) (`aws-ap-southeast-1`)

### Mobile App (PWA) Installation
- **Android (Chrome)**: Open https://spenwisetracker.netlify.app → tap **⋮ Menu** → **Install app** (or **Add to Home screen**).
- **iPhone (Safari)**: Open https://spenwisetracker.netlify.app → tap **Share** → **Add to Home Screen**.

> *(Note: The Render free tier sleeps after 15 minutes of inactivity, so the first request after idle may take ~30–50 seconds to wake up.)*

---

## Unique Features That Set SpendWise Apart

1. **SpendWise Financial Health Score (0–100)**
   - Live composite score (`Excellent`, `Strong`, `Building`, `Needs Attention`) calculated from 4 weighted pillars using real database records:
     - **Savings Rate (30 pts)** — net monthly savings vs. income
     - **Budget Discipline (25 pts)** — adherence across active budgets
     - **Cash Runway (25 pts)** — months of expenses covered by liquid non-credit balances
     - **Goal Momentum (20 pts)** — progress across active savings goals
2. **Safe-to-Spend Daily Allowance & Cash Runway**
   - Dynamically computes how much you can safely spend per remaining day in the month, alongside your 90-day burn-rate cash runway.
3. **Nila — Integrated AI Financial Assistant**
   - Floating chat assistant available across every authenticated page, backed by live ledger data (see *About Nila AI* below).
4. **"What-If" Savings Pace Simulator**
   - Interactive monthly contribution slider on every active savings goal that projects exact months remaining and estimated completion date.
5. **Immutable Admin Audit Trail (`UserActivityLog`)**
   - Every `CREATE`, `UPDATE`, and `DELETE` across accounts, categories, transactions, budgets, savings goals, contributions, and recurring rules is logged in a read-only Django Admin view — preserving snapshots even after records are deleted.
6. **Bank-Style Decimal & Atomic Accounting**
   - All money uses `DecimalField(max_digits=14, decimal_places=2)` (never floats), and balance changes execute inside `@transaction.atomic` with row-level `select_for_update()` locks.
7. **Duplicate-Safe Recurring Engine & Proactive Budget Alerts**
   - Celery Beat schedules daily/weekly/monthly/yearly transactions guarded by a database `UniqueConstraint` (`RecurringExecutionLog`), while budgets trigger non-duplicating alerts at `75%`, `90%`, and `100%` over **Django Channels WebSockets**.

---

## About Nila (AI Financial Assistant) & Smart Insights

- **Live Ledger Grounding**: Whenever you message **Nila** (`POST /api/v1/analytics/nila/`), the backend assembles a real-time, user-isolated snapshot of your balance, monthly income/expenses, top spending categories, budget utilization, savings goals, upcoming recurring schedules, Financial Health Score, and Safe-to-Spend Daily allowance.
- **Hybrid Intelligence**:
  - **Built-in Assistant (Default)**: Works out of the box with zero external API keys — handles both financial queries and natural conversational chat (*"How are you?"*, *"Thanks"*, greetings, quick prompts).
  - **Optional Gemini API Upgrade**: Set `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, default `gemini-2.5-flash`) in your backend environment to route responses through Google's Gemini API grounded strictly in your SpendWise context.
- **Rule-Based Smart Insights**: Transparent month-over-month category spike detection, statistical outlier detection, and savings/budget recommendations (`/api/v1/analytics/insights/`).
- **Non-Advisory Disclaimer**: Both Nila and Smart Insights provide informational analysis from your historical records and do not constitute guaranteed financial advice.

---

## Full Tech Stack & How Each Technology Is Used

### Frontend (`frontend/`)
| Technology | How It Is Used in SpendWise |
| :--- | :--- |
| **React 19** | Component-based SPA UI with `AuthContext` and `ToastContext` state management |
| **Vite** | Fast dev server, API/WebSocket proxy, and optimized production vendor chunk bundling |
| **Tailwind CSS** | Custom Deep Navy (`#0B1933`), Warm Cream (`#FDFBF7`), and Coral (`#F06449`) fintech design system |
| **React Router DOM** | Public/protected route guards (`ProtectedRoute`, `PublicOnlyRoute`) across 17 pages |
| **Axios** | Centralized API client with automatic JWT Bearer attachment and queued token refresh on `401` |
| **Recharts** | Interactive Income vs. Expense bar charts, Category breakdown donuts, Spending trend areas, and Analytics line charts |
| **Lucide React** | Consistent, minimal fintech iconography across navigation, cards, modals, and Nila |

### Backend (`backend/`)
| Technology | How It Is Used in SpendWise |
| :--- | :--- |
| **Python & Django 6.1** | Modular monolithic backend (`accounts`, `categories`, `transactions`, `budgets`, `savings`, `recurring`, `analytics`, `notifications`) |
| **Django REST Framework** | Versioned REST API (`/api/v1/`), validation, pagination, filtering, search, ordering, and scoped rate limiting |
| **SimpleJWT** | Stateless access/refresh JWT authentication with automatic token rotation and logout blacklisting |
| **Django Channels & Daphne** | ASGI server handling HTTP + authenticated WebSockets (`/ws/notifications/?token=...`) for real-time alerts |
| **Celery & Redis** | Asynchronous/scheduled tasks for due recurring transactions, upcoming reminders, and monthly digests |
| **WhiteNoise** | Serves collected static assets (`collectstatic`) directly from Daphne in production (`DEBUG=False`) |
| **drf-spectacular** | Auto-generates OpenAPI 3 schema, Swagger UI (`/api/docs/`), and ReDoc (`/api/redoc/`) |

### Database & Infrastructure
| Technology | How It Is Used in SpendWise |
| :--- | :--- |
| **PostgreSQL (`psycopg[binary]`)** | Primary relational database (ACID transactions, UUID PKs, check/unique constraints, `Decimal` math — *not* NoSQL/MongoDB) |
| **Neon** | Managed serverless PostgreSQL hosting (`aws-ap-southeast-1`) connected via `DATABASE_URL` with `sslmode=require` |
| **Render + Docker** | Containerized backend ASGI hosting using [backend/Dockerfile](backend/Dockerfile) with auto-migration on startup |
| **Netlify** | Global CDN static hosting for the Vite React frontend with SPA routing (`public/_redirects`) |
| **Pytest & `pytest-django`** | 40+ automated tests covering auth, atomic balances, budgets, savings, recurring idempotency, security, Health Score, and Nila |

---

## Quick Start (Docker Compose)

```bash
cp backend/.env.example backend/.env
docker compose up --build -d
docker compose exec backend python manage.py migrate
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000/api/v1/`
- Swagger Docs: `http://localhost:8000/api/docs/`

## Local Development Setup

### Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Configure DATABASE_URL / PostgreSQL (or DB_ENGINE=sqlite for local testing)
python manage.py migrate
daphne -b 0.0.0.0 -p 8000 config.asgi:application
```

Run tests:
```bash
pytest
```

### Frontend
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
