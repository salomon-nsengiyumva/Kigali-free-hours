// All UI text lives in i18n/<language>.js. `t` always holds the current language: components read t.* while
// rendering, and App re-renders after setLang(), so no component needs to know about languages.
import en from './i18n/en.js';
import fr from './i18n/fr.js';
import rw from './i18n/rw.js';

export const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'rw', label: 'Kinyarwanda' },
];
const dicts = { en, fr, rw };

export const t = { ...en };
export const budgetPresets = [
  { rwf: 0, label: en.freeOnly },
  { rwf: 10000, label: '10,000' },
  { rwf: 25000, label: '25,000' },
  { rwf: 50000, label: '50,000' },
  { rwf: 100000, label: '100,000' },
];
export const interestOptions = ['culture', 'art', 'food', 'market', 'nature', 'nightlife', 'entertainment']
  .map((id) => ({ id, label: en.categories[id] }));

let current = 'en';
export const getLang = () => current;

export function setLang(code) {
  const d = dicts[code] ?? en;
  current = dicts[code] ? code : 'en';
  for (const k of Object.keys(en)) t[k] = d[k] ?? en[k]; // missing keys fall back to English
  budgetPresets[0].label = t.freeOnly;
  for (const o of interestOptions) o.label = t.categories[o.id] ?? o.id;
}

// First visit: use the browser language when we have it. Otherwise English.
export function detectLang(navLang = typeof navigator !== 'undefined' ? navigator.language : 'en') {
  const l = String(navLang || 'en').toLowerCase();
  if (l.startsWith('fr')) return 'fr';
  if (l.startsWith('rw') || l.startsWith('kin')) return 'rw';
  return 'en';
}

// Language for pages outside the main app (vote page): saved choice, else browser language.
export function initLang() {
  let saved = null;
  try { saved = localStorage.getItem('kfh-lang'); } catch { /* storage blocked */ }
  const code = LANGS.some((l) => l.code === saved) ? saved : detectLang();
  setLang(code);
  return code;
}
