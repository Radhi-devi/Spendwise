import { useEffect, useState } from 'react';
import { Bell, Building2, Plus, Trash2, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { extractErrorMessage, formatCurrency } from '../utils/formatters';

const ACCOUNT_TYPES = [
  { value: 'CHECKING', label: 'Checking' },
  { value: 'SAVINGS', label: 'Savings' },
  { value: 'CREDIT_CARD', label: 'Credit Card' },
  { value: 'CASH', label: 'Cash' },
  { value: 'INVESTMENT', label: 'Investment' },
];

export default function SettingsPage() {
  const { user, updateUser, currency } = useAuth();
  const toast = useToast();

  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [newAccount, setNewAccount] = useState({
    name: '',
    account_type: 'CHECKING',
    currency: currency || 'USD',
    balance: '0.00',
    institution: '',
    is_default: false,
  });
  const [addingAccount, setAddingAccount] = useState(false);

  const [notifPrefs, setNotifPrefs] = useState({
    email_notifications_enabled: user?.profile?.email_notifications_enabled ?? true,
    budget_alerts_enabled: user?.profile?.budget_alerts_enabled ?? true,
  });

  const loadAccounts = async () => {
    setLoadingAccounts(true);
    try {
      const data = await authService.listAccounts();
      setAccounts(data.results || data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load accounts.'));
    } finally {
      setLoadingAccounts(false);
    }
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    if (!newAccount.name.trim()) {
      toast.error('Account name is required.');
      return;
    }
    setAddingAccount(true);
    try {
      await authService.createAccount({
        ...newAccount,
        name: newAccount.name.trim(),
        institution: newAccount.institution.trim(),
      });
      toast.success('Financial account added.');
      setNewAccount({
        name: '',
        account_type: 'CHECKING',
        currency: currency || 'USD',
        balance: '0.00',
        institution: '',
        is_default: false,
      });
      await loadAccounts();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not create account.'));
    } finally {
      setAddingAccount(false);
    }
  };

  const handleSetDefault = async (acct) => {
    try {
      await authService.updateAccount(acct.id, { is_default: true });
      toast.success(`${acct.name} set as default account.`);
      await loadAccounts();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDeleteAccount = async (acct) => {
    try {
      await authService.deleteAccount(acct.id);
      toast.success('Account removed.');
      await loadAccounts();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Cannot delete an account with linked transactions.'));
    }
  };

  const handleSavePreferences = async () => {
    try {
      await updateUser({ profile: notifPrefs });
      toast.success('Notification preferences updated.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">Settings &amp; Financial Accounts</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your connected accounts, currencies, and alert preferences.
        </p>
      </div>

      {/* Notification Preferences */}
      <div className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-2 border-b border-cream-200">
          <Bell className="w-5 h-5 text-coral-500" />
          <h2 className="text-base font-bold text-navy-900">Alert &amp; Notification Preferences</h2>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-cream-50 border border-cream-200 cursor-pointer">
            <input
              type="checkbox"
              checked={notifPrefs.budget_alerts_enabled}
              onChange={(e) =>
                setNotifPrefs({ ...notifPrefs, budget_alerts_enabled: e.target.checked })
              }
              className="mt-1 rounded border-cream-300 text-coral-500 focus:ring-coral-500"
            />
            <div>
              <p className="text-sm font-semibold text-navy-900">Budget Threshold Alerts</p>
              <p className="text-xs text-slate-500">
                Notify automatically when spending reaches 75%, 90%, and 100% of a budget.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-cream-50 border border-cream-200 cursor-pointer">
            <input
              type="checkbox"
              checked={notifPrefs.email_notifications_enabled}
              onChange={(e) =>
                setNotifPrefs({ ...notifPrefs, email_notifications_enabled: e.target.checked })
              }
              className="mt-1 rounded border-cream-300 text-coral-500 focus:ring-coral-500"
            />
            <div>
              <p className="text-sm font-semibold text-navy-900">Monthly Summary Digests</p>
              <p className="text-xs text-slate-500">
                Receive automated monthly financial wrap-up notifications.
              </p>
            </div>
          </label>
        </div>

        <div>
          <button onClick={handleSavePreferences} className="btn-primary">
            Save Preferences
          </button>
        </div>
      </div>

      {/* Accounts Management */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-cream-200">
            <Wallet className="w-5 h-5 text-coral-500" />
            <h2 className="text-base font-bold text-navy-900">Your Financial Accounts</h2>
          </div>

          {loadingAccounts ? (
            <p className="text-sm text-slate-500 py-6 text-center">Loading accounts...</p>
          ) : accounts.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No financial accounts yet.</p>
          ) : (
            <div className="space-y-3">
              {accounts.map((acct) => (
                <div
                  key={acct.id}
                  className="flex items-center justify-between gap-4 p-4 rounded-xl border border-cream-200 bg-cream-50/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-navy-900 truncate">{acct.name}</p>
                      {acct.is_default && (
                        <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-navy-900 text-white">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      {acct.account_type.replace('_', ' ')}
                      {acct.institution ? ` · ${acct.institution}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <p className="font-mono font-semibold text-navy-900 tabular-nums">
                      {formatCurrency(acct.balance, acct.currency)}
                    </p>
                    {!acct.is_default && (
                      <button
                        onClick={() => handleSetDefault(acct)}
                        className="text-xs font-semibold text-navy-700 hover:text-coral-500"
                      >
                        Make Default
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteAccount(acct)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-coral-600 hover:bg-coral-50"
                      title="Delete account"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleCreateAccount} className="lg:col-span-5 card-surface p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2.5 pb-2 border-b border-cream-200">
            <Plus className="w-5 h-5 text-coral-500" />
            <h2 className="text-base font-bold text-navy-900">Add Account</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Account Name
            </label>
            <input
              type="text"
              value={newAccount.name}
              onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
              placeholder="e.g., High-Yield Savings"
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Type
              </label>
              <select
                value={newAccount.account_type}
                onChange={(e) => setNewAccount({ ...newAccount, account_type: e.target.value })}
                className="input-field"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Initial Balance
              </label>
              <input
                type="number"
                step="0.01"
                value={newAccount.balance}
                onChange={(e) => setNewAccount({ ...newAccount, balance: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Institution (Optional)
            </label>
            <input
              type="text"
              value={newAccount.institution}
              onChange={(e) => setNewAccount({ ...newAccount, institution: e.target.value })}
              placeholder="e.g., Chase, Mercury, Cash"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={addingAccount} className="btn-accent w-full">
            <Plus className="w-4 h-4" />
            {addingAccount ? 'Adding...' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
