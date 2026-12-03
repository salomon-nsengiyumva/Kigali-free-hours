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

  // Places and events live in the database so the admin page can change them. places.json only seeds ids that are missing.
  db.exec(`CREATE TABLE IF NOT EXISTS places (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  db.exec(`CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, date TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  db.exec(`CREATE TABLE IF NOT EXISTS polls (id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, owner_hash TEXT NOT NULL, options TEXT NOT NULL, created_at TEXT NOT NULL, final_plan_id TEXT)`);
  db.exec(`CREATE TABLE IF NOT EXISTS votes (poll_id TEXT NOT NULL, voter_id TEXT NOT NULL, choices TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (poll_id, voter_id))`);
  // Anonymous daily counters only: no IP address, no cookie, no user id.
  db.exec(`CREATE TABLE IF NOT EXISTS analytics (day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind, key))`);
  const now = () => new Date().toISOString();
  const placeIns = db.prepare('INSERT OR IGNORE INTO places (id, data, updated_at) VALUES (?,?,?)');
  const placeUp = db.prepare('INSERT INTO places (id, data, updated_at) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at');
  const evUp = db.prepare('INSERT INTO events (id, date, data, updated_at) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET date = excluded.date, data = excluded.data, updated_at = excluded.updated_at');

  const ins = db.prepare('INSERT INTO itineraries (id, created_at, request, stops, title, summary, source, total_cost_rwf, ends_at, meta) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const get = db.prepare('SELECT * FROM itineraries WHERE id = ?');
  return {
    placeCount: () => db.prepare('SELECT COUNT(*) AS n FROM places').get().n,
    seedPlaces(list) { for (const p of list) placeIns.run(p.id, JSON.stringify(p), now()); },
    listPlaces: () => db.prepare('SELECT data FROM places ORDER BY id').all().map((r) => JSON.parse(r.data)),
    getPlace(id) { const r = db.prepare('SELECT data FROM places WHERE id = ?').get(id); return r ? JSON.parse(r.data) : null; },
    upsertPlace(p) { placeUp.run(p.id, JSON.stringify(p), now()); },
    listEvents({ from, to } = {}) {
      const rows = from
        ? db.prepare('SELECT data FROM events WHERE date >= ? AND date <= ? ORDER BY date').all(from, to ?? '9999-12-31')
        : db.prepare('SELECT data FROM events ORDER BY date').all();
      return rows.map((r) => JSON.parse(r.data)).sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time));
    },
    getEvent(id) { const r = db.prepare('SELECT data FROM events WHERE id = ?').get(id); return r ? JSON.parse(r.data) : null; },
    upsertEvent(e) { evUp.run(e.id, e.date, JSON.stringify(e), now()); },
    deleteEvent(id) { return db.prepare('DELETE FROM events WHERE id = ?').run(id).changes > 0; },
    // ---- group voting ----
    createPoll({ planId, ownerHash, options }) {
      const id = randomBytes(5).toString('base64url').slice(0, 7);
      db.prepare('INSERT INTO polls (id, plan_id, owner_hash, options, created_at) VALUES (?,?,?,?,?)').run(id, planId, ownerHash, JSON.stringify(options), now());
      return id;
    },
    getPoll(id) {
      const r = db.prepare('SELECT * FROM polls WHERE id = ?').get(id);
      return r ? { ...r, options: JSON.parse(r.options) } : null;
    },
    listVotes: (pollId) => db.prepare('SELECT voter_id, choices FROM votes WHERE poll_id = ?').all(pollId).map((v) => ({ voter_id: v.voter_id, choices: JSON.parse(v.choices) })),
    upsertVote(pollId, voterId, choices) {
      db.prepare('INSERT INTO votes (poll_id, voter_id, choices, updated_at) VALUES (?,?,?,?) ON CONFLICT(poll_id, voter_id) DO UPDATE SET choices = excluded.choices, updated_at = excluded.updated_at')
        .run(pollId, voterId, JSON.stringify(choices), now());
    },
    closePoll: (id, finalPlanId) => db.prepare('UPDATE polls SET final_plan_id = ? WHERE id = ?').run(finalPlanId, id),
    // Polls and their votes are deleted after `days` days.
    purgeOldPolls(days = 30) {
      const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
      db.prepare('DELETE FROM votes WHERE poll_id IN (SELECT id FROM polls WHERE created_at < ?)').run(cutoff);
      return db.prepare('DELETE FROM polls WHERE created_at < ?').run(cutoff).changes;
    },
    // ---- anonymous usage counters ----
    track(kind, key = 'total', n = 1) {
      db.prepare('INSERT INTO analytics (day, kind, key, n) VALUES (?,?,?,?) ON CONFLICT(day, kind, key) DO UPDATE SET n = n + excluded.n')
        .run(new Date().toISOString().slice(0, 10), kind, key, n);
    },
    stats(days = 30) {
      const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
      return db.prepare('SELECT day, kind, key, n FROM analytics WHERE day >= ? ORDER BY day').all(since);
    },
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
