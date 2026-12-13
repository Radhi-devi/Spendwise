import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  ListOrdered,
  Plus,
  Search,
  Tags,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { financeService } from '../services/financeService';
import { extractErrorMessage, formatCurrency, formatDate } from '../utils/formatters';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { TransactionFormModal } from '../components/transactions/TransactionFormModal';
import { CategoryModal } from '../components/transactions/CategoryModal';

export default function TransactionsPage() {
  const { currency } = useAuth();
  const toast = useToast();

  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ count: 0, next: null, previous: null });
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    transaction_type: '',
    category: '',
    account: '',
    start_date: '',
    end_date: '',
    ordering: '-transaction_date',
    page: 1,
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [detailTx, setDetailTx] = useState(null);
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
      // Handled by main fetch error toast if critical
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== null)
      );
      const data = await financeService.listTransactions(params);
      setTransactions(data.results || []);
      setPagination({ count: data.count || 0, next: data.next, previous: data.previous });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load transactions.'));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleDelete = async (tx) => {
    try {
      await financeService.deleteTransaction(tx.id);
      toast.success('Transaction deleted and account balance updated.');
      loadTransactions();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not delete transaction.'));
    }
  };

  const handleExportCsv = async () => {
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([k, v]) => k !== 'page' && v !== '')
      );
      const blob = await financeService.exportTransactionsCsv(params);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'spendwise_transactions.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('CSV export downloaded.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'CSV export failed.'));
    }
  };

  const totalPages = Math.max(1, Math.ceil(pagination.count / 20));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Transactions Ledger</h1>
          <p className="text-sm text-slate-500 mt-1">
            Unified income and expense history with search, filtering, and CSV export.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={() => setCategoryModalOpen(true)} className="btn-secondary">
            <Tags className="w-4 h-4" />
            Categories
          </button>
          <button onClick={handleExportCsv} className="btn-secondary">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => {
              setEditingTx(null);
              setFormOpen(true);
            }}
            className="btn-accent"
          >
            <Plus className="w-4 h-4" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="card-surface p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
            placeholder="Search merchant, source, notes..."
            className="input-field pl-10"
          />
        </div>

        <select
          value={filters.transaction_type}
          onChange={(e) => setFilters({ ...filters, transaction_type: e.target.value, page: 1 })}
          className="input-field"
        >
          <option value="">All Types</option>
          <option value="INCOME">Income</option>
          <option value="EXPENSE">Expense</option>
        </select>

        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
          className="input-field"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.category_type})
            </option>
          ))}
        </select>

        <input
          type="date"
          value={filters.start_date}
          onChange={(e) => setFilters({ ...filters, start_date: e.target.value, page: 1 })}
          className="input-field"
          title="Start date"
        />

        <select
          value={filters.ordering}
          onChange={(e) => setFilters({ ...filters, ordering: e.target.value, page: 1 })}
          className="input-field"
        >
          <option value="-transaction_date">Newest First</option>
          <option value="transaction_date">Oldest First</option>
          <option value="-amount">Highest Amount</option>
          <option value="amount">Lowest Amount</option>
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingState label="Loading transactions..." />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={ListOrdered}
          title="No transactions found"
          description="Record your first income or expense, or adjust your search filters."
          action={
            <button
              onClick={() => {
                setEditingTx(null);
                setFormOpen(true);
              }}
              className="btn-accent"
            >
              <Plus className="w-4 h-4" />
              Add Transaction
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
                  <th className="px-5 py-3.5 font-semibold">Details</th>
                  <th className="px-5 py-3.5 font-semibold">Category</th>
                  <th className="px-5 py-3.5 font-semibold">Account</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Amount</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200/70">
                {transactions.map((tx) => {
                  const isIncome = tx.transaction_type === 'INCOME';
                  return (
                    <tr key={tx.id} className="hover:bg-cream-50/70 transition-colors">
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-600">
                        {formatDate(tx.transaction_date)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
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
                            <p className="font-semibold text-navy-900 truncate max-w-[200px]">
                              {tx.source_or_merchant || tx.category_name}
                            </p>
                            {tx.notes && (
                              <p className="text-xs text-slate-400 truncate max-w-[220px]">
                                {tx.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-cream-100 text-navy-900">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: tx.category_color || '#0B1933' }}
                          />
                          {tx.category_name}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-600">
                        {tx.account_name}
                      </td>
                      <td
                        className={`px-5 py-3.5 whitespace-nowrap text-right font-mono font-bold tabular-nums ${
                          isIncome ? 'text-emerald-600' : 'text-navy-900'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(tx.amount, tx.currency || currency)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setDetailTx(tx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 hover:bg-cream-100"
                            title="View details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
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
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-5 py-3.5 border-t border-cream-200 bg-cream-50/50 flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing page <strong className="text-navy-900">{filters.page}</strong> of{' '}
              <strong className="text-navy-900">{totalPages}</strong> ({pagination.count} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={!pagination.previous}
                onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                disabled={!pagination.next}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailTx)}
        onClose={() => setDetailTx(null)}
        title="Transaction Details"
        subtitle={detailTx ? formatDate(detailTx.transaction_date) : ''}
      >
        {detailTx && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-cream-50 border border-cream-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Amount</span>
              <span
                className={`text-xl font-extrabold font-mono tabular-nums ${
                  detailTx.transaction_type === 'INCOME' ? 'text-emerald-600' : 'text-navy-900'
                }`}
              >
                {detailTx.transaction_type === 'INCOME' ? '+' : '-'}
                {formatCurrency(detailTx.amount, detailTx.currency)}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-slate-400 uppercase font-semibold">Type</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">{detailTx.transaction_type}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 uppercase font-semibold">Category</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">{detailTx.category_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 uppercase font-semibold">Account</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">{detailTx.account_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 uppercase font-semibold">Payment Method</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">
                  {detailTx.payment_method.replace('_', ' ')}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-400 uppercase font-semibold">
                  Source / Merchant
                </dt>
                <dd className="font-semibold text-navy-900 mt-0.5">
                  {detailTx.source_or_merchant || '—'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-400 uppercase font-semibold">Notes</dt>
                <dd className="text-slate-600 mt-0.5">{detailTx.notes || 'No notes added.'}</dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>

      <TransactionFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadTransactions}
        initialData={editingTx}
        accounts={accounts}
        categories={categories}
      />

      <CategoryModal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        onUpdated={loadMetadata}
        categories={categories}
      />
    </div>
  );
}
