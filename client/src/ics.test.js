import { describe, it, expect, beforeEach } from 'vitest';
import { buildIcs, utcStamp, fold } from './ics.js';
import { savePlan, loadPlans, getSaved } from './storage.js';
import { toRwf, formatRange, fill } from './lib.js';

const plan = { id: 'abc', title: 'T', request: { date: '2026-12-11' }, stops: [
  { name: 'Niyo Arts Center', arrive: '14:10', leave: '15:00', lat: -1.949, lng: 30.087, reason: 'Art, studios; and more', spend_min_rwf: 0, spend_max_rwf: 30000, tip: 'Ask artists' },
  { name: 'Cafe', arrive: '15:10', leave: '15:40', lat: -1.95, lng: 30.09, reason: '', spend_min_rwf: 4000, spend_max_rwf: 8000, tip: '' },
] };

describe('ics', () => {
  it('converts Kigali time (UTC+2) to UTC', () => expect(utcStamp('2026-12-11', '14:10')).toBe('20261211T121000Z'));
  it('handles midnight rollover', () => expect(utcStamp('2026-12-11', '01:30')).toBe('20261210T233000Z'));
  it('builds one event per stop with CRLF lines', () => {
    const ics = buildIcs(plan, new Date(Date.UTC(2026, 11, 1, 10, 0)));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20261211T121000Z');
    expect(ics).toContain('SUMMARY:1. Niyo Arts Center');
    expect(ics).toContain('GEO:-1.949;30.087');
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('escapes commas, semicolons and newlines', () => expect(buildIcs(plan)).toContain('Art\\, studios\; and more'));
  it('folds long lines', () => expect(fold('A'.repeat(200)).split('\r\n').length).toBeGreaterThan(2));
});

describe('storage', () => {
  beforeEach(() => {
    const m = new Map();
    globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  });
  it('saves and reads a plan', () => { savePlan(plan); expect(getSaved('abc').title).toBe('T'); });
  it('keeps the 5 most recent and de-duplicates', () => {
    for (let i = 0; i < 7; i++) savePlan({ ...plan, id: `p${i}` });
    savePlan({ ...plan, id: 'p3', title: 'again' });
    const ids = loadPlans().map((p) => p.id);
    expect(ids).toHaveLength(5);
    expect(ids[0]).toBe('p3');
  });
  it('does not crash when storage is unavailable', () => {
    globalThis.localStorage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(savePlan(plan)).toBe(false);
    expect(loadPlans()).toEqual([]);
  });
});

describe('budget helpers', () => {
  it('converts USD to RWF', () => expect(toRwf('10', 'USD')).toBe(14500));
  it('accepts commas and RWF', () => expect(toRwf('25,000', 'RWF')).toBe(25000));
  it('rejects empty, negative, text and over the limit', () => {
    for (const bad of ['', '-5', 'abc', '2000000']) expect(toRwf(bad, 'RWF')).toBeNull();
  });
  it('formats spend ranges', () => {
    expect(formatRange(0, 0)).toBe('Free');
    expect(formatRange(0, 5000)).toBe('Free to 5,000 RWF');
    expect(formatRange(4000, 8000)).toBe('4,000 to 8,000 RWF');
    expect(formatRange(5000, 5000)).toBe('5,000 RWF');
  });
  it('fills templates', () => expect(fill('about {x} left', { x: '3,000 RWF' })).toBe('about 3,000 RWF left'));
});

import { buildEventIcs } from './ics.js';
describe('event calendar file', () => {
  const ev = { id: 'ev-1', title: 'Jazz, live', venue: 'Serena', date: '2026-12-11', start_time: '19:00', end_time: '22:00', description: 'Live jazz', url: 'https://example.com' };
  it('converts Kigali time to UTC and escapes text', () => {
    const out = buildEventIcs(ev, new Date(Date.UTC(2026, 11, 1, 10, 0)));
    expect(out).toContain('DTSTART:20261211T170000Z');
    expect(out).toContain('DTEND:20261211T200000Z');
    expect(out).toContain('SUMMARY:Jazz\\, live');
    expect(out.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
  it('assumes two hours when there is no end time', () => {
    expect(buildEventIcs({ ...ev, end_time: null }, new Date())).toContain('DTEND:20261211T190000Z');
  });
});
