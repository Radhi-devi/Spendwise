import { useCallback, useEffect, useState } from 'react';
import { Pause, Play, Plus, Repeat, Trash2, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { financeService } from '../services/financeService';
import { extractErrorMessage, formatCurrency, formatDate, todayISO } from '../utils/formatters';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

const FREQUENCIES = [
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'YEARLY', label: 'Yearly' },
];

export default function RecurringPage() {
  const { currency } = useAuth();
  const toast = useToast();

  const [rules, setRules] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    transaction_type: 'EXPENSE',
    account: '',
    category: '',
    amount: '',
    source_or_merchant: '',
    frequency: 'MONTHLY',
    start_date: todayISO(),
    end_date: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [recRes, acctRes, catRes] = await Promise.all([
        financeService.listRecurring({ page_size: 100 }),
        authService.listAccounts({ page_size: 100 }),
        financeService.listCategories(),
      ]);
      setRules(recRes.results || recRes);
      const accts = acctRes.results || acctRes;
      const cats = catRes.results || catRes;
      setAccounts(accts);
      setCategories(cats);
      setForm((prev) => ({
        ...prev,
        account: prev.account || accts.find((a) => a.is_default)?.id || accts[0]?.id || '',
        category:
          prev.category || cats.find((c) => c.category_type === prev.transaction_type)?.id || '',
      }));
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load recurring schedules.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const matchingCategories = categories.filter(
    (c) => c.category_type === form.transaction_type
  );

  const handleTypeSwitch = (nextType) => {
    const firstCat = categories.find((c) => c.category_type === nextType)?.id || '';
    setForm((prev) => ({ ...prev, transaction_type: nextType, category: firstCat }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await financeService.createRecurring({
        ...form,
        amount: Number(form.amount).toFixed(2),
        end_date: form.end_date || null,
      });
      toast.success('Recurring schedule created.');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save recurring schedule.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePause = async (rule) => {
    try {
      if (rule.is_active) {
        await financeService.pauseRecurring(rule.id);
        toast.info('Schedule paused.');
      } else {
        await financeService.resumeRecurring(rule.id);
        toast.success('Schedule resumed.');
      }
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleRunNow = async (rule) => {
    try {
      const res = await financeService.runRecurringNow(rule.id);
      toast.success(`Processed ${res.created_count} occurrence(s).`);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (rule) => {
    try {
      await financeService.deleteRecurring(rule.id);
      toast.success('Recurring schedule deleted.');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Recurring Transactions</h1>
          <p className="text-sm text-slate-500 mt-1">
            Automate salaries, rent, and subscriptions with duplicate-safe Celery scheduling.
          </p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-accent">
          <Plus className="w-4 h-4" />
          New Schedule
        </button>
      </div>

      {loading ? (
        <LoadingState label="Loading recurring schedules..." />
      ) : rules.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No recurring schedules"
          description="Set up daily, weekly, monthly, or yearly recurring income or bills."
          action={
            <button onClick={() => setModalOpen(true)} className="btn-accent">
              <Plus className="w-4 h-4" />
              New Schedule
            </button>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {rules.map((r) => {
            const isIncome = r.transaction_type === 'INCOME';
            return (
              <div key={r.id} className="card-surface-hover p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          isIncome
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-coral-50 text-coral-600'
                        }`}
                      >
                        {r.transaction_type}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-cream-100 text-navy-900">
                        {r.frequency}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          r.is_active
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {r.is_active ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-navy-900 mt-1.5">
                      {r.source_or_merchant || r.category_name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {r.category_name} · {r.account_name}
                    </p>
                  </div>
                  <p
                    className={`font-mono text-lg font-extrabold tabular-nums ${
                      isIncome ? 'text-emerald-600' : 'text-navy-900'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatCurrency(r.amount, r.currency || currency)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-cream-50 border border-cream-200 text-xs">
                  <div>
                    <span className="text-slate-400">Next Scheduled</span>
                    <p className="font-semibold text-navy-900 mt-0.5">
                      {formatDate(r.next_run_date)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Last Executed</span>
                    <p className="font-semibold text-navy-900 mt-0.5">
                      {r.last_run_date ? formatDate(r.last_run_date) : 'Not yet'}
                    </p>
                  </div>
                </div>

                {r.executions?.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Execution History ({r.executions.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {r.executions.slice(0, 4).map((ex) => (
                        <span
                          key={ex.id}
                          className="px-2 py-0.5 rounded-lg bg-cream-100 text-[11px] text-slate-600"
                        >
                          {formatDate(ex.scheduled_date)} · {ex.status}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-cream-200/70 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleTogglePause(r)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      {r.is_active ? (
                        <>
                          <Pause className="w-3.5 h-3.5" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" /> Resume
                        </>
                      )}
                    </button>
                    {r.is_active && (
                      <button
                        onClick={() => handleRunNow(r)}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        <Zap className="w-3.5 h-3.5" /> Run Occurrence
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => handleDelete(r)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-coral-600 hover:bg-coral-50"
                    title="Delete schedule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Recurring Schedule"
        subtitle="Creates atomic transactions automatically without duplicates."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-cream-100 border border-cream-200">
            {['EXPENSE', 'INCOME'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeSwitch(t)}
                className={`py-2 rounded-lg text-xs font-bold uppercase ${
                  form.transaction_type === t
                    ? 'bg-navy-900 text-white shadow-soft'
                    : 'text-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="input-field font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Frequency
              </label>
              <select
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                className="input-field"
              >
                {FREQUENCIES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
                required
              >
                {matchingCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Account
              </label>
              <select
                value={form.account}
                onChange={(e) => setForm({ ...form, account: e.target.value })}
                className="input-field"
                required
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              {form.transaction_type === 'INCOME' ? 'Source' : 'Merchant / Bill'}
            </label>
            <input
              type="text"
              value={form.source_or_merchant}
              onChange={(e) => setForm({ ...form, source_or_merchant: e.target.value })}
              placeholder="e.g., Apartment Rent, Paycheck"
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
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
                End Date (Optional)
              </label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-accent">
              {submitting ? 'Saving...' : 'Create Schedule'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
