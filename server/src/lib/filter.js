import { travelMinutes } from './geo.js';
import { dayKey, isOpenFor, toMin } from './time.js';

export const BUDGET_RANK = { free: 0, low: 1, medium: 2, high: 3 };
export const INTEREST_CATEGORY = {
  culture: 'culture',
  art: 'art',
  food: 'food',
  market: 'market',
  nature: 'nature',
  nightlife: 'nightlife',
};
export const SAFETY_BUFFER = 15;
export const MIN_STOP = 30;
export const MAX_STOPS = 5;

// Filter (SRS 6.1): active, within budget, open long enough inside the window, and reachable
// (start -> place -> visit_min -> end must fit inside the window minus the safety buffer).
export function filterPlaces(places, req, start, end) {
  const day = dayKey(req.date);
  const winStart = toMin(req.start_time);
  const winEnd = toMin(req.end_time);
  const maxBudget = BUDGET_RANK[req.budget];

  return places.filter((p) => {
    if (!p.active) return false;
    if (BUDGET_RANK[p.budget_level] > maxBudget) return false;
    const arrive = winStart + travelMinutes(start, p);
    const visit = Math.max(p.visit_min, MIN_STOP);
    if (!isOpenFor(p, day, arrive, visit)) return false;
    const back = arrive + visit + travelMinutes(p, end);
    return back <= winEnd - SAFETY_BUFFER;
  });
}

// Score (SRS 6.1): interest match first, then nearer to start. Higher is better.
export function scorePlaces(places, req, start) {
  const wanted = new Set(req.interests.map((i) => INTEREST_CATEGORY[i]));
  return places
    .map((p) => ({
      place: p,
      score: (wanted.has(p.category) ? 1000 : 0) - travelMinutes(start, p),
    }))
    .sort((a, b) => b.score - a.score);
}

export function topCandidates(places, req, start, n = 15) {
  return scorePlaces(places, req, start).slice(0, n).map((s) => s.place);
}
