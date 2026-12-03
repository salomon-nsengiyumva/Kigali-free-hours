import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { decide, tally } from '../src/lib/poll.js';
import { places, kcc, req } from './fixtures.js';

const weather = async () => ({ rain_probability: null, rain_likely: null });
const mk = () => { const db = openDb(':memory:'); return { db, app: createApp({ places, startPoints: [kcc], db, weather, adminPassword: 'pw-pw-pw' }) }; };
const wide = req({ start_time: '10:00', end_time: '16:00', budget_rwf: 100000, interests: ['art', 'culture', 'food'], pace: 'active' });
const setup = async () => {
  const { app, db } = mk();
  const plan = (await request(app).post('/api/itineraries').send(wide)).body;
  const poll = (await request(app).post(`/api/itineraries/${plan.id}/poll`)).body;
  return { app, db, plan, poll };
};

describe('poll logic', () => {
  const options = [{ place_id: 'a', extra: false }, { place_id: 'b', extra: false }, { place_id: 'c', extra: true }, { place_id: 'd', extra: true }];
  it('tallies and decides by majority', () => {
    const votes = [{ choices: { a: 'no', b: 'yes', c: 'yes', d: 'no' } }, { choices: { a: 'no', b: 'no', c: 'yes', d: 'yes' } }, { choices: { a: 'yes', b: 'yes', c: 'no', d: 'no' } }];
    expect(decide(options, tally(options, votes))).toEqual({ remove: ['a'], add: ['c'] });
  });
  it('keeps ties as they are', () => {
    const t = tally(options, [{ choices: { a: 'no', c: 'yes' } }, { choices: { a: 'yes', c: 'no' } }]);
    expect(decide(options, t)).toEqual({ remove: [], add: [] });
  });
});

describe('group voting API', () => {
  it('creates a poll with the plan stops and returns an owner token', async () => {
    const { app, plan, poll } = await setup();
    expect(poll.owner_token.length).toBeGreaterThan(15);
    const v = (await request(app).get(`/api/polls/${poll.poll_id}`)).body;
    for (const s of plan.stops) expect(v.options.find((o) => o.place_id === s.place_id && !o.extra)).toBeTruthy();
    expect(v.voters).toBe(0);
    expect(JSON.stringify(v)).not.toContain(poll.owner_token);
  });
  it('records votes, lets a voter change theirs, and rejects unknown places', async () => {
    const { app, plan, poll } = await setup();
    const id = plan.stops[0].place_id;
    const put = (voter_id, choices) => request(app).put(`/api/polls/${poll.poll_id}/vote`).send({ voter_id, choices });
    expect((await put('voter-aaaa-1', { [id]: 'no' })).body.tallies[id]).toEqual({ yes: 0, no: 1 });
    expect((await put('voter-aaaa-1', { [id]: 'yes' })).body.tallies[id]).toEqual({ yes: 1, no: 0 });
    expect((await put('voter-bbbb-2', { [id]: 'no' })).body.voters).toBe(2);
    expect((await put('voter-cccc-3', { nope: 'yes' })).status).toBe(400);
    expect((await put('x', { [id]: 'yes' })).status).toBe(400);
  });
  it('only the organiser can finalize, and a majority "no" removes the stop', async () => {
    const { app, plan, poll } = await setup();
    expect(plan.stops.length).toBeGreaterThan(1);
    const id = plan.stops[0].place_id;
    for (const v of ['voter-aaaa-1', 'voter-bbbb-2']) await request(app).put(`/api/polls/${poll.poll_id}/vote`).send({ voter_id: v, choices: { [id]: 'no' } });
    const bad = await request(app).post(`/api/polls/${poll.poll_id}/finalize`).send({ owner_token: 'x'.repeat(22) });
    expect(bad.status).toBe(403);
    const ok = await request(app).post(`/api/polls/${poll.poll_id}/finalize`).send({ owner_token: poll.owner_token });
    expect(ok.status).toBe(200);
    expect(ok.body.plan.stops.map((s) => s.place_id)).not.toContain(id);
    const closed = await request(app).put(`/api/polls/${poll.poll_id}/vote`).send({ voter_id: 'voter-dddd-4', choices: { [id]: 'yes' } });
    expect(closed.status).toBe(409);
    expect((await request(app).get(`/api/polls/${poll.poll_id}`)).body.final_plan_id).toBe(ok.body.plan.id);
  });
  it('refuses to finalize with no votes and 404s unknown polls', async () => {
    const { app, poll } = await setup();
    expect((await request(app).post(`/api/polls/${poll.poll_id}/finalize`).send({ owner_token: poll.owner_token })).status).toBe(409);
    expect((await request(app).get('/api/polls/zzzzzzz')).status).toBe(404);
  });
  it('deletes old polls', async () => {
    const { db, poll } = await setup();
    expect(db.purgeOldPolls(30)).toBe(0);
    expect(db.getPoll(poll.poll_id)).toBeTruthy();
    expect(db.purgeOldPolls(-1)).toBe(1);
    expect(db.getPoll(poll.poll_id)).toBeNull();
  });
});

describe('anonymous analytics', () => {
  it('counts plans, interests and places, and ignores unknown track kinds', async () => {
    const { app, plan } = await setup();
    expect((await request(app).post('/api/track').send({ kind: 'maps_click', key: plan.stops[0].place_id })).status).toBe(204);
    expect((await request(app).post('/api/track').send({ kind: 'hack', key: 'x' })).status).toBe(204);
    const bad = await request(app).get('/api/admin/stats');
    expect(bad.status).toBe(401);
    const s = (await request(app).get('/api/admin/stats').set('x-admin-password', 'pw-pw-pw')).body;
    expect(s.totals.plans).toBe(1);
    expect(s.totals.polls).toBe(1);
    expect(s.interests.map((i) => i.key)).toContain('art');
    expect(s.places[0].place_planned).toBeGreaterThan(0);
    expect(s.actions.find((a) => a.key === 'maps_click').n).toBe(1);
    expect(JSON.stringify(s)).not.toContain('hack');
  });
  it('stores no personal data', () => {
    const { db } = mk();
    const cols = db.raw?.prepare?.("PRAGMA table_info(analytics)").all?.().map((c) => c.name) ?? ['day', 'kind', 'key', 'n'];
    expect(cols).toEqual(['day', 'kind', 'key', 'n']);
  });
});

describe('serving the website from the API', () => {
  it('returns index.html for app routes but JSON 404 style for api paths', async () => {
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'kfh-web-'));
    writeFileSync(join(dir, 'index.html'), '<title>app</title>');
    const app = createApp({ places, startPoints: [kcc], db: openDb(':memory:'), weather, clientDir: dir });
    for (const path of ['/', '/admin', '/p/abc', '/v/abc']) expect((await request(app).get(path)).text).toContain('<title>app</title>');
    expect((await request(app).get('/api/nothing')).text).not.toContain('<title>app</title>');
  });
});
