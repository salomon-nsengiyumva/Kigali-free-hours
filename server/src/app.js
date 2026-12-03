import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { planRequest, swapRequest } from './lib/schemas.js';
import { planItinerary, swapStop, windowMinutes } from './lib/planner.js';
import { rainForecast } from './lib/weather.js';
import { toMin } from './lib/time.js';

export function createApp({ places, startPoints, db, ai, weather = rainForecast, corsOrigin }) {
  const app = express();
  const cache = new Map(); // NFR-08: identical requests reuse the same plan for 10 minutes
  const TTL = 10 * 60_000;
  const weatherCache = new Map();
  app.use(cors(corsOrigin ? { origin: corsOrigin } : undefined));
  app.use(express.json({ limit: '10kb' }));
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
    res.json(places.filter((p) => p.active && (!category || p.category === category) && (!budget || p.budget_level === budget)));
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
    if (r.start_coords) r.start_coords = { lat: +r.start_coords.lat.toFixed(3), lng: +r.start_coords.lng.toFixed(3) };

    try {
      const key = JSON.stringify(r);
      const hit = cache.get(key);
      let result = hit && Date.now() - hit.at < TTL ? hit.result : null;
      if (!result) {
        const w = await getWeather(r);
        result = await planItinerary({ places, req: r, start, end, ai, weather: w });
        cache.set(key, { at: Date.now(), result });
      }
      if (result.status === 'no_places_fit')
        return res.status(200).json({ status: 'no_places_fit', message: 'Nothing is open, affordable and reachable for that window. Try a longer window, a bigger budget or other interests.' });
      res.status(201).json(db.get(db.save(result, r)));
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
    const out = swapStop({ places, req: it.request, start, end, stops: it.stops, index, weather: it.weather });
    if (!out) return res.status(200).json({ status: 'no_alternative', message: 'No other place fits here. Try regenerating the plan.' });
    const id = db.save({ ...out, source: it.source, weather: it.weather }, it.request, { title: it.title, summary: it.summary });
    res.status(201).json(db.get(id));
  });

  app.get('/api/itineraries/:id', (req, res) => {
    const it = db.get(req.params.id);
    return it ? res.json(it) : err(res, 404, 'NOT_FOUND', 'Plan not found.');
  });

  return app;
}
