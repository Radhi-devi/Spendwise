import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { financeService } from '../../services/financeService';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../utils/formatters';

const COLOR_SWATCHES = [
  '#F06449',
  '#0B1933',
  '#1E3A6E',
  '#0D9468',
  '#D97706',
  '#7C3AED',
  '#0284C7',
  '#DC2626',
];

export function CategoryModal({
  open,
  onClose,
  onUpdated,
  categories = [],
  defaultType = 'EXPENSE',
}) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: '',
    category_type: defaultType,
    color: '#F06449',
    icon: 'tag',
  });
  const [submitting, setSubmitting] = useState(false);

  const customCategories = categories.filter((c) => !c.is_system);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Category name is required.');
      return;
    }
    setSubmitting(true);
    try {
      await financeService.createCategory({
        ...form,
        name: form.name.trim(),
      });
      toast.success(`Category "${form.name.trim()}" created.`);
      setForm({ ...form, name: '' });
      onUpdated?.();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not create category.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (cat) => {
    try {
      await financeService.deleteCategory(cat.id);
      toast.success(`Category "${cat.name}" deleted.`);
      onUpdated?.();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Cannot delete category in use.'));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Custom Categories"
      subtitle="Create your own income or expense categories alongside SpendWise defaults."
    >
      <div className="space-y-6">
        <form onSubmit={handleCreate} className="space-y-3 p-4 rounded-2xl bg-cream-50 border border-cream-200">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Category Name
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Subscriptions"
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Type
              </label>
              <select
                value={form.category_type}
                onChange={(e) => setForm({ ...form, category_type: e.target.value })}
                className="input-field"
              >
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Badge Color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm({ ...form, color: hex })}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${
                    form.color === hex ? 'border-navy-900 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Color ${hex}`}
                />
              ))}
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? 'Creating...' : 'Create Custom Category'}
          </button>
        </form>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Your Custom Categories ({customCategories.length})
          </h4>
          {customCategories.length === 0 ? (
            <p className="text-sm text-slate-500 py-3">
              You haven&apos;t created any custom categories yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {customCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-cream-200 bg-white"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm font-semibold text-navy-900">{cat.name}</span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-cream-100 text-slate-600">
                      {cat.category_type}
                    </span>
                  </div>
                  <button
                    onClick={() => handleDelete(cat)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-coral-600 hover:bg-coral-50"
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
