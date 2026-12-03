import { describe, it, expect } from 'vitest';
import { defaultWindow, windowError, formatRwf, usdHint, timeOptions, mapsUrl, placeUrl, today } from './lib.js';

describe('lib', () => {
  it('has 96 fifteen-minute options', () => expect(timeOptions().length).toBe(96));
  it('default window is now rounded up + 3h', () => expect(defaultWindow(new Date(2026, 11, 11, 14, 7))).toEqual({ start: '14:15', end: '17:15' }));
  it('default window caps at end of day', () => expect(defaultWindow(new Date(2026, 11, 11, 23, 50)).end).toBe('23:45'));
  it('window must be 30-360 min', () => {
    expect(windowError('14:00', '14:15')).toBe(true);
    expect(windowError('14:00', '17:00')).toBe(false);
    expect(windowError('08:00', '15:00')).toBe(true);
    expect(windowError('17:00', '14:00')).toBe(true);
  });
  it('formats RWF', () => { expect(formatRwf(0)).toBe('Free'); expect(formatRwf(12000)).toBe('12,000 RWF'); });
  it('usd hint', () => { expect(usdHint(0)).toBe(''); expect(usdHint(14500)).toBe('≈ $10'); });
  it('maps url', () => expect(mapsUrl({ lat: -1.95, lng: 30.09 })).toContain('destination=-1.95,30.09'));
  it('place url prefers the supplied link, else searches by name', () => {
    expect(placeUrl({ name: 'Kigali Heights', google_maps_url: 'https://maps.app.goo.gl/x' })).toBe('https://maps.app.goo.gl/x');
    expect(placeUrl({ name: 'Café & Bar', google_maps_url: null })).toBe('https://www.google.com/maps/search/?api=1&query=Caf%C3%A9%20%26%20Bar%20Kigali%20Rwanda');
  });
  it('today is YYYY-MM-DD', () => expect(today(new Date(2026, 0, 5))).toBe('2026-01-05'));
});

import { themeFor, categoryTheme } from './lib.js';
describe('category themes', () => {
  it('has a theme per category', () => expect(Object.keys(categoryTheme).sort()).toEqual(['art', 'culture', 'entertainment', 'food', 'market', 'nature', 'nightlife']));
  it('falls back for unknown categories', () => expect(themeFor('x').color).toBe(categoryTheme.culture.color));
  it('white text on every category colour is at least 4.5:1', () => {
    const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    for (const t of Object.values(categoryTheme)) expect(1.05 / (lum(t.color) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
