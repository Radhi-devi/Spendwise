import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { financeService } from '../services/financeService';
import { extractErrorMessage, formatCurrency, formatDate } from '../utils/formatters';
import { StatCard } from '../components/ui/StatCard';
import { LoadingState } from '../components/ui/EmptyState';
import {
  ExpenseBreakdownChart,
  IncomeVsExpenseChart,
  SpendingTrendChart,
} from '../components/charts/FinanceCharts';
import { HealthScoreCard } from '../components/charts/HealthScoreCard';
import { TransactionFormModal } from '../components/transactions/TransactionFormModal';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function DashboardPage() {
  const { user, currency } = useAuth();
  const toast = useToast();

  const now = new Date();
  const [viewMode, setViewMode] = useState('monthly');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [customRange, setCustomRange] = useState({ start_date: '', end_date: '' });

  const [dashboard, setDashboard] = useState(null);
  const [health, setHealth] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [txModalOpen, setTxModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = { view: viewMode, year, month };
      if (customRange.start_date && customRange.end_date) {
        params.start_date = customRange.start_date;
        params.end_date = customRange.end_date;
      }
      const [dashData, healthData, acctData, catData] = await Promise.all([
        financeService.getDashboard(params),
        financeService.getHealthScore(),
        authService.listAccounts({ page_size: 100 }),
        financeService.listCategories(),
      ]);
      setDashboard(dashData);
      setHealth(healthData);
      setAccounts(acctData.results || acctData);
      setCategories(catData.results || catData);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [viewMode, year, month, customRange, toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !dashboard) {
    return <LoadingState label="Calculating your financial overview..." />;
  }

  const kpis = dashboard?.kpis || {};
  const budgets = dashboard?.budget_summary || {};
  const savings = dashboard?.savings_summary || {};
  const recentTx = dashboard?.recent_transactions || [];

  const yearOptions = [now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">
            Welcome back, {user?.first_name || 'there'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live financial summary from {formatDate(dashboard?.period?.start_date)} to{' '}
            {formatDate(dashboard?.period?.end_date)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Monthly / Yearly Toggle */}
          <div className="inline-flex p-1 rounded-xl bg-cream-100 border border-cream-200">
            {['monthly', 'yearly'].map((mode) => (
              <button
                key={mode}
                onClick={() => {
                  setCustomRange({ start_date: '', end_date: '' });
                  setViewMode(mode);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                  viewMode === mode
                    ? 'bg-navy-900 text-white shadow-soft'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {viewMode === 'monthly' && (
            <select
              value={month}
              onChange={(e) => {
                setCustomRange({ start_date: '', end_date: '' });
                setMonth(Number(e.target.value));
              }}
              className="input-field w-auto py-1.5 text-xs font-semibold"
            >
              {MONTHS.map((label, idx) => (
                <option key={label} value={idx + 1}>
                  {label}
                </option>
              ))}
            </select>
          )}

          <select
            value={year}
            onChange={(e) => {
              setCustomRange({ start_date: '', end_date: '' });
              setYear(Number(e.target.value));
            }}
            className="input-field w-auto py-1.5 text-xs font-semibold"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button onClick={() => setTxModalOpen(true)} className="btn-accent">
            <Plus className="w-4 h-4" />
            Quick Add
          </button>
        </div>
      </div>

      {/* Custom Date Filter Bar */}
      <div className="card-surface px-4 py-3 flex flex-wrap items-center gap-3 text-xs">
        <span className="font-bold uppercase tracking-wider text-slate-500">Custom Range:</span>
        <input
          type="date"
          value={customRange.start_date}
          onChange={(e) => setCustomRange((prev) => ({ ...prev, start_date: e.target.value }))}
          className="input-field w-auto py-1.5 text-xs"
        />
        <span className="text-slate-400">to</span>
        <input
          type="date"
          value={customRange.end_date}
          onChange={(e) => setCustomRange((prev) => ({ ...prev, end_date: e.target.value }))}
          className="input-field w-auto py-1.5 text-xs"
        />
        {(customRange.start_date || customRange.end_date) && (
          <button
            onClick={() => setCustomRange({ start_date: '', end_date: '' })}
            className="text-coral-600 font-semibold hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      {/* SpendWise Financial Health Score & Safe-to-Spend */}
      <HealthScoreCard health={health} currency={currency} />

      {/* KPI Row */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          title="Total Balance"
          value={formatCurrency(kpis.total_balance, currency)}
          subtitle={`${accounts.length} active account(s)`}
          icon={Wallet}
          tone="navy"
        />
        <StatCard
          title="Total Income"
          value={formatCurrency(kpis.total_income, currency)}
          subtitle={viewMode === 'monthly' ? 'Selected month' : 'Selected year'}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          title="Total Expenses"
          value={formatCurrency(kpis.total_expenses, currency)}
          subtitle={viewMode === 'monthly' ? 'Selected month' : 'Selected year'}
          icon={TrendingDown}
          tone="coral"
        />
        <StatCard
          title="Net Savings"
          value={formatCurrency(kpis.monthly_savings, currency)}
          subtitle={`Savings rate: ${kpis.savings_rate || '0.00'}%`}
          icon={PiggyBank}
          tone="emerald"
        />
        <StatCard
          title="Budget Utilization"
          value={`${kpis.budget_utilization || '0.00'}%`}
          subtitle={`${budgets.budgets_count || 0} active budget(s)`}
          icon={Wallet}
          tone="amber"
        />
      </div>

      {/* Main Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900">
                Monthly Income vs. Expenses ({year})
              </h2>
              <p className="text-xs text-slate-500">
                12-month cash flow comparison computed from your ledger
              </p>
            </div>
          </div>
          <IncomeVsExpenseChart data={dashboard?.monthly_chart || []} currency={currency} />
        </div>

        <div className="lg:col-span-5 card-surface p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900">Expense Category Breakdown</h2>
              <p className="text-xs text-slate-500">Distribution across spending categories</p>
            </div>
          </div>
          <ExpenseBreakdownChart data={dashboard?.expense_breakdown || []} currency={currency} />
        </div>
      </div>

      {/* Spending Trend + Budgets + Savings */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 mb-1">Spending Trends</h2>
          <p className="text-xs text-slate-500 mb-4">Expense velocity across the selected period</p>
          <SpendingTrendChart data={dashboard?.spending_trends || []} currency={currency} />
        </div>

        <div className="lg:col-span-6 grid sm:grid-cols-2 gap-6">
          {/* Budget Utilization Panel */}
          <div className="card-surface p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-navy-900">Budget Guardrails</h2>
                <Link to="/budgets" className="text-xs font-semibold text-coral-500 hover:underline">
                  Manage
                </Link>
              </div>
              {(budgets.items || []).length === 0 ? (
                <p className="text-xs text-slate-500 py-6">
                  No budgets configured yet. Create a category budget to track utilization.
                </p>
              ) : (
                <div className="space-y-3">
                  {budgets.items.slice(0, 4).map((b) => {
                    const pct = Math.min(100, Number(b.utilization_percent || 0));
                    const barColor =
                      pct >= 100
                        ? 'bg-red-600'
                        : pct >= 90
                        ? 'bg-coral-500'
                        : pct >= 75
                        ? 'bg-amber-500'
                        : 'bg-emerald-500';
                    return (
                      <div key={b.id} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-navy-900 truncate">{b.category_name || b.name}</span>
                          <span className="font-mono text-slate-600">{b.utilization_percent}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-cream-100 overflow-hidden">
                          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-4">
              {formatCurrency(budgets.total_spent || 0, currency)} spent of{' '}
              {formatCurrency(budgets.total_budgeted || 0, currency)}
            </p>
          </div>

          {/* Savings Goals Progress Panel */}
          <div className="card-surface p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-navy-900">Savings Progress</h2>
                <Link to="/savings" className="text-xs font-semibold text-coral-500 hover:underline">
                  View all
                </Link>
              </div>
              {(savings.items || []).length === 0 ? (
                <p className="text-xs text-slate-500 py-6">
                  No savings goals yet. Set a target to start building momentum.
                </p>
              ) : (
                <div className="space-y-3">
                  {savings.items.slice(0, 4).map((g) => {
                    const pct = Math.min(100, Number(g.progress_percent || 0));
                    return (
                      <div key={g.id} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-navy-900 truncate">{g.name}</span>
                          <span className="font-mono text-emerald-700">{g.progress_percent}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-cream-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-4">
              {formatCurrency(savings.total_saved || 0, currency)} saved toward{' '}
              {formatCurrency(savings.total_target || 0, currency)}
            </p>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="card-surface p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-navy-900">Recent Transactions</h2>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-xs font-semibold text-coral-500 hover:text-coral-600"
          >
            Full Ledger
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentTx.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No transactions recorded yet. Click &ldquo;Quick Add&rdquo; to log your first entry.
          </p>
        ) : (
          <div className="divide-y divide-cream-200/70">
            {recentTx.map((tx) => {
              const isIncome = tx.transaction_type === 'INCOME';
              return (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isIncome
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-coral-50 text-coral-600'
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy-900 truncate">
                        {tx.source_or_merchant || tx.category_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {tx.category_name} · {formatDate(tx.transaction_date)}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`font-mono font-bold text-sm tabular-nums shrink-0 ${
                      isIncome ? 'text-emerald-600' : 'text-navy-900'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatCurrency(tx.amount, tx.currency || currency)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <TransactionFormModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        onSaved={loadDashboard}
        accounts={accounts}
        categories={categories}
      />
    </div>
  );
}
