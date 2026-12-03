import { travelMinutes } from './geo.js';
import { dayKey, isOpenFor, toMin } from './time.js';
import { MAX_STOPS, MIN_STOP, SAFETY_BUFFER, busyBlocks, scheduleStop } from './agenda.js';

export { MAX_STOPS, MIN_STOP, SAFETY_BUFFER };
export const INTEREST_CATEGORY = {
  culture: 'culture', art: 'art', food: 'food', market: 'market', nature: 'nature', nightlife: 'nightlife', entertainment: 'entertainment',
};

// Filter (SRS 6.1): active, not excluded, affordable (its minimum spend fits the budget), open long enough,
// outside fixed obligations, and reachable with time to get back.
export function filterPlaces(places, req, start, end) {
  const day = dayKey(req.date);
  const winStart = toMin(req.start_time);
  const winEnd = toMin(req.end_time);
  const blocks = busyBlocks(req);
  const excluded = new Set(req.exclude ?? []);

  return places.filter((p) => {
    if (!p.active || excluded.has(p.id)) return false;
    if (p.spend_min_rwf > req.budget_rwf) return false;
    const visit = Math.max(p.visit_min, MIN_STOP);
    const s = scheduleStop({ cur: winStart, pos: start, place: p, visit, start, blocks });
    if (!s || !isOpenFor(p, day, s.arrive, visit)) return false;
    return s.leave + travelMinutes(p, end) <= winEnd - SAFETY_BUFFER;
  });
}

const DIET_TAG = { vegetarian: 'vegetarian-friendly', halal: 'halal' };

// Score (SRS 6.1): interests first, then agenda fit (who, food), rain, then distance. Higher is better.
export function scorePlaces(places, req, start, ctx = {}) {
  const wanted = new Set(req.interests.map((i) => INTEREST_CATEGORY[i]));
  const who = req.who ?? 'solo';
  const food = req.food ?? 'none';
  return places
    .map((p) => {
      let score = (wanted.has(p.category) ? 1000 : 0) - travelMinutes(start, p);
      score += p.suits?.includes(who) ? 50 : -300;
      if (p.category === 'food' && food !== 'none') score += p.tags?.includes(DIET_TAG[food]) ? 200 : -150;
      if (ctx.rainLikely && !p.indoor) score -= 500;
      return { place: p, score };
    })
    .sort((a, b) => b.score - a.score);
}

export function topCandidates(places, req, start, n = 15, ctx = {}) {
  return scorePlaces(places, req, start, ctx).slice(0, n).map((s) => s.place);
}
