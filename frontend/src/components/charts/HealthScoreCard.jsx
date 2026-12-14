import { Compass, Flame, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export function HealthScoreCard({ health, currency = 'USD' }) {
  if (!health) return null;

  const score = Number(health.score || 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  const ringColor =
    score >= 80
      ? '#10B981'
      : score >= 60
      ? '#F59E0B'
      : score >= 40
      ? '#F06449'
      : '#EF4444';

  return (
    <div className="rounded-3xl bg-navy-900 text-white p-6 shadow-card-hover border border-navy-800 grid lg:grid-cols-12 gap-6 items-center">
      {/* Gauge + Grade */}
      <div className="lg:col-span-4 flex items-center gap-5">
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg className="w-28 h-28 -rotate-90" viewBox="0 0 104 104">
            <circle
              cx="52"
              cy="52"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="9"
            />
            <circle
              cx="52"
              cy="52"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-extrabold font-mono tabular-nums">{score}</span>
            <span className="text-[10px] uppercase tracking-wider text-navy-100/60">/ 100</span>
          </div>
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-coral-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            SpendWise Health Score
          </div>
          <h2 className="text-xl font-extrabold">{health.grade}</h2>
          <p className="text-xs text-navy-100/70">
            Live score from your savings rate, budgets, runway &amp; goals.
          </p>
        </div>
      </div>

      {/* 4 Pillars */}
      <div className="lg:col-span-5 grid sm:grid-cols-2 gap-3">
        {(health.pillars || []).map((p) => {
          const pct = Math.round((p.score / p.max) * 100);
          return (
            <div
              key={p.key}
              className="rounded-2xl bg-navy-800/70 border border-navy-700/60 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-navy-100">{p.label}</span>
                <span className="font-mono text-coral-400">
                  {p.score}/{p.max}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-navy-950 overflow-hidden">
                <div
                  className="h-full rounded-full bg-coral-500 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-[11px] text-navy-100/60 truncate" title={p.detail}>
                {p.detail}
              </p>
            </div>
          );
        })}
      </div>

      {/* Safe-to-Spend & Cash Runway */}
      <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-coral-500/20 to-coral-600/10 border border-coral-500/30 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-coral-300">
            <Flame className="w-3.5 h-3.5" />
            Safe-to-Spend Today
          </div>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {formatCurrency(health.safe_to_spend_daily, currency)}
          </p>
          <p className="text-[11px] text-navy-100/70">
            Across {health.days_remaining_in_month} day(s) left this month
          </p>
        </div>

        <div className="rounded-2xl bg-navy-800/70 border border-navy-700/60 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            <Compass className="w-3.5 h-3.5" />
            Cash Runway
          </div>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {health.runway_months} mo
          </p>
          <p className="text-[11px] text-navy-100/70">At 90-day average spend</p>
        </div>
      </div>
    </div>
  );
}
