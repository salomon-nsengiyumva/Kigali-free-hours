import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { createAi } from './lib/ai.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
// Places are inactive until you verify them, either in the admin page (/admin) or in places.json for new ids.
// For local development only, INCLUDE_UNVERIFIED=1 treats every place as active.
const seed = load('places.json');
// Without ANTHROPIC_API_KEY the app still works and always returns the rule-based quick plan.
const ai = process.env.ANTHROPIC_API_KEY
  ? createAi({ apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.ANTHROPIC_MODEL })
  : undefined;
const db = openDb(process.env.DB_FILE ?? 'kfh.db');
// The database is the source of truth for places once seeded. Ids missing from it are added from places.json.
db.seedPlaces(seed);
// In production the API also serves the built website (npm run build). CLIENT_DIR overrides the folder.
const built = process.env.CLIENT_DIR ?? fileURLToPath(new URL('../../client/dist', import.meta.url));
const app = createApp({
  clientDir: process.env.SERVE_CLIENT !== '0' && existsSync(built) ? built : undefined,
  includeUnverified: process.env.INCLUDE_UNVERIFIED === '1',
  adminPassword: process.env.ADMIN_PASSWORD,
  uploadDir: process.env.UPLOAD_DIR ?? './uploads',
  ai,
  startPoints: load('start_points.json'),
  db,
  corsOrigin: process.env.CORS_ORIGIN,
});
const port = process.env.PORT ?? 3001;
app.listen(port, () => console.log(`API on :${port}`));
