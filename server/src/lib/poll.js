import { filterPlaces, scorePlaces } from './filter.js';
import { editPlan } from './planner.js';

// Extra ideas the group can vote on besides the planned stops: the best-ranked places that are still valid.
export function pickExtras({ places, req, start, end, stops, weather = null, count = 3 }) {
  const used = stops.map((s) => s.place_id);
  const pool = filterPlaces(places, { ...req, exclude: [...(req.exclude ?? []), ...used] }, start, end);
  return scorePlaces(pool, req, start, { rainLikely: weather?.rain_likely === true }).slice(0, count).map((x) => x.place.id);
}

export function tally(options, votes) {
  const out = Object.fromEntries(options.map((o) => [o.place_id, { yes: 0, no: 0 }]));
  for (const v of votes) for (const [id, c] of Object.entries(v.choices)) if (out[id]) out[id][c] += 1;
  return out;
}

// Planned stops stay unless more people said no than yes. Extra ideas join only if more said yes than no.
export function decide(options, tallies) {
  const remove = options.filter((o) => !o.extra && tallies[o.place_id].no > tallies[o.place_id].yes).map((o) => o.place_id);
  const add = options.filter((o) => o.extra && tallies[o.place_id].yes > tallies[o.place_id].no)
    .sort((a, b) => tallies[b.place_id].yes - tallies[a.place_id].yes).map((o) => o.place_id);
  return { remove, add };
}

// Apply the group's decision one change at a time. Every step is re-validated, so a change that would
// break the day (hours, budget, return time) is skipped and reported instead of producing a bad plan.
export function finalizePlan({ places, req, start, end, stops, options, tallies }) {
  const { remove, add } = decide(options, tallies);
  let current = { stops, changed: false };
  const skipped = [];
  let last = null;
  for (const [action, ids] of [['remove', remove], ['add', add]]) {
    for (const place_id of ids) {
      const out = editPlan({ places, req, start, end, stops: current.stops, edit: { action, place_id } });
      if (out.error) { skipped.push({ place_id, action, reason: out.error }); continue; }
      current = { stops: out.stops.map((s) => ({ place_id: s.place_id, visit_minutes: s.visit_minutes, reason: s.reason })), changed: true };
      last = out;
    }
  }
  return { changed: current.changed, result: last, skipped, remove, add };
}
