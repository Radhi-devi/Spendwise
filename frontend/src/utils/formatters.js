export function formatCurrency(amount, currency = 'USD') {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return '$0.00';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `$${num.toFixed(2)}`;
  }
}

export function formatCompactCurrency(amount, currency = 'USD') {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return '$0';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      notation: Math.abs(num) >= 10000 ? 'compact' : 'standard',
      maximumFractionDigits: Math.abs(num) >= 10000 ? 1 : 0,
    }).format(num);
  } catch {
    return `$${num.toFixed(0)}`;
  }
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (typeof data.message === 'string' && data.message !== 'Validation failed.') {
    return data.message;
  }
  const errors = data.errors || data;
  if (typeof errors === 'string') return errors;
  if (typeof errors === 'object') {
    for (const key of Object.keys(errors)) {
      const val = errors[key];
      if (Array.isArray(val) && val.length > 0) {
        return `${key === 'non_field_errors' || key === 'detail' ? '' : `${key}: `}${val[0]}`;
      }
      if (typeof val === 'string') return val;
    }
  }
  return fallback;
}
