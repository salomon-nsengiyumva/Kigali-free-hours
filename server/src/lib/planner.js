import { filterPlaces, scorePlaces, topCandidates } from './filter.js';
import { fallbackPlan } from './fallback.js';
import { validatePlan } from './validate.js';
import { visitFor } from './agenda.js';
import { fromMin, toMin } from './time.js';

// Orchestrates filter -> (AI) -> validate -> repair -> fallback (SRS 6.1).
// `ai` is optional: async ({candidates, req, start, end, weather, error}) => plan. Omit it for fallback-only.
export async function planItinerary({ places, req, start, end, ai, weather = null }) {
  const ctx = { rainLikely: weather?.rain_likely === true };
  const candidates = topCandidates(filterPlaces(places, req, start, end), req, start, 15, ctx);
  if (!candidates.length) return { status: 'no_places_fit' };

  if (ai) {
    let error;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const plan = await ai({ candidates, req, start, end, weather, error });
        const v = validatePlan(plan, req, start, end, candidates);
        if (v.ok) return { status: 'ok', source: 'ai', plan, weather, ...v };
        error = v.errors.join('; ');
      } catch (e) {
        error = `AI call failed: ${e.message}`;
      }
    }
  }

  const plan = fallbackPlan(candidates, req, start, end, ctx);
  const v = validatePlan(plan, req, start, end, candidates);
  if (!v.ok || !plan.stops.length) return { status: 'no_places_fit' };
  return { status: 'ok', source: 'fallback', plan, weather, ...v };
}

// Swap one stop for the best valid alternative (same category preferred). Returns null if none fits.
export function swapStop({ places, req, start, end, stops, index, weather = null }) {
  const ctx = { rainLikely: weather?.rain_likely === true };
  const used = stops.map((s) => s.place_id);
  const replaced = places.find((p) => p.id === stops[index]?.place_id);
  if (!replaced) return null;
  const pool = filterPlaces(places, { ...req, exclude: [...(req.exclude ?? []), ...used] }, start, end);
  const ranked = scorePlaces(pool, req, start, ctx)
    .map(({ place, score }) => ({ place, score: score + (place.category === replaced.category ? 5000 : 0) }))
    .sort((a, b) => b.score - a.score);
  for (const { place: c } of ranked) {
    const next = stops.map((s, i) =>
      i === index
        ? { place_id: c.id, visit_minutes: visitFor(c, req.pace), reason: c.description }
        : { place_id: s.place_id, visit_minutes: s.visit_minutes, reason: s.reason });
    const v = validatePlan({ stops: next }, { ...req, exclude: [] }, start, end, places);
    if (v.ok) return { plan: { stops: next }, ...v };
  }
  return null;
}

// Visitor edits: remove, move or add one stop. The whole plan is re-validated, so times, spend and the
// return buffer are recomputed and an edit that would break the plan is refused with a plain message.
export function editPlan({ places, req, start, end, stops, edit }) {
  const name = (id) => places.find((p) => p.id === id)?.name ?? id;
  const list = stops.map((s) => ({ place_id: s.place_id, visit_minutes: s.visit_minutes, reason: s.reason }));
  const i = list.findIndex((s) => s.place_id === edit.place_id);
  if (edit.action === 'remove') {
    if (i < 0) return { error: 'That place is not in this plan.' };
    if (list.length === 1) return { error: 'A plan needs at least one stop. Swap it instead.' };
    list.splice(i, 1);
  } else if (edit.action === 'move') {
    const j = edit.direction === 'up' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= list.length) return { error: 'That stop cannot move any further.' };
    [list[i], list[j]] = [list[j], list[i]];
  } else {
    const p = places.find((x) => x.id === edit.place_id && x.active);
    if (!p) return { error: 'That place is not available.' };
    if (i >= 0) return { error: 'That place is already in your plan.' };
    list.push({ place_id: p.id, visit_minutes: visitFor(p, req.pace), reason: p.description });
  }
  const v = validatePlan({ stops: list }, { ...req, exclude: [] }, start, end, places);
  if (!v.ok) {
    const text = v.errors.map((e) => e.replace(/^([a-z0-9-]+):/, (_, id) => `${name(id)}:`)).join('; ');
    const who = edit.action === 'add' ? name(edit.place_id) : 'That change';
    return { error: `${who} does not fit your day: ${text}.` };
  }
  return { plan: { stops: list }, ...v };
}

export function windowMinutes(req) {
  return toMin(req.end_time) - toMin(req.start_time);
}
export { fromMin };
