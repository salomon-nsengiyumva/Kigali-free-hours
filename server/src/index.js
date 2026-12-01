import { readFileSync } from 'node:fs';
import { createApp } from './app.js';
import { openDb } from './db.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const app = createApp({
  places: load('places.json'),
  startPoints: load('start_points.json'),
  db: openDb(process.env.DB_FILE ?? 'kfh.db'),
  corsOrigin: process.env.CORS_ORIGIN,
});
const port = process.env.PORT ?? 3001;
app.listen(port, () => console.log(`API on :${port}`));
