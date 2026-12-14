import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Edit3, PiggyBank, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { financeService } from '../services/financeService';
import { extractErrorMessage, formatCurrency, formatDate, todayISO } from '../utils/formatters';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export default function SavingsPage() {
  const { currency } = useAuth();
  const toast = useToast();

  const [goals, setGoals] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalForm, setGoalForm] = useState({
    name: '',
    target_amount: '',
    target_date: '',
    notes: '',
  });

  const [contribGoal, setContribGoal] = useState(null);
  const [simMonthly, setSimMonthly] = useState({});
  const [contribForm, setContribForm] = useState({
    account: '',
    amount: '',
    contribution_date: todayISO(),
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [goalsRes, acctRes] = await Promise.all([
        financeService.listSavingsGoals({ page_size: 100 }),
        authService.listAccounts({ page_size: 100 }),
      ]);
      setGoals(goalsRes.results || goalsRes);
      setAccounts(acctRes.results || acctRes);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load savings goals.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingGoal(null);
    setGoalForm({ name: '', target_amount: '', target_date: '', notes: '' });
    setGoalModalOpen(true);
  };

  const openEdit = (g) => {
    setEditingGoal(g);
    setGoalForm({
      name: g.name,
      target_amount: g.target_amount,
      target_date: g.target_date || '',
      notes: g.notes || '',
    });
    setGoalModalOpen(true);
  };

  const openContribute = (g) => {
    setContribGoal(g);
    setContribForm({
      account: '',
      amount: '',
      contribution_date: todayISO(),
      notes: '',
    });
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        name: goalForm.name.trim(),
        target_amount: Number(goalForm.target_amount).toFixed(2),
        target_date: goalForm.target_date || null,
        notes: goalForm.notes.trim(),
        currency,
      };
      if (editingGoal) {
        await financeService.updateSavingsGoal(editingGoal.id, payload);
        toast.success('Savings goal updated.');
      } else {
        await financeService.createSavingsGoal(payload);
        toast.success('Savings goal created.');
      }
      setGoalModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save savings goal.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleContribute = async (e) => {
    e.preventDefault();
    if (!contribGoal) return;
    setSubmitting(true);
    try {
      await financeService.contributeToGoal(contribGoal.id, {
        account: contribForm.account || null,
        amount: Number(contribForm.amount).toFixed(2),
        contribution_date: contribForm.contribution_date,
        notes: contribForm.notes.trim(),
      });
      toast.success('Contribution added!');
      setContribGoal(null);
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not add contribution.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (g) => {
    try {
      await financeService.deleteSavingsGoal(g.id);
      toast.success('Savings goal deleted.');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Savings Goals</h1>
          <p className="text-sm text-slate-500 mt-1">
            Set targets, log contributions atomically, and track completion milestones.
          </p>
        </div>
        <button onClick={openCreate} className="btn-accent">
          <Plus className="w-4 h-4" />
          New Savings Goal
        </button>
      </div>

      {loading ? (
        <LoadingState label="Loading savings goals..." />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No savings goals yet"
          description="Create an emergency fund, travel target, or down-payment goal and log your progress."
          action={
            <button onClick={openCreate} className="btn-accent">
              <Plus className="w-4 h-4" />
              New Savings Goal
            </button>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {goals.map((g) => {
            const pct = Math.min(100, Number(g.progress_percent || 0));
            return (
              <div key={g.id} className="card-surface-hover p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-navy-900">{g.name}</h3>
                      <p className="text-xs text-slate-400">
                        {g.target_date ? `Target: ${formatDate(g.target_date)}` : 'No target date'}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        g.is_completed
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-navy-50 text-navy-800'
                      }`}
                    >
                      {g.is_completed ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Completed
                        </span>
                      ) : (
                        `${pct}%`
                      )}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-mono font-bold text-emerald-700 tabular-nums">
                        {formatCurrency(g.current_amount, g.currency || currency)}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        of {formatCurrency(g.target_amount, g.currency || currency)}
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-cream-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          g.is_completed ? 'bg-emerald-500' : 'bg-coral-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      Remaining:{' '}
                      <strong className="font-mono text-navy-900">
                        {formatCurrency(g.remaining_amount, g.currency || currency)}
                      </strong>
                    </p>
                  </div>

                  {!g.is_completed && Number(g.remaining_amount) > 0 && (() => {
                    const monthlyPace = simMonthly[g.id] ?? 200;
                    const monthsNeeded = Math.ceil(Number(g.remaining_amount) / monthlyPace);
                    const eta = new Date();
                    eta.setMonth(eta.getMonth() + monthsNeeded);
                    return (
                      <div className="p-3 rounded-xl bg-cream-50 border border-cream-200 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-navy-900">
                          <span>What-If Pace Simulator</span>
                          <span className="font-mono text-coral-600">
                            {formatCurrency(monthlyPace, g.currency || currency)}/mo
                          </span>
                        </div>
                        <input
                          type="range"
                          min="25"
                          max="2000"
                          step="25"
                          value={monthlyPace}
                          onChange={(e) =>
                            setSimMonthly((prev) => ({ ...prev, [g.id]: Number(e.target.value) }))
                          }
                          className="w-full accent-coral-500 cursor-pointer"
                        />
                        <p className="text-[11px] text-slate-500">
                          Reaches 100% in <strong className="text-navy-900">{monthsNeeded} mo</strong>{' '}
                          ({eta.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })})
                        </p>
                      </div>
                    );
                  })()}

                  {g.contributions?.length > 0 && (
                    <div className="pt-2 border-t border-cream-200/60">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        Recent Contributions
                      </p>
                      <div className="space-y-1 max-h-24 overflow-y-auto">
                        {g.contributions.slice(0, 3).map((c) => (
                          <div key={c.id} className="flex justify-between text-xs text-slate-600">
                            <span>{formatDate(c.contribution_date)}</span>
                            <span className="font-mono font-semibold text-emerald-700">
                              +{formatCurrency(c.amount, g.currency || currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-cream-200/70 flex items-center justify-between gap-2">
                  <button
                    onClick={() => openContribute(g)}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    Contribute
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(g)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 hover:bg-cream-100"
                      title="Edit goal"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(g)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-coral-600 hover:bg-coral-50"
                      title="Delete goal"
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

      {/* Create/Edit Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Goal Name
            </label>
            <input
              type="text"
              value={goalForm.name}
              onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })}
              placeholder="e.g., 6-Month Emergency Fund"
              className="input-field"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Target Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={goalForm.target_amount}
                onChange={(e) => setGoalForm({ ...goalForm, target_amount: e.target.value })}
                className="input-field font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Target Date (Optional)
              </label>
              <input
                type="date"
                value={goalForm.target_date}
                onChange={(e) => setGoalForm({ ...goalForm, target_date: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={goalForm.notes}
              onChange={(e) => setGoalForm({ ...goalForm, notes: e.target.value })}
              className="input-field resize-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setGoalModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-accent">
              {submitting ? 'Saving...' : 'Save Goal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Contribution Modal */}
      <Modal
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        title={`Contribute to ${contribGoal?.name || ''}`}
        subtitle="Optionally deduct this contribution from an existing account balance."
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={contribForm.amount}
                onChange={(e) => setContribForm({ ...contribForm, amount: e.target.value })}
                className="input-field font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Date
              </label>
              <input
                type="date"
                value={contribForm.contribution_date}
                onChange={(e) =>
                  setContribForm({ ...contribForm, contribution_date: e.target.value })
                }
                className="input-field"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Deduct from Account (Optional)
            </label>
            <select
              value={contribForm.account}
              onChange={(e) => setContribForm({ ...contribForm, account: e.target.value })}
              className="input-field"
            >
              <option value="">Track contribution only (no account deduction)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatCurrency(a.balance, a.currency)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Memo
            </label>
            <input
              type="text"
              value={contribForm.notes}
              onChange={(e) => setContribForm({ ...contribForm, notes: e.target.value })}
              placeholder="e.g., Paycheck allocation"
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setContribGoal(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Adding...' : 'Add Contribution'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
