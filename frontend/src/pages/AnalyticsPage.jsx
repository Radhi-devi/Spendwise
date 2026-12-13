import { useCallback, useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PiggyBank, TrendingDown, TrendingUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { financeService } from '../services/financeService';
import { extractErrorMessage, formatCompactCurrency, formatCurrency } from '../utils/formatters';
import { LoadingState } from '../components/ui/EmptyState';
import { StatCard } from '../components/ui/StatCard';
import { ExpenseBreakdownChart } from '../components/charts/FinanceCharts';

export default function AnalyticsPage() {
  const { currency } = useAuth();
  const toast = useToast();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [startDate, setStartDate] = useState(`${now.getFullYear()}-01-01`);
  const [endDate, setEndDate] = useState(`${now.getFullYear()}-12-31`);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await financeService.getAnalyticsReport({
        year,
        start_date: startDate,
        end_date: endDate,
      });
      setReport(data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load analytics report.'));
    } finally {
      setLoading(false);
    }
  }, [year, startDate, endDate, toast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (loading && !report) {
    return <LoadingState label="Compiling financial analytics and reports..." />;
  }

  const summary = report?.summary || {};
  const comparison = report?.monthly_comparison || {};
  const yearly = report?.yearly_report || {};
  const trends = (report?.monthly_trends || []).map((t) => ({
    period: t.period,
    income: Number(t.income || 0),
    expense: Number(t.expense || 0),
    savings_rate: Number(t.savings_rate || 0),
  }));

  const handleYearChange = (newYear) => {
    setYear(newYear);
    setStartDate(`${newYear}-01-01`);
    setEndDate(`${newYear}-12-31`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Analytics &amp; Financial Reports</h1>
          <p className="text-sm text-slate-500 mt-1">
            Income &amp; expense trends, savings rate, budget performance, and yearly comparisons.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={year}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            className="input-field w-auto py-2 font-semibold"
          >
            {[now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear()].map((y) => (
              <option key={y} value={y}>
                {y} Report
              </option>
            ))}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field w-auto py-2"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-field w-auto py-2"
          />
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Range Income"
          value={formatCurrency(summary.total_income, currency)}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          title="Range Expenses"
          value={formatCurrency(summary.total_expense, currency)}
          icon={TrendingDown}
          tone="coral"
        />
        <StatCard
          title="Net Savings"
          value={formatCurrency(summary.net_savings, currency)}
          icon={PiggyBank}
          tone="navy"
        />
        <StatCard
          title="Savings Rate"
          value={`${summary.savings_rate || '0.00'}%`}
          subtitle="Target benchmark: 20%+"
          icon={BarChart3}
          tone="amber"
        />
      </div>

      {/* Monthly Income & Expense Trends + Savings Rate */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 mb-1">
            Monthly Income &amp; Expense Trends
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Trajectory across {report?.range?.start_date} – {report?.range?.end_date}
          </p>
          {trends.length === 0 ? (
            <p className="text-sm text-slate-400 py-16 text-center">
              No transactions in this date range.
            </p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DA" vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => formatCompactCurrency(v, currency)}
                  />
                  <Tooltip
                    formatter={(val) => formatCurrency(val, currency)}
                    contentStyle={{ borderRadius: '12px', borderColor: '#EFE8DA' }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="income" name="Income" stroke="#0D9468" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="expense" name="Expenses" stroke="#F06449" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 mb-1">Category-Wise Expenses</h2>
          <p className="text-xs text-slate-500 mb-4">Highest spending categories in selected range</p>
          <ExpenseBreakdownChart data={report?.category_expenses || []} currency={currency} />
        </div>
      </div>

      {/* Month-over-Month Comparison + Yearly Financial Report */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-navy-900">Monthly Comparison</h2>
            <p className="text-xs text-slate-500">
              {comparison.current_month} vs. {comparison.previous_month}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-cream-50 border border-cream-200">
              <p className="text-xs text-slate-500 font-semibold">Income Change</p>
              <p className="text-xl font-extrabold font-mono text-navy-900 mt-1">
                {Number(comparison.income_change_percent) >= 0 ? '+' : ''}
                {comparison.income_change_percent}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {formatCurrency(comparison.previous_income, currency)} →{' '}
                {formatCurrency(comparison.current_income, currency)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-cream-50 border border-cream-200">
              <p className="text-xs text-slate-500 font-semibold">Expense Change</p>
              <p className="text-xl font-extrabold font-mono text-navy-900 mt-1">
                {Number(comparison.expense_change_percent) >= 0 ? '+' : ''}
                {comparison.expense_change_percent}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {formatCurrency(comparison.previous_expense, currency)} →{' '}
                {formatCurrency(comparison.current_expense, currency)}
              </p>
            </div>
          </div>
        </div>

        <div className="card-surface p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-navy-900">
              Yearly Financial Report ({yearly.year})
            </h2>
            <p className="text-xs text-slate-500">
              Annual performance vs. {yearly.year - 1}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-emerald-100/50 border border-emerald-200">
              <p className="text-slate-500 font-semibold">Annual Income</p>
              <p className="text-base font-bold font-mono text-emerald-700 mt-1">
                {formatCurrency(yearly.total_income, currency)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-coral-50 border border-coral-100">
              <p className="text-slate-500 font-semibold">Annual Expense</p>
              <p className="text-base font-bold font-mono text-coral-600 mt-1">
                {formatCurrency(yearly.total_expense, currency)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-navy-50 border border-navy-100">
              <p className="text-slate-500 font-semibold">Annual Savings</p>
              <p className="text-base font-bold font-mono text-navy-900 mt-1">
                {formatCurrency(yearly.net_savings, currency)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Budget Performance & Top Categories Table */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-navy-900">Highest Spending Categories</h2>
          {(report?.highest_spending_categories || []).length === 0 ? (
            <p className="text-sm text-slate-400">No expense categories recorded.</p>
          ) : (
            <div className="space-y-3">
              {report.highest_spending_categories.map((cat) => (
                <div key={cat.category_id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <div>
                      <p className="font-semibold text-navy-900">{cat.name}</p>
                      <p className="text-xs text-slate-400">
                        {cat.transaction_count} tx · avg {formatCurrency(cat.average_amount, currency)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <p className="font-bold text-navy-900">{formatCurrency(cat.amount, currency)}</p>
                    <p className="text-xs text-slate-400">{cat.percentage}%</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-navy-900">Budget Performance</h2>
          {(report?.budget_performance || []).length === 0 ? (
            <p className="text-sm text-slate-400">No active budgets for this period.</p>
          ) : (
            <div className="space-y-3">
              {report.budget_performance.map((b) => (
                <div key={b.id} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-navy-900">
                      {b.name} ({b.category_name})
                    </span>
                    <span className="font-mono text-slate-600">
                      {formatCurrency(b.spent_amount, currency)} /{' '}
                      {formatCurrency(b.amount_limit, currency)} ({b.utilization_percent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-cream-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-navy-900"
                      style={{ width: `${Math.min(100, Number(b.utilization_percent || 0))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
