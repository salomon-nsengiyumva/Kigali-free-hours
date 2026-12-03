import express from 'express';
import { adminRouter } from './admin.js';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { finalizePlan, pickExtras, tally } from './lib/poll.js';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { editRequest, finalizeRequest, planRequest, swapRequest, trackRequest, voteRequest } from './lib/schemas.js';
import { editPlan, planItinerary, swapStop, windowMinutes } from './lib/planner.js';
import { rainForecast } from './lib/weather.js';
import { toMin } from './lib/time.js';

export function createApp({ places: seedPlaces = [], startPoints, db, ai, weather = rainForecast, corsOrigin, adminPassword, uploadDir = './uploads', includeUnverified = false, clientDir }) {
  const app = express();
  const cache = new Map(); // NFR-08: identical requests reuse the same plan for 10 minutes
  const TTL = 10 * 60_000;
  const weatherCache = new Map();
  app.use(cors(corsOrigin ? { origin: corsOrigin } : undefined));
  // Places come from the database once it has been seeded (so the admin page can edit them); tests pass a plain list.
  const currentPlaces = () => {
    const list = db.placeCount?.() > 0 ? db.listPlaces() : seedPlaces;
    return includeUnverified ? list.map((p) => ({ ...p, active: true })) : list;
  };
  // Admin API and uploaded photos. Mounted before the small global JSON limit because photo uploads are larger.
  app.use('/api/admin', adminRouter({ db, adminPassword, uploadDir, afterChange: () => cache.clear() })); // a place edit must not be hidden by a cached plan
  app.use('/uploads', express.static(uploadDir, { maxAge: '1d', fallthrough: true, index: false, setHeaders: (res) => res.setHeader('x-content-type-options', 'nosniff') }));
  app.use(express.json({ limit: '10kb' }));
  const track = (kind, key) => { try { db.track?.(kind, key); } catch { /* counters must never break a request */ } };
  const trackPlan = (plan, r) => {
    track('plan', 'total');
    for (const i of r.interests) track('interest', i);
    for (const st of plan.stops) track('place_planned', st.place_id);
    track('lang', r.lang ?? 'en');
    track('source', plan.source);
    if (r.layover) track('layover', 'yes');
    if ((r.people ?? 1) > 1) track('group', 'yes');
  };
  db.purgeOldPolls?.(30);
  const err = (res, status, code, message) => res.status(status).json({ error: { code, message } });

  const find = (id) => startPoints.find((s) => s.id === id);
  const points = (r) => ({ start: r.start_coords ?? find(r.start_point), end: find(r.end_point) });

  async function getWeather(r) {
    const key = `${r.date}|${r.start_time}|${r.end_time}`;
    const hit = weatherCache.get(key);
    if (hit && Date.now() - hit.at < 30 * 60_000) return hit.value;
    const value = await weather({ date: r.date, startMin: toMin(r.start_time), endMin: toMin(r.end_time) });
    weatherCache.set(key, { at: Date.now(), value });
    return value;
  }

  app.get('/api/health', (_q, res) => res.json({ ok: true }));
  app.get('/api/start-points', (_q, res) => res.json(startPoints));
  app.get('/api/places', (req, res) => {
    const { category, budget } = req.query;
    res.json(currentPlaces().filter((p) => p.active && (!category || p.category === category) && (!budget || p.budget_level === budget)));
  });

  // Upcoming events for the home page (next 14 days by default, at most 60 days).
  app.get('/api/events', (req, res) => {
    const days = Math.min(60, Math.max(1, Number(req.query.days) || 14));
    const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from ?? '') ? req.query.from : new Date().toISOString().slice(0, 10);
    const to = new Date(new Date(`${from}T00:00:00Z`).getTime() + days * 86_400_000).toISOString().slice(0, 10);
    res.json(db.listEvents({ from, to }).filter((e) => e.active));
  });

  const limiter = rateLimit({
    windowMs: 60_000, limit: 10, standardHeaders: true, legacyHeaders: false,
    handler: (_q, res) => err(res, 429, 'RATE_LIMITED', 'Too many plans, try again in a minute.'),
  });

  app.post('/api/itineraries', limiter, async (req, res) => {
    const parsed = planRequest.safeParse(req.body);
    if (!parsed.success) return err(res, 400, 'INVALID_INPUT', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
    const r = parsed.data;
    const mins = windowMinutes(r);
    if (mins < 30 || mins > 360) return err(res, 400, 'INVALID_INPUT', 'Window must be between 30 minutes and 6 hours, and end after start.');
    for (const b of r.busy) {
      if (toMin(b.end_time) <= toMin(b.start_time) || toMin(b.start_time) < toMin(r.start_time) || toMin(b.end_time) > toMin(r.end_time))
        return err(res, 400, 'INVALID_INPUT', 'Fixed times must start before they end and sit inside your free window.');
    }
    const { start, end } = points(r);
    if (!start || !end) return err(res, 400, 'INVALID_INPUT', 'Unknown start or end point.');
    if (r.layover) {
      if (end.type !== 'airport') return err(res, 400, 'INVALID_INPUT', 'Layover plans must end at the airport.');
      if (toMin(r.end_time) > toMin(r.layover.flight_time) - r.layover.buffer_min)
        return err(res, 400, 'INVALID_INPUT', `Your plan must end at least ${r.layover.buffer_min} minutes before your flight.`);
    }
    if (r.start_coords) r.start_coords = { lat: +r.start_coords.lat.toFixed(3), lng: +r.start_coords.lng.toFixed(3) };

    try {
      const key = JSON.stringify(r);
      const hit = cache.get(key);
      let result = hit && Date.now() - hit.at < TTL ? hit.result : null;
      if (!result) {
        const w = await getWeather(r);
        result = await planItinerary({ places: currentPlaces(), req: r, start, end, ai, weather: w });
        cache.set(key, { at: Date.now(), result });
      }
      if (result.status === 'no_places_fit')
        return res.status(200).json({ status: 'no_places_fit', message: 'Nothing is open, affordable and reachable for that window. Try a longer window, a bigger budget or other interests.' });
      const saved = db.get(db.save(result, r));
      trackPlan(saved, r);
      res.status(201).json(saved);
    } catch (e) {
      console.error(e);
      err(res, 500, 'INTERNAL', 'Something went wrong.');
    }
  });

  // Swap one stop for the best alternative. Plans are immutable, so a swap saves a new plan with a new id.
  app.post('/api/itineraries/:id/swap', limiter, (req, res) => {
    const parsed = swapRequest.safeParse(req.body);
    if (!parsed.success) return err(res, 400, 'INVALID_INPUT', 'place_id is required.');
    const it = db.get(req.params.id);
    if (!it) return err(res, 404, 'NOT_FOUND', 'Plan not found.');
    const index = it.stops.findIndex((s) => s.place_id === parsed.data.place_id);
    if (index < 0) return err(res, 400, 'INVALID_INPUT', 'That place is not in this plan.');
    const { start, end } = points(it.request);
    if (!start || !end) return err(res, 400, 'INVALID_INPUT', 'Unknown start or end point.');
    const out = swapStop({ places: currentPlaces(), req: it.request, start, end, stops: it.stops, index, weather: it.weather });
    if (!out) return res.status(200).json({ status: 'no_alternative', message: 'No other place fits here. Try regenerating the plan.' });
    const id = db.save({ ...out, source: it.source, weather: it.weather }, it.request, { title: it.title, summary: it.summary });
    track('place_swapped_out', parsed.data.place_id);
    for (const st of out.stops) if (!it.stops.some((o) => o.place_id === st.place_id)) track('place_planned', st.place_id);
    res.status(201).json(db.get(id));
  });

  // Visitor edits (remove, move, add). Plans are immutable, so an edit saves a new plan with a new id.
  const editLimiter = rateLimit({
    windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false,
    handler: (_q, res) => err(res, 429, 'RATE_LIMITED', 'Too many changes, try again in a minute.'),
  });
  app.post('/api/itineraries/:id/edit', editLimiter, (req, res) => {
    const parsed = editRequest.safeParse(req.body);
    if (!parsed.success) return err(res, 400, 'INVALID_INPUT', 'Unknown change.');
    const it = db.get(req.params.id);
    if (!it) return err(res, 404, 'NOT_FOUND', 'Plan not found.');
    const { start, end } = points(it.request);
    if (!start || !end) return err(res, 400, 'INVALID_INPUT', 'Unknown start or end point.');
    const out = editPlan({ places: currentPlaces(), req: it.request, start, end, stops: it.stops, edit: parsed.data });
    if (out.error) return res.status(200).json({ status: 'cannot_edit', message: out.error });
    const id = db.save({ ...out, source: it.source, weather: it.weather }, it.request, { title: it.title, summary: it.summary });
    if (parsed.data.action === 'remove') track('place_removed', parsed.data.place_id);
    if (parsed.data.action === 'add') { track('place_added', parsed.data.place_id); track('place_planned', parsed.data.place_id); }
    res.status(201).json(db.get(id));
  });

  // ---- group voting: one link, everyone votes yes or no on each stop, the organiser makes the final plan ----
  const sha = (x) => createHash('sha256').update(String(x)).digest();
  const view = (poll) => {
    const plan = db.get(poll.plan_id);
    if (!plan) return null;
    const all = currentPlaces();
    const options = poll.options.map((o) => {
      const stop = plan.stops.find((s) => s.place_id === o.place_id);
      const place = all.find((p) => p.id === o.place_id) ?? {};
      return {
        place_id: o.place_id, extra: o.extra, name: stop?.name ?? place.name ?? o.place_id, category: stop?.category ?? place.category,
        arrive: stop?.arrive ?? null, leave: stop?.leave ?? null,
        spend_min_rwf: stop?.spend_min_rwf ?? place.spend_min_rwf ?? 0, spend_max_rwf: stop?.spend_max_rwf ?? place.spend_max_rwf ?? 0,
      };
    });
    const votes = db.listVotes(poll.id);
    return { id: poll.id, plan_id: poll.plan_id, date: plan.request.date, options, tallies: tally(poll.options, votes), voters: votes.length, final_plan_id: poll.final_plan_id };
  };

  app.post('/api/itineraries/:id/poll', limiter, (req, res) => {
    const it = db.get(req.params.id);
    if (!it) return err(res, 404, 'NOT_FOUND', 'Plan not found.');
    const { start, end } = points(it.request);
    if (!start || !end) return err(res, 400, 'INVALID_INPUT', 'Unknown start or end point.');
    const extras = pickExtras({ places: currentPlaces(), req: it.request, start, end, stops: it.stops, weather: it.weather });
    const options = [...it.stops.map((s) => ({ place_id: s.place_id, extra: false })), ...extras.map((id) => ({ place_id: id, extra: true }))];
    const owner_token = randomBytes(16).toString('base64url');
    const poll_id = db.createPoll({ planId: it.id, ownerHash: sha(owner_token).toString('hex'), options });
    track('poll', 'created');
    res.status(201).json({ poll_id, owner_token });
  });

  app.get('/api/polls/:id', (req, res) => {
    const poll = db.getPoll(req.params.id);
    const v = poll && view(poll);
    return v ? res.json(v) : err(res, 404, 'NOT_FOUND', 'Vote not found. Polls are deleted after 30 days.');
  });

  app.put('/api/polls/:id/vote', editLimiter, (req, res) => {
    const parsed = voteRequest.safeParse(req.body);
    if (!parsed.success) return err(res, 400, 'INVALID_INPUT', 'Invalid vote.');
    const poll = db.getPoll(req.params.id);
    if (!poll) return err(res, 404, 'NOT_FOUND', 'Vote not found.');
    if (poll.final_plan_id) return err(res, 409, 'CLOSED', 'Voting is closed. The final plan is ready.');
    const ids = new Set(poll.options.map((o) => o.place_id));
    if (Object.keys(parsed.data.choices).some((k) => !ids.has(k))) return err(res, 400, 'INVALID_INPUT', 'That place is not in this vote.');
    const existing = db.listVotes(poll.id);
    if (!existing.some((v) => v.voter_id === parsed.data.voter_id) && existing.length >= 50) return err(res, 409, 'FULL', 'This vote already has 50 people.');
    db.upsertVote(poll.id, parsed.data.voter_id, parsed.data.choices);
    res.json(view(db.getPoll(poll.id)));
  });

  app.post('/api/polls/:id/finalize', editLimiter, (req, res) => {
    const parsed = finalizeRequest.safeParse(req.body);
    if (!parsed.success) return err(res, 400, 'INVALID_INPUT', 'owner_token is required.');
    const poll = db.getPoll(req.params.id);
    if (!poll) return err(res, 404, 'NOT_FOUND', 'Vote not found.');
    if (!timingSafeEqual(sha(parsed.data.owner_token), Buffer.from(poll.owner_hash, 'hex'))) return err(res, 403, 'FORBIDDEN', 'Only the person who started the vote can make the final plan.');
    if (poll.final_plan_id) return res.json({ plan: db.get(poll.final_plan_id), skipped: [] });
    const it = db.get(poll.plan_id);
    const { start, end } = points(it.request);
    const votes = db.listVotes(poll.id);
    if (!votes.length) return err(res, 409, 'NO_VOTES', 'Nobody has voted yet.');
    const out = finalizePlan({ places: currentPlaces(), req: it.request, start, end, stops: it.stops, options: poll.options, tallies: tally(poll.options, votes) });
    let finalId = it.id;
    if (out.changed) finalId = db.save({ ...out.result, source: it.source, weather: it.weather }, it.request, { title: it.title, summary: it.summary });
    db.closePoll(poll.id, finalId);
    res.json({ plan: db.get(finalId), skipped: out.skipped });
  });

  // Anonymous button-click counters (no cookies, no IP, no user id).
  const trackLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false, handler: (_q, res) => res.status(204).end() });
  app.post('/api/track', trackLimiter, (req, res) => {
    const parsed = trackRequest.safeParse(req.body);
    if (parsed.success) track(parsed.data.kind, parsed.data.key ?? 'total');
    res.status(204).end();
  });

  app.get('/api/itineraries/:id', (req, res) => {
    const it = db.get(req.params.id);
    return it ? res.json(it) : err(res, 404, 'NOT_FOUND', 'Plan not found.');
  });

  // Optional: serve the built website from the same server (one host, no CORS). Unknown non-API paths get
  // index.html so /admin, /p/:id and /v/:id open on refresh.
  if (clientDir) {
    app.use(express.static(clientDir, { maxAge: '1h', index: false }));
    app.get(/^\/(?!api\/|uploads\/).*/, (_req, res) => res.sendFile('index.html', { root: clientDir }));
  }
  return app;
}
