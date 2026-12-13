export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card-surface p-10 text-center flex flex-col items-center justify-center space-y-3">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-cream-100 border border-cream-200 text-navy-700 flex items-center justify-center">
          <Icon className="w-6 h-6 text-coral-500" />
        </div>
      )}
      <h3 className="text-base font-bold text-navy-900">{title}</h3>
      {description && <p className="text-sm text-slate-500 max-w-md">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading data...' }) {
  return (
    <div className="card-surface p-10 flex flex-col items-center justify-center gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-cream-300 border-t-coral-500 animate-spin" />
      <p className="text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}
