const indian = new Intl.NumberFormat('en-IN');

/** 500000 -> "5,00,000" */
export const money = (value) => (value === null || value === undefined ? '-' : indian.format(value));
export const rupee = (value) => `₹${money(value)}`;
export const percent = (value) => (value === null || value === undefined ? '-' : `${value.toFixed(2)}%`);
export const factor = (value) => (value === null || value === undefined ? '-' : value.toFixed(2));

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const day = (value) => (value ? dateFormat.format(new Date(value)) : '-');

/** Today's local date as YYYY-MM-DD, for date inputs. */
export function todayInput() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Accepts "409000" or "4,09,000". Returns null for anything that is not whole rupees. */
export function parseRupees(text) {
  const digits = String(text).replace(/[,\s]/g, '');
  return /^\d{1,12}$/.test(digits) ? Number(digits) : null;
}
