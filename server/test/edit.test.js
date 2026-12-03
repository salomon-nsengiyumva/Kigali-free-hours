import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { editPlan, planItinerary } from '../src/lib/planner.js';
import { editRequest, placeSchema } from '../src/lib/schemas.js';
import { places, kcc, req } from './fixtures.js';

const mk = () => createApp({ places, startPoints: [kcc], db: openDb(':memory:'), weather: async () => ({ rain_probability: null, rain_likely: null }) });
const wide = req({ start_time: '10:00', end_time: '16:00', budget_rwf: 100000, interests: ['art', 'culture', 'food'], pace: 'active' });

describe('editing a plan', () => {
  it('validates the edit body', () => {
    expect(editRequest.safeParse({ action: 'remove', place_id: 'art-1' }).success).toBe(true);
    expect(editRequest.safeParse({ action: 'move', place_id: 'art-1', direction: 'up' }).success).toBe(true);
    expect(editRequest.safeParse({ action: 'move', place_id: 'art-1' }).success).toBe(false);
    expect(editRequest.safeParse({ action: 'burn', place_id: 'art-1' }).success).toBe(false);
  });

  it('removes a stop and recomputes the plan', async () => {
    const app = mk();
    const a = (await request(app).post('/api/itineraries').send(wide)).body;
    expect(a.stops.length).toBeGreaterThan(1);
    const gone = a.stops[0].place_id;
    const res = await request(app).post(`/api/itineraries/${a.id}/edit`).send({ action: 'remove', place_id: gone });
    expect(res.status).toBe(201);
    expect(res.body.id).not.toBe(a.id);
    expect(res.body.stops.map((s) => s.place_id)).not.toContain(gone);
    expect(res.body.stops.length).toBe(a.stops.length - 1);
  });

  it('refuses to remove the last stop', async () => {
    const app = mk();
    const a = (await request(app).post('/api/itineraries').send(req({ pace: 'relaxed', interests: ['art'], start_time: '14:00', end_time: '15:30' }))).body;
    if (a.stops.length === 1) {
      const res = await request(app).post(`/api/itineraries/${a.id}/edit`).send({ action: 'remove', place_id: a.stops[0].place_id });
      expect(res.body.status).toBe('cannot_edit');
    }
  });

  it('moves a stop down and swaps the order', () => {
    const start = kcc;
    const stops = [{ place_id: 'art-1', visit_minutes: 45, reason: '' }, { place_id: 'art-2', visit_minutes: 45, reason: '' }];
    const out = editPlan({ places, req: req({ start_time: '10:00', end_time: '17:00' }), start, end: kcc, stops, edit: { action: 'move', place_id: 'art-1', direction: 'down' } });
    expect(out.plan.stops.map((s) => s.place_id)).toEqual(['art-2', 'art-1']);
    const edge = editPlan({ places, req: req(), start, end: kcc, stops, edit: { action: 'move', place_id: 'art-2', direction: 'down' } });
    expect(edge.error).toMatch(/cannot move/);
  });

  it('adds a place and updates spend', () => {
    const stops = [{ place_id: 'art-1', visit_minutes: 45, reason: '' }];
    const r = req({ start_time: '10:00', end_time: '17:00', budget_rwf: 100000 });
    const out = editPlan({ places, req: r, start: kcc, end: kcc, stops, edit: { action: 'add', place_id: 'veg-cafe' } });
    expect(out.plan.stops.map((s) => s.place_id)).toEqual(['art-1', 'veg-cafe']);
    expect(out.total_spend_max_rwf).toBe(9000);
  });

  it('refuses an add that breaks the budget, hours or duplicates', () => {
    const stops = [{ place_id: 'art-1', visit_minutes: 45, reason: '' }];
    const r = req({ start_time: '10:00', end_time: '17:00', budget_rwf: 1000 });
    const over = editPlan({ places, req: r, start: kcc, end: kcc, stops, edit: { action: 'add', place_id: 'pricey' } });
    expect(over.error).toMatch(/^Fancy does not fit your day.*budget/);
    expect(editPlan({ places, req: r, start: kcc, end: kcc, stops, edit: { action: 'add', place_id: 'art-1' } }).error).toMatch(/already/);
    expect(editPlan({ places, req: r, start: kcc, end: kcc, stops, edit: { action: 'add', place_id: 'hidden' } }).error).toMatch(/not available/);
  });

  it('returns cannot_edit over HTTP and 404 for an unknown plan', async () => {
    const app = mk();
    const a = (await request(app).post('/api/itineraries').send(req({ budget_rwf: 1000, interests: ['art'] }))).body;
    const res = await request(app).post(`/api/itineraries/${a.id}/edit`).send({ action: 'add', place_id: 'pricey' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cannot_edit');
    expect((await request(app).post('/api/itineraries/zzzz/edit').send({ action: 'add', place_id: 'art-1' })).status).toBe(404);
    expect((await request(app).post(`/api/itineraries/${a.id}/edit`).send({ action: 'nope' })).status).toBe(400);
  });
});

describe('photos and maps links', () => {
  it('stops carry image_url and google_maps_url from the dataset', async () => {
    const withPhoto = places.map((p) => (p.id === 'art-1' ? { ...p, image_url: '/photos/art-1.jpg', google_maps_url: 'https://maps.app.goo.gl/abc' } : p));
    const out = await planItinerary({ places: withPhoto, req: req({ interests: ['art'] }), start: kcc, end: kcc });
    const s = out.stops.find((x) => x.place_id === 'art-1');
    expect(s.image_url).toBe('/photos/art-1.jpg');
    expect(s.google_maps_url).toBe('https://maps.app.goo.gl/abc');
    expect(out.stops.find((x) => x.place_id !== 'art-1').image_url).toBeNull();
  });
  it('only allows https or /photos/ image links', () => {
    const base = { id: 'x', name: 'X', category: 'art', tags: [], description: 'd', neighborhood: '', lat: -1.95, lng: 30.09, visit_min: 30, visit_max: 60, price_rwf: 0, budget_level: 'free',
      spend_min_rwf: 0, spend_max_rwf: 0, spend_note: '', spend_verified: false, indoor: true, suits: ['solo'], opening_hours: { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null },
      closed_note: '', booking_needed: false, sensitive_site: false, tip: '', phrase_rw: '', phrase_en: '', verified_at: null, active: false };
    expect(placeSchema.safeParse({ ...base, image_url: 'https://example.com/a.jpg' }).success).toBe(true);
    expect(placeSchema.safeParse({ ...base, image_url: '/photos/x.jpg' }).success).toBe(true);
    expect(placeSchema.safeParse({ ...base, image_url: 'javascript:alert(1)' }).success).toBe(false);
    expect(placeSchema.safeParse({ ...base, image_url: null, google_maps_url: 'http://insecure.example' }).success).toBe(false);
  });
});

describe('entertainment interest', () => {
  it('every category in the dataset can be chosen as an interest and is scored', async () => {
    const { INTEREST_CATEGORY } = await import('../src/lib/filter.js');
    const { planRequest } = await import('../src/lib/schemas.js');
    const { readFileSync } = await import('node:fs');
    const data = JSON.parse(readFileSync(new URL('../data/places.json', import.meta.url)));
    for (const c of new Set(data.map((p) => p.category))) {
      expect(INTEREST_CATEGORY[c], c).toBe(c);
      expect(planRequest.safeParse({ ...req({ interests: [c] }) }).success, c).toBe(true);
    }
  });
  it('an entertainment interest ranks entertainment places first', async () => {
    const fun = { ...places[0], id: 'fun-1', name: 'Fun One', category: 'entertainment', lat: -1.955, lng: 30.095, visit_min: 60, visit_max: 90 };
    const out = await planItinerary({ places: [...places, fun], req: req({ interests: ['entertainment'] }), start: kcc, end: kcc });
    expect(out.stops[0].place_id).toBe('fun-1');
  });
});

import { buildUserMessage } from '../src/lib/ai.js';
describe('batch 1: contact fields, people and language', () => {
  const base = { id: 'x', name: 'X', category: 'food', tags: [], description: 'd', neighborhood: '', lat: -1.95, lng: 30.09, visit_min: 30, visit_max: 60, price_rwf: 0, budget_level: 'free',
    spend_min_rwf: 0, spend_max_rwf: 0, spend_note: '', spend_verified: false, indoor: true, suits: ['solo'], opening_hours: { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null },
    closed_note: '', booking_needed: false, sensitive_site: false, tip: '', phrase_rw: '', phrase_en: '', image_url: null, verified_at: null, active: false };
  it('accepts valid contact details and rejects unsafe ones', () => {
    expect(placeSchema.safeParse({ ...base, phone: '+250788123456', whatsapp: '250788123456', order_url: 'https://example.com/menu' }).success).toBe(true);
    expect(placeSchema.safeParse({ ...base, phone: '0788123456' }).success).toBe(false);
    expect(placeSchema.safeParse({ ...base, whatsapp: '+250788123456' }).success).toBe(false);
    expect(placeSchema.safeParse({ ...base, order_url: 'javascript:alert(1)' }).success).toBe(false);
  });
  it('people and lang have safe defaults and limits', async () => {
    const { planRequest } = await import('../src/lib/schemas.js');
    const ok = planRequest.parse(req());
    expect(ok.people).toBe(1);
    expect(ok.lang).toBe('en');
    expect(planRequest.safeParse(req({ people: 0 })).success).toBe(false);
    expect(planRequest.safeParse(req({ people: 21 })).success).toBe(false);
    expect(planRequest.safeParse(req({ lang: 'xx' })).success).toBe(false);
    expect(planRequest.safeParse(req({ lang: 'fr', people: 4 })).success).toBe(true);
  });
  it('stops carry verified_at and contact fields', async () => {
    const withContact = places.map((p) => (p.id === 'art-1' ? { ...p, phone: '+250788000000', whatsapp: '250788000000', order_url: 'https://example.com/m' } : p));
    const out = await planItinerary({ places: withContact, req: req({ interests: ['art'] }), start: kcc, end: kcc });
    const s = out.stops.find((x) => x.place_id === 'art-1');
    expect(s.phone).toBe('+250788000000');
    expect(s.whatsapp).toBe('250788000000');
    expect(s.verified_at).toBe('2026-12-01');
  });
  it('the AI message asks for the visitor language and group size', () => {
    const msg = buildUserMessage({ candidates: [], req: req({ lang: 'fr', people: 4 }), start: kcc, end: kcc, weather: null });
    expect(msg).toMatch(/French/);
    expect(msg).toMatch(/Group size: 4/);
    expect(buildUserMessage({ candidates: [], req: req(), start: kcc, end: kcc, weather: null })).not.toMatch(/French/);
  });
});
