import { readFileSync } from 'node:fs';
import { createApp } from './app.js';
import { openDb } from './db.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
// Places are inactive until you verify them (set active:true and verified_at in places.json).
// For local development only, INCLUDE_UNVERIFIED=1 treats every place as active.
const places = load('places.json').map((p) => (process.env.INCLUDE_UNVERIFIED === '1' ? { ...p, active: true } : p));
const app = createApp({
  places,
  startPoints: load('start_points.json'),
  db: openDb(process.env.DB_FILE ?? 'kfh.db'),
  corsOrigin: process.env.CORS_ORIGIN,
});
const port = process.env.PORT ?? 3001;
app.listen(port, () => console.log(`API on :${port}`));
