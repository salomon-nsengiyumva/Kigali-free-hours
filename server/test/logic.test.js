import { describe, it, expect } from 'vitest';
import { places, kcc, airport, req } from './fixtures.js';
import { haversineKm, travelMinutes } from '../src/lib/geo.js';
import { dayKey, isOpenFor } from '../src/lib/time.js';
import { filterPlaces } from '../src/lib/filter.js';
import { validatePlan } from '../src/lib/validate.js';
import { fallbackPlan } from '../src/lib/fallback.js';
import { planItinerary } from '../src/lib/planner.js';

describe('travel time', () => {
  it('is 0 km -> 5 min', () => expect(travelMinutes(kcc, kcc)).toBe(5));
  it('rounds up to 5', () => expect(travelMinutes(kcc, airport) % 5).toBe(0));
  it('haversine ~ known distance', () => expect(haversineKm(kcc, airport)).toBeGreaterThan(4));
});

describe('opening hours', () => {
  it('weekday', () => expect(dayKey('2026-12-14')).toBe('mon'));
  it('sunday', () => expect(dayKey('2026-12-13')).toBe('sun'));
  it('fits inside hours', () => expect(isOpenFor(places[0], 'mon', 600, 60)).toBe(true));
  it('rejects overrun', () => expect(isOpenFor(places[0], 'mon', 17 * 60 + 30, 60)).toBe(false));
  it('null day is closed', () => expect(isOpenFor(places.find((p) => p.id === 'culture-sun-closed'), 'sun', 600, 60)).toBe(false));
});

describe('filter', () => {
  it('drops inactive, over-budget and closed (scenario 6: Sunday)', () => {
    const ids = filterPlaces(places, req({ date: '2026-12-13' }), kcc, kcc).map((p) => p.id);
    expect(ids).toContain('art-1');
    expect(ids).not.toContain('culture-sun-closed');
    expect(ids).not.toContain('hidden');
    expect(ids).not.toContain('pricey');
  });
  it('evening window drops daytime-closed places', () => {
    const ids = filterPlaces(places, req({ start_time: '19:00', end_time: '22:00' }), kcc, kcc).map((p) => p.id);
    expect(ids).toEqual(['club']);
  });
});

describe('validator', () => {
  const r = req();
  it('accepts a valid plan and recomputes times', () => {
    const v = validatePlan({ stops: [{ place_id: 'art-1', visit_minutes: 60, reason: 'x' }] }, r, kcc, kcc, places);
    expect(v.ok).toBe(true);
    expect(v.stops[0].arrive).toBe('14:10');
  });
  it('rejects unknown ids', () => expect(validatePlan({ stops: [{ place_id: 'nope', visit_minutes: 60, reason: '' }] }, r, kcc, kcc, places).ok).toBe(false));
  it('rejects inactive place', () => expect(validatePlan({ stops: [{ place_id: 'hidden', visit_minutes: 45, reason: '' }] }, r, kcc, kcc, places).ok).toBe(false));
  it('rejects returning late (NFR-06)', () => {
    const v = validatePlan({ stops: [{ place_id: 'art-1', visit_minutes: 90, reason: '' }, { place_id: 'memorial', visit_minutes: 120, reason: '' }] }, r, kcc, kcc, places);
    expect(v.ok).toBe(false);
    expect(v.errors.join()).toMatch(/needs to be back/);
  });
  it('rejects visit outside min/max', () => expect(validatePlan({ stops: [{ place_id: 'art-1', visit_minutes: 200, reason: '' }] }, r, kcc, kcc, places).ok).toBe(false));
  it('rejects memorial directly before nightlife', () => {
    const v = validatePlan({ stops: [{ place_id: 'memorial', visit_minutes: 60, reason: '' }, { place_id: 'club', visit_minutes: 60, reason: '' }] },
      req({ start_time: '16:00', end_time: '22:30' }), kcc, kcc, places);
    expect(v.errors.join()).toMatch(/memorial directly before nightlife/);
  });
});

describe('fallback + planner', () => {
  it('fallback plan always validates', () => {
    const r = req();
    const c = filterPlaces(places, r, kcc, kcc);
    const plan = fallbackPlan(c, r, kcc, kcc);
    expect(plan.stops.length).toBeGreaterThan(0);
    expect(validatePlan(plan, r, kcc, kcc, c).ok).toBe(true);
  });
  it('scenario 4: airport end leaves time to reach airport', async () => {
    const r = req({ start_time: '12:00', end_time: '16:00', end_point: 'airport' });
    const out = await planItinerary({ places, req: r, start: kcc, end: airport });
    expect(out.status).toBe('ok');
    expect(out.ends_at <= '15:45').toBe(true);
  });
  it('scenario 5: AI returning bad JSON falls back', async () => {
    const out = await planItinerary({ places, req: req(), start: kcc, end: kcc, ai: async () => ({ stops: [{ place_id: 'ghost', visit_minutes: 60, reason: '' }] }) });
    expect(out.source).toBe('fallback');
  });
  it('AI that throws falls back', async () => {
    const out = await planItinerary({ places, req: req(), start: kcc, end: kcc, ai: async () => { throw new Error('down'); } });
    expect(out.source).toBe('fallback');
  });
  it('a valid AI plan is used', async () => {
    const good = { title: 't', summary: 's', stops: [{ place_id: 'art-1', visit_minutes: 60, reason: 'r' }] };
    const out = await planItinerary({ places, req: req(), start: kcc, end: kcc, ai: async () => good });
    expect(out.source).toBe('ai');
  });
  it('nothing fits -> no_places_fit', async () => {
    const out = await planItinerary({ places, req: req({ start_time: '03:00', end_time: '03:30' }), start: kcc, end: kcc });
    expect(out.status).toBe('no_places_fit');
  });
});
