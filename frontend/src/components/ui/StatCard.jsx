export function StatCard({ title, value, subtitle, icon: Icon, trend, tone = 'navy' }) {
  const toneClasses = {
    navy: 'bg-navy-50 text-navy-900 border-navy-100',
    emerald: 'bg-emerald-100/70 text-emerald-700 border-emerald-200',
    coral: 'bg-coral-50 text-coral-600 border-coral-100',
    amber: 'bg-amber-100/70 text-amber-700 border-amber-200',
  }[tone];

  return (
    <div className="card-surface-hover p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1.5 tabular-nums">{value}</p>
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${toneClasses}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="flex items-center justify-between text-xs">
          {subtitle && <span className="text-slate-500">{subtitle}</span>}
          {trend && <span className="font-semibold text-navy-800">{trend}</span>}
        </div>
      )}
    </div>
  );
}
