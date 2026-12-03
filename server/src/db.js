// node:sqlite is loaded via getBuiltinModule so bundlers (Vitest/Vite) don't try to resolve it.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
import { randomBytes } from 'node:crypto';

export function openDb(file = process.env.DB_FILE ?? ':memory:') {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS itineraries (
    id TEXT PRIMARY KEY, created_at TEXT NOT NULL, request TEXT NOT NULL, stops TEXT NOT NULL,
    title TEXT, summary TEXT, source TEXT NOT NULL, total_cost_rwf INTEGER NOT NULL, ends_at TEXT NOT NULL)`);
  // Older databases (created before spend ranges) get the new meta column.
  const cols = db.prepare('PRAGMA table_info(itineraries)').all().map((c) => c.name);
  if (!cols.includes('meta')) db.exec("ALTER TABLE itineraries ADD COLUMN meta TEXT NOT NULL DEFAULT '{}'");

  const ins = db.prepare('INSERT INTO itineraries (id, created_at, request, stops, title, summary, source, total_cost_rwf, ends_at, meta) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const get = db.prepare('SELECT * FROM itineraries WHERE id = ?');
  return {
    save(result, req, { title, summary } = {}) {
      const id = randomBytes(5).toString('base64url').slice(0, 7);
      const meta = {
        total_spend_min_rwf: result.total_spend_min_rwf,
        total_spend_max_rwf: result.total_spend_max_rwf,
        rides_moto_rwf: result.rides_moto_rwf,
        return_leg: result.return_leg,
        weather: result.weather ?? null,
        budget_rwf: req.budget_rwf,
      };
      ins.run(id, new Date().toISOString(), JSON.stringify(req), JSON.stringify(result.stops),
        title ?? result.plan?.title ?? '', summary ?? result.plan?.summary ?? '', result.source,
        result.total_spend_max_rwf, result.ends_at, JSON.stringify(meta));
      return id;
    },
    get(id) {
      const r = get.get(id);
      if (!r) return null;
      const { total_cost_rwf, meta, ...rest } = r;
      return { ...rest, request: JSON.parse(r.request), stops: JSON.parse(r.stops), ...JSON.parse(meta || '{}') };
    },
  };
}
