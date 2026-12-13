import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { financeService } from '../../services/financeService';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage, todayISO } from '../../utils/formatters';

const PAYMENT_METHODS = [
  { value: 'CARD', label: 'Debit / Credit Card' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CASH', label: 'Cash' },
  { value: 'DIGITAL_WALLET', label: 'Digital Wallet' },
  { value: 'CHECK', label: 'Check' },
  { value: 'OTHER', label: 'Other' },
];

export function TransactionFormModal({
  open,
  onClose,
  onSaved,
  initialData = null,
  lockedType = null,
  accounts = [],
  categories = [],
}) {
  const toast = useToast();
  const isEdit = Boolean(initialData?.id);

  const defaultAccount = accounts.find((a) => a.is_default)?.id || accounts[0]?.id || '';
  const initialType = lockedType || initialData?.transaction_type || 'EXPENSE';

  const [form, setForm] = useState({
    transaction_type: initialType,
    account: defaultAccount,
    category: '',
    amount: '',
    transaction_date: todayISO(),
    source_or_merchant: '',
    payment_method: 'CARD',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const filteredCategories = categories.filter(
    (c) => c.category_type === form.transaction_type
  );

  useEffect(() => {
    if (!open) return;
    setError('');
    const nextType = lockedType || initialData?.transaction_type || 'EXPENSE';
    const matchingCats = categories.filter((c) => c.category_type === nextType);
    const defaultAcct =
      initialData?.account ||
      accounts.find((a) => a.is_default)?.id ||
      accounts[0]?.id ||
      '';

    setForm({
      transaction_type: nextType,
      account: defaultAcct,
      category: initialData?.category || matchingCats[0]?.id || '',
      amount: initialData?.amount || '',
      transaction_date: initialData?.transaction_date || todayISO(),
      source_or_merchant: initialData?.source_or_merchant || '',
      payment_method:
        initialData?.payment_method ||
        (nextType === 'INCOME' ? 'BANK_TRANSFER' : 'CARD'),
      notes: initialData?.notes || '',
    });
  }, [open, initialData, lockedType, accounts, categories]);

  const handleTypeChange = (nextType) => {
    const matchingCats = categories.filter((c) => c.category_type === nextType);
    setForm((prev) => ({
      ...prev,
      transaction_type: nextType,
      category: matchingCats[0]?.id || '',
      payment_method: nextType === 'INCOME' ? 'BANK_TRANSFER' : 'CARD',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const amt = Number(form.amount);
    if (!form.account) {
      setError('Please select an account.');
      return;
    }
    if (!form.category) {
      setError('Please select a category.');
      return;
    }
    if (!amt || amt <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }

    setSubmitting(true);
    try {
      const selectedAccount = accounts.find((a) => a.id === form.account);
      const payload = {
        ...form,
        amount: Number(form.amount).toFixed(2),
        currency: selectedAccount?.currency || 'USD',
      };
      if (isEdit) {
        await financeService.updateTransaction(initialData.id, payload);
        toast.success('Transaction updated.');
      } else {
        await financeService.createTransaction(payload);
        toast.success(
          form.transaction_type === 'INCOME' ? 'Income recorded.' : 'Expense recorded.'
        );
      }
      onSaved?.();
      onClose();
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not save transaction.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isEdit
          ? 'Edit Transaction'
          : form.transaction_type === 'INCOME'
          ? 'Add Income'
          : 'Add Expense'
      }
      subtitle="Account balances update atomically on save."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-coral-50 border border-coral-200 text-sm text-coral-600 font-medium">
            {error}
          </div>
        )}

        {!lockedType && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-cream-100 border border-cream-200">
            {['EXPENSE', 'INCOME'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                  form.transaction_type === t
                    ? t === 'INCOME'
                      ? 'bg-emerald-600 text-white shadow-soft'
                      : 'bg-navy-900 text-white shadow-soft'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}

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
              placeholder="0.00"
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
              value={form.transaction_date}
              onChange={(e) => setForm({ ...form, transaction_date: e.target.value })}
              className="input-field"
              required
            />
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
              <option value="">Select category</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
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
              <option value="">Select account</option>
              {accounts.map((acct) => (
                <option key={acct.id} value={acct.id}>
                  {acct.name} ({acct.currency})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              {form.transaction_type === 'INCOME' ? 'Income Source' : 'Merchant / Payee'}
            </label>
            <input
              type="text"
              value={form.source_or_merchant}
              onChange={(e) => setForm({ ...form, source_or_merchant: e.target.value })}
              placeholder={
                form.transaction_type === 'INCOME' ? 'e.g., Employer, Client' : 'e.g., Trader Joe’s'
              }
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Payment Method
            </label>
            <select
              value={form.payment_method}
              onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
              className="input-field"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm.value} value={pm.value}>
                  {pm.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Notes (Optional)
          </label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Add context or memo..."
            className="input-field resize-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-accent">
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Record Transaction'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
