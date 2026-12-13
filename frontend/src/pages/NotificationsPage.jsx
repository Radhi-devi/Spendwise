import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, CheckCircle2, Trash2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { financeService } from '../services/financeService';
import { extractErrorMessage, formatDate } from '../utils/formatters';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';

export default function NotificationsPage({ onNotificationsChanged }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page_size: 50 };
      if (filter === 'unread') params.is_read = false;
      const data = await financeService.listNotifications(params);
      setItems(data.results || data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [filter, toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await financeService.markNotificationRead(id);
      await loadNotifications();
      onNotificationsChanged?.();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await financeService.markAllNotificationsRead();
      toast.success('All notifications marked as read.');
      await loadNotifications();
      onNotificationsChanged?.();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await financeService.deleteNotification(id);
      await loadNotifications();
      onNotificationsChanged?.();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Notifications</h1>
          <p className="text-sm text-slate-500 mt-1">
            Budget alerts, savings goal milestones, recurring reminders, and monthly digests.
          </p>
        </div>
        <button onClick={handleMarkAllRead} className="btn-secondary">
          <CheckCheck className="w-4 h-4" />
          Mark All Read
        </button>
      </div>

      <div className="inline-flex p-1 rounded-xl bg-cream-100 border border-cream-200">
        {[
          { key: 'all', label: 'All Notifications' },
          { key: 'unread', label: 'Unread Only' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              filter === t.key ? 'bg-navy-900 text-white shadow-soft' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="Budget threshold alerts, savings milestones, and recurring reminders will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`card-surface p-5 flex items-start justify-between gap-4 ${
                !n.is_read ? 'border-l-4 border-l-coral-500 bg-coral-50/20' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-cream-100 text-navy-900">
                    {n.notification_type.replace('_', ' ')}
                  </span>
                  <span className="text-xs text-slate-400">{formatDate(n.created_at)}</span>
                  {!n.is_read && (
                    <span className="w-2 h-2 rounded-full bg-coral-500" title="Unread" />
                  )}
                </div>
                <h3 className="text-sm font-bold text-navy-900">{n.title}</h3>
                <p className="text-sm text-slate-600">{n.message}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!n.is_read && (
                  <button
                    onClick={() => handleMarkRead(n.id)}
                    className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-100/60"
                    title="Mark as read"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => handleDelete(n.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-coral-600 hover:bg-coral-50"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
