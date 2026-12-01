// node:sqlite is loaded via getBuiltinModule so bundlers (Vitest/Vite) don't try to resolve it.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
import { randomBytes } from 'node:crypto';

export function openDb(file = process.env.DB_FILE ?? ':memory:') {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS itineraries (
    id TEXT PRIMARY KEY, created_at TEXT NOT NULL, request TEXT NOT NULL, stops TEXT NOT NULL,
    title TEXT, summary TEXT, source TEXT NOT NULL, total_cost_rwf INTEGER NOT NULL, ends_at TEXT NOT NULL)`);
  const ins = db.prepare('INSERT INTO itineraries VALUES (?,?,?,?,?,?,?,?,?)');
  const get = db.prepare('SELECT * FROM itineraries WHERE id = ?');
  return {
    save(result, req) {
      const id = randomBytes(5).toString('base64url').slice(0, 7);
      const created_at = new Date().toISOString();
      ins.run(id, created_at, JSON.stringify(req), JSON.stringify(result.stops),
        result.plan.title, result.plan.summary, result.source, result.total_cost_rwf, result.ends_at);
      return id;
    },
    get(id) {
      const r = get.get(id);
      return r && { ...r, request: JSON.parse(r.request), stops: JSON.parse(r.stops) };
    },
  };
}
