import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, Plus, Trash2, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { financeService } from '../services/financeService';
import { extractErrorMessage, formatCurrency, formatDate } from '../utils/formatters';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export default function BudgetsPage() {
  const { currency } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('active');
  const [budgets, setBudgets] = useState([]);
  const [historyBudgets, setHistoryBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    name: '',
    category: '',
    period_type: 'MONTHLY',
    amount_limit: '',
    start_date: monthStart,
    end_date: monthEnd,
    thresholds_text: '75, 90, 100',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [activeRes, historyRes, catRes] = await Promise.all([
        financeService.listBudgets({ page_size: 100 }),
        financeService.getBudgetHistory(),
        financeService.listCategories({ category_type: 'EXPENSE' }),
      ]);
      setBudgets(activeRes.results || activeRes);
      setHistoryBudgets(historyRes || []);
      setCategories((catRes.results || catRes).filter((c) => c.category_type === 'EXPENSE'));
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load budgets.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      category: '',
      period_type: 'MONTHLY',
      amount_limit: '',
      start_date: monthStart,
      end_date: monthEnd,
      thresholds_text: '75, 90, 100',
    });
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({
      name: b.name,
      category: b.category || '',
      period_type: b.period_type,
      amount_limit: b.amount_limit,
      start_date: b.start_date,
      end_date: b.end_date,
      thresholds_text: (b.alert_thresholds || [75, 90, 100]).join(', '),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const thresholds = form.thresholds_text
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !Number.isNaN(n) && n > 0);

    if (thresholds.length === 0) {
      toast.error('Please enter at least one valid numeric threshold (e.g., 75, 90, 100).');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category || null,
        period_type: form.period_type,
        amount_limit: Number(form.amount_limit).toFixed(2),
        start_date: form.start_date,
        end_date: form.end_date,
        alert_thresholds: thresholds,
        currency,
      };
      if (editing) {
        await financeService.updateBudget(editing.id, payload);
        toast.success('Budget updated.');
      } else {
        await financeService.createBudget(payload);
        toast.success('Budget created.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save budget.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (b) => {
    try {
      await financeService.deleteBudget(b.id);
      toast.success('Budget deleted.');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const list = tab === 'active' ? budgets : historyBudgets;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Budget Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Set spending limits per category or period with automated 75%, 90%, and 100% alerts.
          </p>
        </div>
        <button onClick={openCreate} className="btn-accent">
          <Plus className="w-4 h-4" />
          Create Budget
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-cream-100 border border-cream-200">
        {[
          { key: 'active', label: `All Budgets (${budgets.length})` },
          { key: 'history', label: `Historical Reports (${historyBudgets.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              tab === t.key ? 'bg-navy-900 text-white shadow-soft' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Evaluating budget utilization..." />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={tab === 'active' ? 'No budgets yet' : 'No historical budgets'}
          description="Create a monthly or custom-period budget to monitor spending limits and receive threshold alerts."
          action={
            tab === 'active' && (
              <button onClick={openCreate} className="btn-accent">
                <Plus className="w-4 h-4" />
                Create Budget
              </button>
            )
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {list.map((b) => {
            const pct = Number(b.utilization_percent || 0);
            const clamped = Math.min(100, pct);
            const statusTone =
              b.status === 'EXCEEDED'
                ? 'bg-red-100 text-red-700'
                : b.status === 'CRITICAL'
                ? 'bg-coral-100 text-coral-600'
                : b.status === 'WARNING'
                ? 'bg-amber-100 text-amber-700'
                : 'bg-emerald-100 text-emerald-700';
            const barColor =
              b.status === 'EXCEEDED'
                ? 'bg-red-600'
                : b.status === 'CRITICAL'
                ? 'bg-coral-500'
                : b.status === 'WARNING'
                ? 'bg-amber-500'
                : 'bg-emerald-500';

            return (
              <div key={b.id} className="card-surface-hover p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: b.category_color || '#0B1933' }}
                        />
                        {b.category_name} · {b.period_type}
                      </span>
                      <h3 className="text-base font-bold text-navy-900 mt-0.5">{b.name}</h3>
                      <p className="text-xs text-slate-400">
                        {formatDate(b.start_date)} – {formatDate(b.end_date)}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${statusTone}`}>
                      {b.status === 'ON_TRACK' ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> On Track
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> {b.status}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-mono font-bold text-navy-900 tabular-nums">
                        {formatCurrency(b.spent_amount, b.currency || currency)} spent
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        of {formatCurrency(b.amount_limit, b.currency || currency)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-cream-100 overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${clamped}%` }} />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-cream-200/70 flex items-center justify-between text-xs">
                  <span
                    className={`font-semibold tabular-nums ${
                      Number(b.remaining_amount) < 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {Number(b.remaining_amount) < 0
                      ? `Over by ${formatCurrency(Math.abs(Number(b.remaining_amount)), b.currency || currency)}`
                      : `${formatCurrency(b.remaining_amount, b.currency || currency)} remaining`}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(b)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 hover:bg-cream-100"
                      title="Edit budget"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(b)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-coral-600 hover:bg-coral-50"
                      title="Delete budget"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Budget' : 'Create Budget'}
        subtitle="Track real-time spending and configure threshold alerts."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Budget Name
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Monthly Dining Out"
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Category (Optional)
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
              >
                <option value="">All Expenses (Overall)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Spending Limit
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={form.amount_limit}
                onChange={(e) => setForm({ ...form, amount_limit: e.target.value })}
                placeholder="500.00"
                className="input-field font-mono"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Period
              </label>
              <select
                value={form.period_type}
                onChange={(e) => setForm({ ...form, period_type: e.target.value })}
                className="input-field"
              >
                <option value="MONTHLY">Monthly</option>
                <option value="CUSTOM">Custom</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="input-field"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Alert Thresholds (% comma-separated)
            </label>
            <input
              type="text"
              value={form.thresholds_text}
              onChange={(e) => setForm({ ...form, thresholds_text: e.target.value })}
              placeholder="75, 90, 100"
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-accent">
              {submitting ? 'Saving...' : editing ? 'Save Budget' : 'Create Budget'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
