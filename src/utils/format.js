const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

// 15999 -> "$159.99"
export function formatPrice(cents) {
  return cents == null ? '' : currency.format(cents / 100);
}

// -> "Dec 12, 2026"
export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// -> "Dec"
export function monthShort(date) {
  return new Date(date).toLocaleDateString('en-US', { month: 'short' });
}

// -> 12
export function dayOfMonth(date) {
  return new Date(date).getDate();
}

// 4.4 -> "★★★★☆"
export function stars(rating) {
  const filled = Math.max(0, Math.min(5, Math.round(rating || 0)));
  return '★'.repeat(filled) + '☆'.repeat(5 - filled);
}

const STATUS_LABELS = { confirmed: 'Registered', checked_in: 'Checked in', received: 'New' };

// "checked_in" -> "Checked in", "confirmed" -> "Registered"
export function statusLabel(status) {
  if (!status) return '';
  return STATUS_LABELS[status] ?? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
}

export function formatDateTime(date) {
  return new Date(date).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
}