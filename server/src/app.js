import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { planRequest } from './lib/schemas.js';
import { planItinerary, windowMinutes } from './lib/planner.js';

export function createApp({ places, startPoints, db, ai, corsOrigin }) {
  const app = express();
  const cache = new Map(); // NFR-08: identical requests reuse the same plan for 10 minutes
  const TTL = 10 * 60_000;
  app.use(cors(corsOrigin ? { origin: corsOrigin } : undefined));
  app.use(express.json({ limit: '10kb' }));
  const err = (res, status, code, message) => res.status(status).json({ error: { code, message } });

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

    const find = (id) => startPoints.find((s) => s.id === id);
    const start = r.start_coords ?? find(r.start_point);
    const end = find(r.end_point);
    if (!start || !end) return err(res, 400, 'INVALID_INPUT', 'Unknown start or end point.');
    if (r.start_coords) r.start_coords = { lat: +r.start_coords.lat.toFixed(3), lng: +r.start_coords.lng.toFixed(3) };

    try {
      const key = JSON.stringify(r);
      const hit = cache.get(key);
      let result = hit && Date.now() - hit.at < TTL ? hit.result : null;
      if (!result) {
        result = await planItinerary({ places, req: r, start, end, ai });
        cache.set(key, { at: Date.now(), result });
      }
      if (result.status === 'no_places_fit')
        return res.status(200).json({ status: 'no_places_fit', message: 'Nothing is open and reachable for that window. Try a longer window or a different budget or interest.' });
      const id = db.save(result, r);
      res.status(201).json({ id, title: result.plan.title, summary: result.plan.summary, source: result.source,
        stops: result.stops, total_cost_rwf: result.total_cost_rwf, ends_at: result.ends_at, share_url: `/p/${id}` });
    } catch (e) {
      console.error(e);
      err(res, 500, 'INTERNAL', 'Something went wrong.');
    }
  });

  app.get('/api/itineraries/:id', (req, res) => {
    const it = db.get(req.params.id);
    return it ? res.json(it) : err(res, 404, 'NOT_FOUND', 'Plan not found.');
  });

  return app;
}
