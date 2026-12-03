import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { placeSchema } from '../src/lib/schemas.js';

const places = JSON.parse(readFileSync(new URL('../data/places.json', import.meta.url)));

describe('places.json', () => {
  it('every record matches the schema', () => {
    for (const p of places) {
      const r = placeSchema.safeParse(p);
      expect(r.success, `${p.id}: ${r.error?.issues.map((i) => i.path + ' ' + i.message)}`).toBe(true);
    }
  });
  it('ids are unique', () => expect(new Set(places.map((p) => p.id)).size).toBe(places.length));
  it('has 30+ places and 4+ per category', () => {
    expect(places.length).toBeGreaterThanOrEqual(30);
    for (const c of ['culture', 'art', 'food', 'market', 'nature', 'nightlife', 'entertainment'])
      expect(places.filter((p) => p.category === c).length).toBeGreaterThanOrEqual(4);
  });
  it('unverified places stay inactive', () => {
    for (const p of places) if (!p.verified_at) expect(p.active).toBe(false);
  });
  it('spend ranges cover the entry price and are marked unverified until checked', () => {
    for (const p of places) {
      expect(p.spend_min_rwf).toBeGreaterThanOrEqual(p.price_rwf);
      expect(p.spend_max_rwf).toBeGreaterThanOrEqual(p.spend_min_rwf);
      if (!p.verified_at) expect(p.spend_verified).toBe(false);
    }
  });
  it('budget level matches price', () => {
    const lvl = (n) => (n === 0 ? 'free' : n < 10000 ? 'low' : n <= 30000 ? 'medium' : 'high');
    for (const p of places) expect(p.budget_level).toBe(lvl(p.price_rwf));
  });
});
