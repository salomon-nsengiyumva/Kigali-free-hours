import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { imageType } from '../src/admin.js';
import { places, kcc, req } from './fixtures.js';

const airport = { id: 'airport', name: 'Airport', lat: -1.9686, lng: 30.1395, type: 'airport' };
const dir = mkdtempSync(join(tmpdir(), 'kfh-up-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const PW = 'correct horse';
const weather = async () => ({ rain_probability: null, rain_likely: null });
const mk = (o = {}) => {
  const db = openDb(':memory:');
  db.seedPlaces(places.map((p) => ({ closed_note: '', ...p, image_url: null })));
  return { db, app: createApp({ places, startPoints: [kcc, airport], db, weather, adminPassword: PW, uploadDir: dir, ...o }) };
};
const auth = (r) => r.set('x-admin-password', PW);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 1)]);

describe('admin access', () => {
  it('is switched off without ADMIN_PASSWORD', async () => {
    const { app } = mk({ adminPassword: undefined });
    expect((await request(app).get('/api/admin/places').set('x-admin-password', 'x')).status).toBe(503);
  });
  it('rejects a missing or wrong password and accepts the right one', async () => {
    const { app } = mk();
    expect((await request(app).get('/api/admin/places')).status).toBe(401);
    expect((await request(app).get('/api/admin/places').set('x-admin-password', 'nope')).status).toBe(401);
    expect((await auth(request(app).post('/api/admin/login'))).status).toBe(200);
  });
  it('locks out after too many wrong passwords', async () => {
    const { app } = mk();
    let last;
    for (let i = 0; i < 22; i++) last = await request(app).get('/api/admin/places').set('x-admin-password', 'bad');
    expect(last.status).toBe(429);
    expect((await auth(request(app).get('/api/admin/places'))).status).toBe(429); // still locked for this client
  });
});

describe('admin places', () => {
  it('verifies a place and the planner starts using it', async () => {
    const { app, db } = mk();
    db.upsertPlace({ ...db.getPlace('art-1'), active: false, verified_at: null });
    const before = (await request(app).post('/api/itineraries').send(req({ interests: ['art'], exclude: ['art-2'] }))).body;
    expect(before.stops?.map((s) => s.place_id) ?? []).not.toContain('art-1');
    const p = { ...db.getPlace('art-1'), active: true, verified_at: '2026-12-05', spend_verified: true, phone: '+250788111222' };
    const res = await auth(request(app).put('/api/admin/places/art-1').send(p));
    expect(res.status).toBe(200);
    const after = (await request(app).post('/api/itineraries').send(req({ interests: ['art'], exclude: ['art-2'] }))).body;
    const stop = after.stops.find((s) => s.place_id === 'art-1');
    expect(stop.verified_at).toBe('2026-12-05');
    expect(stop.phone).toBe('+250788111222');
  });
  it('refuses invalid edits: active without a verified date, bad phone, unknown place', async () => {
    const { app, db } = mk();
    const p = db.getPlace('art-1');
    expect((await auth(request(app).put('/api/admin/places/art-1').send({ ...p, active: true, verified_at: null }))).status).toBe(400);
    expect((await auth(request(app).put('/api/admin/places/art-1').send({ ...p, phone: '0788' }))).status).toBe(400);
    expect((await auth(request(app).put('/api/admin/places/nope').send({ ...p, id: 'nope' }))).status).toBe(404);
  });
  it('creates a place once and refuses a duplicate id', async () => {
    const { app, db } = mk();
    const p = { ...db.getPlace('art-1'), id: 'new-gallery', name: 'New Gallery' };
    expect((await auth(request(app).post('/api/admin/places').send(p))).status).toBe(201);
    expect((await auth(request(app).post('/api/admin/places').send(p))).status).toBe(409);
  });
  it('exports every place as JSON', async () => {
    const { app } = mk();
    const res = await auth(request(app).get('/api/admin/places/export'));
    expect(res.headers['content-disposition']).toMatch(/places\.json/);
    expect(res.body.length).toBe(places.length);
  });
  it('seeding never overwrites an edited place', () => {
    const { db } = mk();
    db.upsertPlace({ ...db.getPlace('art-1'), name: 'Renamed' });
    db.seedPlaces(places);
    expect(db.getPlace('art-1').name).toBe('Renamed');
  });
  it('INCLUDE_UNVERIFIED switch activates places in memory only', async () => {
    const { app, db } = mk({ includeUnverified: true });
    expect(db.getPlace('hidden').active).toBe(false);
    const list = (await request(app).get('/api/places')).body.map((p) => p.id);
    expect(list).toContain('hidden');
  });
});

describe('photo upload', () => {
  it('recognises image types by their first bytes', () => {
    expect(imageType(PNG)).toBe('png');
    expect(imageType(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(50)]))).toBe('jpg');
    expect(imageType(Buffer.from('<svg onload=alert(1)></svg>'.padEnd(60, ' ')))).toBeNull();
  });
  it('saves a PNG, sets image_url and serves it', async () => {
    const { app } = mk();
    const res = await auth(request(app).post('/api/admin/places/art-1/photo').send({ data: PNG.toString('base64') }));
    expect(res.status).toBe(200);
    expect(res.body.image_url).toMatch(/^\/uploads\/art-1\.png\?v=/);
    expect(existsSync(join(dir, 'art-1.png'))).toBe(true);
    const got = await request(app).get('/uploads/art-1.png');
    expect(got.status).toBe(200);
    expect(got.headers['content-type']).toMatch(/image\/png/);
    expect(got.headers['x-content-type-options']).toBe('nosniff');
  });
  it('refuses non-images, even when named .png', async () => {
    const { app } = mk();
    const html = Buffer.from('<html><script>alert(1)</script></html>'.padEnd(150, ' ')).toString('base64');
    expect((await auth(request(app).post('/api/admin/places/art-1/photo').send({ data: html }))).status).toBe(400);
  });
  it('does not let path tricks reach other files', async () => {
    const { app } = mk();
    expect((await request(app).get('/uploads/..%2f..%2fpackage.json')).status).not.toBe(200);
  });
});

describe('events', () => {
  const ev = (o = {}) => ({ title: 'Jazz night', category: 'music', venue: 'Kigali Serena', date: '2026-12-05', start_time: '19:00', end_time: '22:00', price_rwf: 10000, url: 'https://example.com/jazz', description: 'Live jazz.', active: true, ...o });
  it('admin creates, edits and deletes events', async () => {
    const { app } = mk();
    const made = await auth(request(app).post('/api/admin/events').send(ev()));
    expect(made.status).toBe(200);
    expect(made.body.id).toMatch(/^ev-/);
    const upd = await auth(request(app).put(`/api/admin/events/${made.body.id}`).send(ev({ title: 'Jazz night 2' })));
    expect(upd.body.title).toBe('Jazz night 2');
    expect((await auth(request(app).delete(`/api/admin/events/${made.body.id}`))).status).toBe(200);
    expect((await auth(request(app).delete(`/api/admin/events/${made.body.id}`))).status).toBe(404);
  });
  it('rejects unsafe or invalid events', async () => {
    const { app } = mk();
    expect((await auth(request(app).post('/api/admin/events').send(ev({ url: 'javascript:alert(1)' })))).status).toBe(400);
    expect((await auth(request(app).post('/api/admin/events').send(ev({ date: '5 Dec' })))).status).toBe(400);
    expect((await auth(request(app).post('/api/admin/events').send(ev({ category: 'war' })))).status).toBe(400);
  });
  it('public feed shows only active events in the date range, soonest first', async () => {
    const { app } = mk();
    for (const e of [ev({ title: 'Later', date: '2026-12-09' }), ev({ title: 'Soon', date: '2026-12-04' }), ev({ title: 'Hidden', date: '2026-12-05', active: false }), ev({ title: 'Far', date: '2027-03-01' }), ev({ title: 'Past', date: '2026-11-01' })])
      await auth(request(app).post('/api/admin/events').send(e));
    const res = await request(app).get('/api/events?from=2026-12-03&days=14');
    expect(res.body.map((e) => e.title)).toEqual(['Soon', 'Later']);
    expect((await request(app).get('/api/events?from=2026-12-03&days=999')).body.length).toBe(2);
  });
});

describe('layover mode', () => {
  const lay = (o = {}) => req({ end_point: 'airport', start_time: '10:00', end_time: '14:30', interests: ['art'], layover: { flight_time: '18:00', buffer_min: 180 }, ...o });
  it('plans and returns to the airport before the buffer', async () => {
    const { app } = mk();
    const res = await request(app).post('/api/itineraries').send(lay());
    expect(res.status).toBe(201);
    expect(res.body.request.layover.flight_time).toBe('18:00');
    expect(res.body.ends_at <= '14:15').toBe(true);
  });
  it('refuses a plan that would cut into the airport buffer', async () => {
    const { app } = mk();
    const res = await request(app).post('/api/itineraries').send(lay({ end_time: '16:00' }));
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/at least 180 minutes before your flight/);
  });
  it('must end at the airport and uses sensible buffer limits', async () => {
    const { app } = mk();
    expect((await request(app).post('/api/itineraries').send(lay({ end_point: 'kcc' }))).status).toBe(400);
    expect((await request(app).post('/api/itineraries').send(lay({ layover: { flight_time: '18:00', buffer_min: 10 } }))).status).toBe(400);
  });
});
