import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  PiggyBank,
  Repeat,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';

const FEATURES = [
  {
    icon: BarChart3,
    title: 'Real-Time Cash Flow',
    description:
      'Monitor income, expenses, and net monthly savings across every account with interactive Recharts visualizations.',
  },
  {
    icon: ShieldCheck,
    title: 'Smart Budget Guardrails',
    description:
      'Configure category budgets and receive instant alerts at 75%, 90%, and 100% thresholds before overspending.',
  },
  {
    icon: PiggyBank,
    title: 'Visual Savings Goals',
    description:
      'Set target amounts and deadlines, log contributions atomically, and watch your goals reach 100% completion.',
  },
  {
    icon: Repeat,
    title: 'Automated Recurring Ledger',
    description:
      'Schedule daily, weekly, monthly, or yearly bills and paychecks with pause/resume controls and duplicate protection.',
  },
  {
    icon: Sparkles,
    title: 'Rule-Based Smart Insights',
    description:
      'Transparent month-over-month anomaly detection, category spike alerts, and actionable savings suggestions.',
  },
  {
    icon: BellRing,
    title: 'Live Notifications',
    description:
      'Stay informed with WebSocket-delivered budget alerts, recurring payment reminders, and monthly summaries.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-cream-50 text-slate-900 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-cream-50/85 backdrop-blur-md border-b border-cream-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <BrandLogo />
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-semibold text-navy-900 hover:text-coral-500 transition-colors"
            >
              Sign in
            </Link>
            <Link to="/register" className="btn-accent">
              Get Started
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="relative overflow-hidden py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-coral-50 border border-coral-100 text-coral-600 text-xs font-semibold tracking-wide uppercase">
                <TrendingUp className="w-3.5 h-3.5" />
                Personal Finance Intelligence
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-navy-900 tracking-tight leading-[1.1]">
                Track Smarter.{' '}
                <span className="text-coral-500">Spend Better.</span>{' '}
                Save More.
              </h1>
              <p className="text-lg text-slate-600 max-w-2xl leading-relaxed">
                SpendWise brings your income, expenses, budgets, recurring bills, and savings goals
                into one calm, high-clarity workspace—backed by decimal-exact accounting and
                transparent financial insights.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link to="/register" className="btn-primary px-6 py-3.5 text-base">
                  Create Free Account
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link to="/login" className="btn-secondary px-6 py-3.5 text-base">
                  Sign In to Dashboard
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-sm text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Multi-account ledger
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Decimal-exact PostgreSQL storage
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  JWT security &amp; CSV export
                </span>
              </div>
            </div>

            {/* Decorative fintech preview card */}
            <div className="lg:col-span-5">
              <div className="bg-navy-900 text-white rounded-3xl p-6 sm:p-8 shadow-card-hover border border-navy-800 space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-navy-100/70 font-semibold">
                      Platform Capabilities
                    </p>
                    <p className="text-2xl font-bold mt-1">Unified Wealth Control</p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-coral-500/20 border border-coral-500/30 flex items-center justify-center text-coral-400">
                    <Sparkles className="w-5 h-5" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="rounded-2xl bg-navy-800/80 border border-navy-700/60 p-4">
                    <p className="text-xs text-navy-100/70">Accounting Precision</p>
                    <p className="text-lg font-bold mt-1 text-emerald-400">Decimal Exact</p>
                    <p className="text-xs text-navy-100/60 mt-1">Zero float rounding drift</p>
                  </div>
                  <div className="rounded-2xl bg-navy-800/80 border border-navy-700/60 p-4">
                    <p className="text-xs text-navy-100/70">Budget Thresholds</p>
                    <p className="text-lg font-bold mt-1 text-coral-400">75% · 90% · 100%</p>
                    <p className="text-xs text-navy-100/60 mt-1">Instant alert triggers</p>
                  </div>
                </div>

                <div className="rounded-2xl bg-navy-800/60 border border-navy-700/50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-medium text-navy-100/80">
                    <span>Automated Recurring Engine</span>
                    <span className="text-emerald-400">Celery + Redis</span>
                  </div>
                  <div className="h-2 rounded-full bg-navy-950 overflow-hidden">
                    <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-coral-500 to-amber-400" />
                  </div>
                  <p className="text-xs text-navy-100/60">
                    Atomic ledger updates, idempotent schedules, and WebSocket notifications.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="py-16 bg-cream-100/60 border-t border-cream-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="text-3xl font-extrabold text-navy-900 tracking-tight">
                Everything you need for disciplined personal finance
              </h2>
              <p className="mt-3 text-slate-600">
                Built with strict user data isolation, transparent calculations, and instant visual
                clarity.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="card-surface-hover p-6 space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-navy-50 text-navy-900 flex items-center justify-center border border-navy-100">
                      <Icon className="w-5 h-5 text-coral-500" />
                    </div>
                    <h3 className="text-lg font-bold text-navy-900">{feat.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{feat.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-navy-900 text-navy-100/80 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo dark size="sm" />
          <p className="text-xs text-navy-100/60">
            SpendWise — Track Smarter. Spend Better. Save More.
          </p>
        </div>
      </footer>
    </div>
  );
}
