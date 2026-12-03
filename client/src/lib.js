// Small pure helpers (unit tested).
export const RWF_PER_USD = 1450; // approximate; shown only as a hint

export function timeOptions() {
  const out = [];
  for (let m = 0; m < 24 * 60; m += 15) out.push(fromMin(m));
  return out;
}
export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const fromMin = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// Default window = now to now + 3 hours, rounded up to the next 15 minutes and capped at 23:45.
export function defaultWindow(now = new Date()) {
  const start = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
  const s = Math.min(start, 22 * 60 + 45);
  return { start: fromMin(s), end: fromMin(Math.min(s + 180, 23 * 60 + 45)) };
}
export function today(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function windowError(start, end) {
  const d = toMin(end) - toMin(start);
  return d < 30 || d > 360;
}

export function formatRwf(n) {
  return n === 0 ? t.free : `${n.toLocaleString('en-US')} RWF`;
}
export function usdHint(n) {
  if (!n) return '';
  const usd = n / RWF_PER_USD;
  return `≈ $${usd < 1 ? usd.toFixed(2) : Math.round(usd)}`;
}

export function mapsUrl(stop) {
  return `https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}&travelmode=driving`;
}

// Google Maps place page (shows photos, reviews, hours). Uses the owner-supplied link when present, else a name search.
export function placeUrl(stop) {
  if (stop.google_maps_url) return stop.google_maps_url;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.name} Kigali Rwanda`)}`;
}

// Category colours (white text on `color` meets 4.5:1) and soft tints for backgrounds.
export const categoryTheme = {
  culture: { label: 'Culture & history', color: '#0B5E85', soft: '#E6F5FC' },
  art: { label: 'Art & crafts', color: '#B4492D', soft: '#FBEAE5' },
  food: { label: 'Food & coffee', color: '#8A5200', soft: '#FFF1D6' },
  market: { label: 'Markets & shopping', color: '#6B3FA0', soft: '#F1EAF8' },
  nature: { label: 'Nature & views', color: '#1E6B3E', soft: '#E6F2EA' },
  nightlife: { label: 'Nightlife', color: '#2B2F5E', soft: '#E8E9F5' },
  entertainment: { label: 'Entertainment & fun', color: '#A02C5E', soft: '#FBE7EF' },
};
export const themeFor = (cat) => categoryTheme[cat] ?? categoryTheme.culture;
// Category name in the visitor's language (falls back to the English label above).
import { t } from './strings.js';
export const categoryLabel = (cat) => t.categories?.[cat] ?? themeFor(cat).label;

export const MAX_BUDGET_RWF = 1_000_000;

// Convert what the visitor typed into whole RWF, or null if it is not a valid amount.
export function toRwf(amount, currency) {
  const n = Number(String(amount).replace(/,/g, ''));
  if (amount === '' || !Number.isFinite(n) || n < 0) return null;
  const rwf = Math.round(currency === 'USD' ? n * RWF_PER_USD : n);
  return rwf > MAX_BUDGET_RWF ? null : rwf;
}

export function formatRange(min, max) {
  const f = (n) => n.toLocaleString('en-US');
  if (!max) return t.free;
  if (min === max) return `${f(min)} RWF`;
  return `${min === 0 ? t.free : f(min)} ${t.rangeTo} ${f(max)} RWF`;
}
export const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
