import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Edit3, Plus, Search, Tags, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { financeService } from '../services/financeService';
import { extractErrorMessage, formatCurrency, formatDate } from '../utils/formatters';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';
import { StatCard } from '../components/ui/StatCard';
import { TransactionFormModal } from '../components/transactions/TransactionFormModal';
import { CategoryModal } from '../components/transactions/CategoryModal';

export function LedgerTypePage({ transactionType }) {
  const isIncome = transactionType === 'INCOME';
  const { currency } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  const loadMetadata = useCallback(async () => {
    try {
      const [acctData, catData] = await Promise.all([
        authService.listAccounts({ page_size: 100 }),
        financeService.listCategories(),
      ]);
      setAccounts(acctData.results || acctData);
      setCategories(catData.results || catData);
    } catch {
      // ignore
    }
  }, []);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        transaction_type: transactionType,
        page_size: 100,
        ...(search ? { search } : {}),
        ...(categoryFilter ? { category: categoryFilter } : {}),
      };
      const data = await financeService.listTransactions(params);
      setItems(data.results || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, `Failed to load ${transactionType.toLowerCase()}.`));
    } finally {
      setLoading(false);
    }
  }, [transactionType, search, categoryFilter, toast]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const typeCategories = useMemo(
    () => categories.filter((c) => c.category_type === transactionType),
    [categories, transactionType]
  );

  const { totalAmount, categoryBreakdown } = useMemo(() => {
    let total = 0;
    const map = new Map();
    for (const tx of items) {
      const amt = Number(tx.amount || 0);
      total += amt;
      const existing = map.get(tx.category_name) || {
        name: tx.category_name,
        amount: 0,
        color: tx.category_color || (isIncome ? '#0D9468' : '#F06449'),
      };
      existing.amount += amt;
      map.set(tx.category_name, existing);
    }
    const breakdown = Array.from(map.values()).sort((a, b) => b.amount - a.amount);
    return { totalAmount: total, categoryBreakdown: breakdown };
  }, [items, isIncome]);

  const handleDelete = async (tx) => {
    try {
      await financeService.deleteTransaction(tx.id);
      toast.success('Entry deleted.');
      loadItems();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">
            {isIncome ? 'Income Management' : 'Expense Management'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isIncome
              ? 'Track paychecks, freelance revenue, and incoming cash flow.'
              : 'Monitor spending by category, merchant, and payment method.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={() => setCategoryModalOpen(true)} className="btn-secondary">
            <Tags className="w-4 h-4" />
            Custom Categories
          </button>
          <button
            onClick={() => {
              setEditingTx(null);
              setFormOpen(true);
            }}
            className="btn-accent"
          >
            <Plus className="w-4 h-4" />
            {isIncome ? 'Add Income' : 'Add Expense'}
          </button>
        </div>
      </div>

      {/* KPI & Category Breakdown */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          <StatCard
            title={isIncome ? 'Total Recorded Income' : 'Total Recorded Expenses'}
            value={formatCurrency(totalAmount, currency)}
            subtitle={`${items.length} entries in current view`}
            icon={isIncome ? TrendingUp : TrendingDown}
            tone={isIncome ? 'emerald' : 'coral'}
          />
          <StatCard
            title={isIncome ? 'Top Income Source' : 'Top Spending Category'}
            value={categoryBreakdown[0]?.name || '—'}
            subtitle={
              categoryBreakdown[0]
                ? formatCurrency(categoryBreakdown[0].amount, currency)
                : 'No entries yet'
            }
            tone="navy"
          />
        </div>

        <div className="lg:col-span-8 card-surface p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">
            {isIncome ? 'Income by Category' : 'Category-Wise Spending Analysis'}
          </h2>
          {categoryBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 py-12 text-center">
              Add entries to view category breakdown.
            </p>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryBreakdown} margin={{ top: 5, right: 12, left: 0, bottom: 5 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(val) => formatCurrency(val, currency)}
                    contentStyle={{ borderRadius: '12px', borderColor: '#EFE8DA' }}
                  />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                    {categoryBreakdown.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card-surface p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isIncome ? 'Search income source or notes...' : 'Search merchant or notes...'
            }
            className="input-field pl-10"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="input-field sm:w-64"
        >
          <option value="">All {isIncome ? 'Income' : 'Expense'} Categories</option>
          {typeCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* List */}
      {loading ? (
        <LoadingState label={`Loading ${transactionType.toLowerCase()}...`} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={isIncome ? TrendingUp : TrendingDown}
          title={`No ${transactionType.toLowerCase()} recorded`}
          description={`Start by logging your first ${transactionType.toLowerCase()} transaction.`}
          action={
            <button
              onClick={() => {
                setEditingTx(null);
                setFormOpen(true);
              }}
              className="btn-accent"
            >
              <Plus className="w-4 h-4" />
              {isIncome ? 'Add Income' : 'Add Expense'}
            </button>
          }
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream-50 border-b border-cream-200 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Date</th>
                  <th className="px-5 py-3.5 font-semibold">
                    {isIncome ? 'Source' : 'Merchant'}
                  </th>
                  <th className="px-5 py-3.5 font-semibold">Category</th>
                  <th className="px-5 py-3.5 font-semibold">Method</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Amount</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200/70">
                {items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-cream-50/70">
                    <td className="px-5 py-3.5 whitespace-nowrap text-slate-600">
                      {formatDate(tx.transaction_date)}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-navy-900">
                        {tx.source_or_merchant || tx.category_name}
                      </p>
                      {tx.notes && <p className="text-xs text-slate-400">{tx.notes}</p>}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-cream-100 text-navy-900">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: tx.category_color }}
                        />
                        {tx.category_name}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-slate-600 text-xs">
                      {tx.payment_method.replace('_', ' ')}
                    </td>
                    <td
                      className={`px-5 py-3.5 whitespace-nowrap text-right font-mono font-bold tabular-nums ${
                        isIncome ? 'text-emerald-600' : 'text-navy-900'
                      }`}
                    >
                      {formatCurrency(tx.amount, tx.currency || currency)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingTx(tx);
                            setFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 hover:bg-cream-100"
                          title="Edit"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(tx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-coral-600 hover:bg-coral-50"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <TransactionFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadItems}
        initialData={editingTx}
        lockedType={transactionType}
        accounts={accounts}
        categories={categories}
      />

      <CategoryModal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        onUpdated={loadMetadata}
        categories={categories}
        defaultType={transactionType}
      />
    </div>
  );
}
