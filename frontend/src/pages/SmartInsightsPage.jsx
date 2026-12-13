import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, Info, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { financeService } from '../services/financeService';
import { extractErrorMessage } from '../utils/formatters';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';

export default function SmartInsightsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeService.getSmartInsights();
      setData(res);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to generate insights.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  const badgeStyle = (severity) => {
    switch (severity) {
      case 'alert':
        return {
          wrap: 'border-red-200 bg-red-50/40',
          iconBg: 'bg-red-100 text-red-600',
          Icon: AlertCircle,
        };
      case 'warning':
        return {
          wrap: 'border-amber-200 bg-amber-50/40',
          iconBg: 'bg-amber-100 text-amber-700',
          Icon: AlertTriangle,
        };
      case 'positive':
        return {
          wrap: 'border-emerald-200 bg-emerald-50/40',
          iconBg: 'bg-emerald-100 text-emerald-700',
          Icon: TrendingUp,
        };
      default:
        return {
          wrap: 'border-navy-100 bg-navy-50/30',
          iconBg: 'bg-navy-100 text-navy-800',
          Icon: Info,
        };
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Smart Financial Insights</h1>
          <p className="text-sm text-slate-500 mt-1">
            Transparent rule-based analysis of spending spikes, anomalies, and savings opportunities.
          </p>
        </div>
        <button onClick={loadInsights} className="btn-secondary">
          <RefreshCw className="w-4 h-4" />
          Refresh Insights
        </button>
      </div>

      {data?.disclaimer && (
        <div className="p-4 rounded-2xl bg-cream-100 border border-cream-200 text-xs text-slate-600 flex items-start gap-3">
          <Info className="w-4 h-4 text-navy-700 shrink-0 mt-0.5" />
          <p>{data.disclaimer}</p>
        </div>
      )}

      {loading ? (
        <LoadingState label="Analyzing spending patterns..." />
      ) : (data?.insights || []).length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No insights yet"
          description="Record transactions across a few days or months to unlock spending pattern insights."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {data.insights.map((item) => {
            const { wrap, iconBg, Icon } = badgeStyle(item.severity);
            return (
              <div key={item.id} className={`card-surface p-5 border ${wrap} space-y-3`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${iconBg}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {item.category.replace('_', ' ')}
                      </span>
                      <h3 className="text-base font-bold text-navy-900">{item.title}</h3>
                    </div>
                  </div>
                  {item.metric && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-cream-200 text-xs font-mono font-bold text-navy-900 shrink-0">
                      {item.metric}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
