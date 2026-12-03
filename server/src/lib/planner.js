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

export function windowMinutes(req) {
  return toMin(req.end_time) - toMin(req.start_time);
}
export { fromMin };
