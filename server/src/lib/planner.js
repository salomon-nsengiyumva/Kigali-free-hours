import { filterPlaces, topCandidates } from './filter.js';
import { fallbackPlan } from './fallback.js';
import { validatePlan } from './validate.js';
import { fromMin, toMin } from './time.js';

// Orchestrates filter -> (AI) -> validate -> repair -> fallback (SRS 6.1).
// `ai` is optional: async ({candidates, req, start, end, error}) => plan. Omit it for fallback-only.
export async function planItinerary({ places, req, start, end, ai }) {
  const candidates = topCandidates(filterPlaces(places, req, start, end), req, start, 15);
  if (!candidates.length) return { status: 'no_places_fit' };

  if (ai) {
    let error;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const plan = await ai({ candidates, req, start, end, error });
        const v = validatePlan(plan, req, start, end, candidates);
        if (v.ok) return { status: 'ok', source: 'ai', plan, ...v };
        error = v.errors.join('; ');
      } catch (e) {
        error = `AI call failed: ${e.message}`;
      }
    }
  }

  const plan = fallbackPlan(candidates, req, start, end);
  const v = validatePlan(plan, req, start, end, candidates);
  if (!v.ok || !plan.stops.length) return { status: 'no_places_fit' };
  return { status: 'ok', source: 'fallback', plan, ...v };
}

export function windowMinutes(req) {
  return toMin(req.end_time) - toMin(req.start_time);
}
export { fromMin };
