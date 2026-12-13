import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactCurrency, formatCurrency } from '../../utils/formatters';

export function IncomeVsExpenseChart({ data = [], currency = 'USD' }) {
  const chartData = data.map((d) => ({
    month: d.month,
    income: Number(d.income || 0),
    expense: Number(d.expense || 0),
    savings: Number(d.savings || 0),
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DA" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 12, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => formatCompactCurrency(v, currency)}
          />
          <Tooltip
            formatter={(val) => formatCurrency(val, currency)}
            contentStyle={{
              borderRadius: '14px',
              border: '1px solid #EFE8DA',
              boxShadow: '0 8px 24px rgba(11,25,51,0.08)',
            }}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
          <Bar dataKey="income" name="Income" fill="#0D9468" radius={[6, 6, 0, 0]} maxBarSize={26} />
          <Bar dataKey="expense" name="Expenses" fill="#F06449" radius={[6, 6, 0, 0]} maxBarSize={26} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ExpenseBreakdownChart({ data = [], currency = 'USD' }) {
  const chartData = data.map((d) => ({
    name: d.name,
    value: Number(d.amount || 0),
    color: d.color || '#0B1933',
    percentage: d.percentage,
  }));

  if (chartData.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-slate-400">
        No expense data for this period.
      </div>
    );
  }

  return (
    <div className="grid sm:grid-cols-12 gap-4 items-center">
      <div className="sm:col-span-6 h-60">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={82}
              paddingAngle={3}
            >
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(val) => formatCurrency(val, currency)}
              contentStyle={{ borderRadius: '12px', borderColor: '#EFE8DA' }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="sm:col-span-6 space-y-2.5 max-h-56 overflow-y-auto pr-1">
        {chartData.map((item) => (
          <div key={item.name} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-semibold text-navy-900 truncate">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span className="truncate">{item.name}</span>
            </span>
            <span className="font-mono text-slate-600 tabular-nums shrink-0 ml-2">
              {formatCurrency(item.value, currency)} ({item.percentage}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SpendingTrendChart({ data = [], currency = 'USD' }) {
  const chartData = data.map((d) => ({
    label: d.label,
    amount: Number(d.amount || 0),
  }));

  if (chartData.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-400">
        Log expenses to visualize your spending trend.
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="coralTrend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F06449" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#F06449" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DA" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => formatCompactCurrency(v, currency)}
          />
          <Tooltip
            formatter={(val) => formatCurrency(val, currency)}
            contentStyle={{ borderRadius: '12px', borderColor: '#EFE8DA' }}
          />
          <Area
            type="monotone"
            dataKey="amount"
            name="Spending"
            stroke="#F06449"
            strokeWidth={2.5}
            fill="url(#coralTrend)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
