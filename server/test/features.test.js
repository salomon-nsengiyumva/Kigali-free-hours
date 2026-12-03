import { describe, it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { places, kcc, req } from './fixtures.js';
import { visitFor, scheduleStop, busyBlocks, PACE } from '../src/lib/agenda.js';
import { filterPlaces, scorePlaces } from '../src/lib/filter.js';
import { validatePlan } from '../src/lib/validate.js';
import { fallbackPlan } from '../src/lib/fallback.js';
import { planItinerary, swapStop } from '../src/lib/planner.js';
import { rideFares } from '../src/lib/fare.js';
import { parseRain, rainForecast } from '../src/lib/weather.js';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { toMin } from '../src/lib/time.js';

const P = (id) => places.find((p) => p.id === id);

describe('budget', () => {
  it('filter drops places whose minimum spend is over the budget', () => {
    expect(filterPlaces(places, req({ budget_rwf: 3000, interests: ['food'] }), kcc, kcc).map((p) => p.id)).not.toContain('veg-cafe');
    expect(filterPlaces(places, req({ budget_rwf: 6000, interests: ['food'] }), kcc, kcc).map((p) => p.id)).toContain('veg-cafe');
  });
  it('validator rejects a plan whose minimum spend is over the budget', () => {
    const v = validatePlan({ stops: [{ place_id: 'veg-cafe', visit_minutes: 30, reason: '' }, { place_id: 'plain-cafe', visit_minutes: 30, reason: '' }] }, req({ budget_rwf: 8000 }), kcc, kcc, places);
    expect(v.errors.join()).toMatch(/over the budget/);
  });
  it('reports spend range and ride totals', () => {
    const v = validatePlan({ stops: [{ place_id: 'veg-cafe', visit_minutes: 30, reason: '' }] }, req(), kcc, kcc, places);
    expect(v.ok).toBe(true);
    expect([v.total_spend_min_rwf, v.total_spend_max_rwf]).toEqual([5000, 9000]);
    expect(v.rides_moto_rwf).toBeGreaterThan(0);
    expect(v.stops[0].ride_taxi_rwf).toBeGreaterThan(v.stops[0].ride_moto_rwf);
  });
  it('fallback never exceeds the budget', () => {
    const r = req({ budget_rwf: 6000, interests: ['food', 'art'] });
    const c = filterPlaces(places, r, kcc, kcc);
    const plan = fallbackPlan(c, r, kcc, kcc);
    const v = validatePlan(plan, r, kcc, kcc, c);
    expect(v.ok).toBe(true);
    expect(v.total_spend_min_rwf).toBeLessThanOrEqual(6000);
  });
});

describe('pace', () => {
  it('relaxed stays longer than active', () => {
    const p = P('art-1');
    expect(visitFor(p, 'relaxed')).toBeGreaterThan(visitFor(p, 'balanced'));
    expect(visitFor(p, 'balanced')).toBeGreaterThanOrEqual(visitFor(p, 'active'));
    expect(visitFor(p, 'active')).toBe(p.visit_min);
  });
  it('fallback respects the max stops for the pace', () => {
    const r = req({ pace: 'relaxed', start_time: '09:00', end_time: '17:00', budget_rwf: 100000, interests: ['art', 'culture', 'food', 'nature'] });
    const c = filterPlaces(places, r, kcc, kcc);
    expect(fallbackPlan(c, r, kcc, kcc).stops.length).toBeLessThanOrEqual(PACE.relaxed.maxStops);
  });
  it('validator rejects too many stops for a relaxed pace', () => {
    const stops = ['art-1', 'art-2', 'veg-cafe', 'park'].map((id) => ({ place_id: id, visit_minutes: P(id).visit_min, reason: '' }));
    expect(validatePlan({ stops }, req({ pace: 'relaxed', start_time: '09:00', end_time: '17:00', budget_rwf: 50000 }), kcc, kcc, places).errors.join()).toMatch(/more than 3 stops/);
  });
});

describe('agenda scoring', () => {
  const score = (r, id, ctx) => scorePlaces(places, r, kcc, ctx).find((s) => s.place.id === id).score;
  it('family is scored below solo for adult venues', () => {
    expect(score(req({ who: 'family', interests: ['nightlife'] }), 'club')).toBeLessThan(score(req({ who: 'solo', interests: ['nightlife'] }), 'club'));
  });
  it('vegetarian need ranks the vegetarian-friendly cafe first', () => {
    const r = req({ food: 'vegetarian', interests: ['food'] });
    const order = scorePlaces(places.filter((p) => p.category === 'food' && p.id !== 'pricey'), r, kcc).map((s) => s.place.id);
    expect(order[0]).toBe('veg-cafe');
  });
  it('rain pushes outdoor places below indoor ones', () => {
    const r = req({ interests: ['culture', 'nature'] });
    const dry = scorePlaces([P('park'), P('museum-in')], r, kcc).map((s) => s.place.id);
    const wet = scorePlaces([P('park'), P('museum-in')], r, kcc, { rainLikely: true }).map((s) => s.place.id);
    expect(dry[0]).toBe('park');
    expect(wet[0]).toBe('museum-in');
  });
});

describe('fixed obligations', () => {
  const busy = [{ start_time: '14:30', end_time: '15:30' }];
  it('scheduleStop shifts a collision to after the obligation', () => {
    const s = scheduleStop({ cur: toMin('14:00'), pos: kcc, place: P('art-1'), visit: 60, start: kcc, blocks: busyBlocks({ busy }) });
    expect(s.shifted).toBe(true);
    expect(s.arrive).toBeGreaterThanOrEqual(toMin('15:30'));
  });
  it('fallback plans never overlap the obligation', () => {
    const r = req({ busy, start_time: '14:00', end_time: '18:00' });
    const c = filterPlaces(places, r, kcc, kcc);
    const v = validatePlan(fallbackPlan(c, r, kcc, kcc), r, kcc, kcc, c);
    expect(v.ok).toBe(true);
    for (const s of v.stops) expect(toMin(s.leave) <= toMin('14:30') || toMin(s.arrive) >= toMin('15:30')).toBe(true);
  });
  it('API rejects an obligation outside the window', async () => {
    const app = createApp({ places, startPoints: [kcc], db: openDb(':memory:'), weather: async () => ({}) });
    const res = await request(app).post('/api/itineraries').send(req({ busy: [{ start_time: '12:00', end_time: '13:00' }] }));
    expect(res.status).toBe(400);
  });
});

describe('ride fares', () => {
  it('rounds to 100 and grows with distance', () => {
    const near = rideFares(kcc, { lat: -1.954, lng: 30.093 });
    const far = rideFares(kcc, { lat: -1.9686, lng: 30.1395 });
    expect(near.moto % 100).toBe(0);
    expect(far.moto).toBeGreaterThan(near.moto);
    expect(far.taxi).toBeGreaterThan(far.moto);
  });
});

describe('weather', () => {
  const data = { hourly: { time: ['2026-12-11T13:00', '2026-12-11T14:00', '2026-12-11T15:00', '2026-12-11T20:00'], precipitation_probability: [10, 20, 70, 95] } };
  it('takes the max probability inside the window only', () => expect(parseRain(data, toMin('14:00'), toMin('17:00'))).toBe(70));
  it('flags rain at 50% or more', async () => {
    const f = async () => ({ ok: true, json: async () => data });
    expect(await rainForecast({ date: '2026-12-11', startMin: 840, endMin: 1020, fetchImpl: f })).toEqual({ rain_probability: 70, rain_likely: true });
  });
  it('returns unknown when the forecast fails', async () => {
    const f = async () => { throw new Error('offline'); };
    expect(await rainForecast({ date: '2026-12-11', startMin: 840, endMin: 1020, fetchImpl: f })).toEqual({ rain_probability: null, rain_likely: null });
  });
  it('planner prefers indoor places when rain is likely', async () => {
    const r = req({ interests: ['culture', 'nature'], start_time: '09:00', end_time: '12:00' });
    const out = await planItinerary({ places, req: r, start: kcc, end: kcc, weather: { rain_probability: 80, rain_likely: true } });
    expect(out.stops[0].indoor).toBe(true);
    expect(out.weather.rain_likely).toBe(true);
  });
});

describe('swap, regenerate and exclude', () => {
  const mk = () => createApp({ places, startPoints: [kcc], db: openDb(':memory:'), weather: async () => ({ rain_probability: null, rain_likely: null }) });
  it('exclude removes places from a new plan (regenerate)', async () => {
    const app = mk();
    const a = (await request(app).post('/api/itineraries').send(req())).body;
    const ids = a.stops.map((s) => s.place_id);
    const b = (await request(app).post('/api/itineraries').send(req({ exclude: ids }))).body;
    expect(b.stops.every((s) => !ids.includes(s.place_id))).toBe(true);
  });
  it('swap replaces one stop with a valid alternative and saves a new plan', async () => {
    const app = mk();
    const a = (await request(app).post('/api/itineraries').send(req({ interests: ['art'] }))).body;
    const target = a.stops[0].place_id;
    const res = await request(app).post(`/api/itineraries/${a.id}/swap`).send({ place_id: target });
    expect(res.status).toBe(201);
    expect(res.body.id).not.toBe(a.id);
    expect(res.body.stops.length).toBe(a.stops.length);
    expect(res.body.stops.map((s) => s.place_id)).not.toContain(target);
  });
  it('swap errors', async () => {
    const app = mk();
    const a = (await request(app).post('/api/itineraries').send(req())).body;
    expect((await request(app).post(`/api/itineraries/${a.id}/swap`).send({ place_id: 'nope' })).status).toBe(400);
    expect((await request(app).post('/api/itineraries/zzzz/swap').send({ place_id: 'art-1' })).status).toBe(404);
  });
  it('swapStop returns null when nothing else fits', () => {
    const only = places.filter((p) => p.id === 'art-1');
    expect(swapStop({ places: only, req: req(), start: kcc, end: kcc, stops: [{ place_id: 'art-1', visit_minutes: 60, reason: '' }], index: 0 })).toBeNull();
  });
});

describe('database', () => {
  it('adds the meta column to an older database file', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'kfh-')), 'old.db');
    const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
    const old = new DatabaseSync(file);
    old.exec('CREATE TABLE itineraries (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, request TEXT NOT NULL, stops TEXT NOT NULL, title TEXT, summary TEXT, source TEXT NOT NULL, total_cost_rwf INTEGER NOT NULL, ends_at TEXT NOT NULL)');
    old.close();
    const db = openDb(file);
    const id = db.save({ stops: [], source: 'fallback', total_spend_min_rwf: 1, total_spend_max_rwf: 2, rides_moto_rwf: 3, return_leg: {}, ends_at: '16:00', plan: { title: 't', summary: 's' } }, req());
    expect(db.get(id).total_spend_max_rwf).toBe(2);
  });
});

describe('request schema defaults', () => {
  it('fills in agenda defaults', async () => {
    const app = createApp({ places, startPoints: [kcc], db: openDb(':memory:'), weather: async () => ({}) });
    const { who, pace, food, busy, exclude, ...min } = req();
    const res = await request(app).post('/api/itineraries').send(min);
    expect(res.status).toBe(201);
    expect(res.body.request).toMatchObject({ who: 'solo', pace: 'balanced', food: 'none', busy: [], exclude: [] });
  });
  it('rejects the old budget field', async () => {
    const app = createApp({ places, startPoints: [kcc], db: openDb(':memory:'), weather: async () => ({}) });
    const { budget_rwf, ...rest } = req();
    expect((await request(app).post('/api/itineraries').send({ ...rest, budget: 'low' })).status).toBe(400);
  });
});
