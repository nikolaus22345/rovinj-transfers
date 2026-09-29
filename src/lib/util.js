// Small helpers shared by the build and the templates.

export const NBSP = ' ';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Replace {tokens}. Unknown tokens stay as they are, so a missing value is visible.
export function tpl(str, vars = {}) {
  return String(str).replace(/\{([a-zA-Z]+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
}

export function money(amount, locale, currency = 'EUR') {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function duration(min, units) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m}${NBSP}${units.min}`;
  if (!m) return `${h}${NBSP}${units.h}`;
  return `${h}${NBSP}${units.h} ${m}${NBSP}${units.min}`;
}

export function km(value, units) {
  return `${value}${NBSP}${units.km}`;
}

export function roundTo(n, step) {
  return Math.round(n / step) * step;
}

export function isTodo(v) {
  return v === 'TODO' || /XXX|\.example\b/.test(String(v));
}

export function hash(str) {
  // FNV-1a, short and stable, used for cache-busting file names
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export const json = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');
