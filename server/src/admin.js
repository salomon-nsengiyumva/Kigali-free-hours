import express from 'express';
import rateLimit from 'express-rate-limit';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { eventSchema, photoUpload, placeSchema } from './lib/schemas.js';

const sha = (s) => createHash('sha256').update(String(s)).digest();
const err = (res, status, code, message) => res.status(status).json({ error: { code, message } });

// Detect the real image type from the first bytes, never from the file name the browser sends.
export function imageType(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 12 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
}

// Admin API. Every route needs the ADMIN_PASSWORD in the x-admin-password header.
// Without ADMIN_PASSWORD set, the admin is switched off (503).
export function adminRouter({ db, adminPassword, uploadDir, afterChange = () => {} }) {
  const r = express.Router();
  r.use(express.json({ limit: '3mb' }));

  r.use((req, res, next) => (adminPassword ? next() : err(res, 503, 'ADMIN_DISABLED', 'Admin is switched off. Set ADMIN_PASSWORD on the server.')));
  // Only failed attempts count towards the limit, so a wrong password cannot be guessed quickly.
  r.use(rateLimit({
    windowMs: 15 * 60_000, limit: 20, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false,
    handler: (_q, res) => err(res, 429, 'RATE_LIMITED', 'Too many wrong attempts. Try again in 15 minutes.'),
  }));
  r.use((req, res, next) => {
    const given = req.get('x-admin-password');
    if (given && timingSafeEqual(sha(given), sha(adminPassword))) return next();
    err(res, 401, 'UNAUTHORIZED', 'Wrong or missing admin password.');
  });

  r.post('/login', (_q, res) => res.json({ ok: true }));

  // ---- places ----
  r.get('/places', (_q, res) => res.json(db.listPlaces()));
  r.get('/places/export', (_q, res) => {
    res.setHeader('content-disposition', 'attachment; filename="places.json"');
    res.json(db.listPlaces());
  });
  const savePlace = (body, res, { mustExist }) => {
    const parsed = placeSchema.safeParse(body);
    if (!parsed.success) return err(res, 400, 'INVALID_INPUT', parsed.error.issues.map((i) => `${i.path.join('.') || 'place'}: ${i.message}`).join('; '));
    const p = parsed.data;
    const exists = Boolean(db.getPlace(p.id));
    if (mustExist && !exists) return err(res, 404, 'NOT_FOUND', 'Place not found.');
    if (!mustExist && exists) return err(res, 409, 'EXISTS', 'A place with that id already exists.');
    db.upsertPlace(p);
    afterChange();
    return res.status(mustExist ? 200 : 201).json(p);
  };
  r.put('/places/:id', (req, res) => savePlace({ ...req.body, id: req.params.id }, res, { mustExist: true }));
  r.post('/places', (req, res) => savePlace(req.body, res, { mustExist: false }));

  r.post('/places/:id/photo', (req, res) => {
    const place = db.getPlace(req.params.id);
    if (!place) return err(res, 404, 'NOT_FOUND', 'Place not found.');
    const parsed = photoUpload.safeParse(req.body);
    if (!parsed.success) return err(res, 400, 'INVALID_INPUT', 'Send { "data": "<base64 image>" } under 2 MB.');
    const buf = Buffer.from(parsed.data.data.replace(/^data:[^,]*,/, ''), 'base64');
    if (buf.length > 2 * 1024 * 1024) return err(res, 400, 'INVALID_INPUT', 'Photo must be under 2 MB.');
    const ext = imageType(buf);
    if (!ext) return err(res, 400, 'INVALID_INPUT', 'Only JPEG, PNG or WebP photos are allowed.');
    mkdirSync(uploadDir, { recursive: true });
    for (const f of readdirSync(uploadDir)) if (f.startsWith(`${place.id}.`)) unlinkSync(join(uploadDir, f));
    writeFileSync(join(uploadDir, `${place.id}.${ext}`), buf);
    const updated = { ...place, image_url: `/uploads/${place.id}.${ext}?v=${Date.now().toString(36)}` };
    db.upsertPlace(updated);
    afterChange();
    res.json(updated);
  });

  // ---- usage insights (anonymous counters) ----
  r.get('/stats', (req, res) => {
    const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
    const rows = db.stats(days);
    const names = new Map(db.listPlaces().map((p) => [p.id, p.name]));
    const sum = (kind) => rows.filter((x) => x.kind === kind).reduce((n, x) => n + x.n, 0);
    const by = (kind) => Object.entries(rows.filter((x) => x.kind === kind).reduce((m, x) => ({ ...m, [x.key]: (m[x.key] ?? 0) + x.n }), {}))
      .map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n);
    const kinds = ['place_planned', 'place_removed', 'place_swapped_out', 'place_added'];
    const ids = new Set(rows.filter((x) => kinds.includes(x.kind)).map((x) => x.key));
    const places = [...ids].map((id) => {
      const o = { place_id: id, name: names.get(id) ?? id };
      for (const k of kinds) o[k] = rows.filter((x) => x.kind === k && x.key === id).reduce((n, x) => n + x.n, 0);
      return o;
    }).sort((a, b) => b.place_planned - a.place_planned);
    const daily = {};
    for (const x of rows) if (x.kind === 'plan') daily[x.day] = (daily[x.day] ?? 0) + x.n;
    res.json({
      days,
      totals: { plans: sum('plan'), polls: sum('poll'), layovers: sum('layover'), groups: sum('group'), swaps: sum('place_swapped_out'), removals: sum('place_removed'), additions: sum('place_added') },
      actions: ['maps_click', 'photos_click', 'reserve_click', 'print', 'calendar', 'share', 'event_click', 'poll_open'].map((k) => ({ key: k, n: sum(k) })),
      interests: by('interest'), languages: by('lang'), sources: by('source'), places,
      daily: Object.entries(daily).map(([day, n]) => ({ day, n })).sort((a, b) => a.day.localeCompare(b.day)),
    });
  });

  // ---- events ----
  r.get('/events', (_q, res) => res.json(db.listEvents()));
  const saveEvent = (body, res) => {
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) return err(res, 400, 'INVALID_INPUT', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
    db.upsertEvent(parsed.data);
    return res.json(parsed.data);
  };
  r.post('/events', (req, res) => saveEvent({ ...req.body, id: `ev-${randomBytes(4).toString('hex')}` }, res));
  r.put('/events/:id', (req, res) => (db.getEvent(req.params.id) ? saveEvent({ ...req.body, id: req.params.id }, res) : err(res, 404, 'NOT_FOUND', 'Event not found.')));
  r.delete('/events/:id', (req, res) => (db.deleteEvent(req.params.id) ? res.json({ ok: true }) : err(res, 404, 'NOT_FOUND', 'Event not found.')));

  return r;
}
