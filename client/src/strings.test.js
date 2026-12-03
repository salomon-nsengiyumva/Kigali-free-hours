import { describe, it, expect } from 'vitest';
import en from './i18n/en.js';
import fr from './i18n/fr.js';
import rw from './i18n/rw.js';
import { t, setLang, getLang, detectLang, interestOptions, budgetPresets } from './strings.js';

const holes = (x) => (typeof x === 'string' ? (x.match(/\{\w+\}/g) ?? []).sort().join() : '');
function same(a, b, path = '') {
  const problems = [];
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return [`${path}: array length`];
    a.forEach((v, i) => problems.push(...same(v, b[i], `${path}[${i}]`)));
  } else if (a && typeof a === 'object') {
    if (!b || typeof b !== 'object') return [`${path}: not an object`];
    for (const k of Object.keys(a)) problems.push(...same(a[k], b[k], `${path}.${k}`));
    for (const k of Object.keys(b)) if (!(k in a)) problems.push(`${path}.${k}: extra key`);
  } else {
    if (typeof b !== 'string' || !b.trim()) return [`${path}: missing or empty`];
    if (holes(a) !== holes(b)) problems.push(`${path}: placeholders differ (${holes(a)} vs ${holes(b)})`);
  }
  return problems;
}

describe('translations', () => {
  for (const [name, d] of [['fr', fr], ['rw', rw]]) {
    it(`${name} has every English key, the same array sizes and the same {placeholders}`, () => expect(same(en, d)).toEqual([]));
  }
  it('emergency numbers are identical in every language', () => {
    for (const d of [fr, rw]) expect(d.safetyNumbers.map((x) => x.n)).toEqual(en.safetyNumbers.map((x) => x.n));
  });
  it('setLang switches t, labels and falls back to English', () => {
    setLang('fr');
    expect(getLang()).toBe('fr');
    expect(t.planButton).toBe(fr.planButton);
    expect(interestOptions.find((o) => o.id === 'food').label).toBe('Cuisine et café');
    expect(budgetPresets[0].label).toBe('Gratuit seulement');
    setLang('rw');
    expect(t.stepWhen).toBe(rw.stepWhen);
    setLang('zz');
    expect(getLang()).toBe('en');
    expect(t.planButton).toBe(en.planButton);
  });
  it('detects the browser language', () => {
    expect(detectLang('fr-FR')).toBe('fr');
    expect(detectLang('rw-RW')).toBe('rw');
    expect(detectLang('de-DE')).toBe('en');
  });
});
