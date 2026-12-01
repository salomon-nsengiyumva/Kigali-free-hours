import { travelMinutes } from './geo.js';
import { dayKey, fromMin, isOpenFor, toMin } from './time.js';
import { MAX_STOPS, MIN_STOP, SAFETY_BUFFER } from './filter.js';

// Validate (SRS 6.1): recompute every time and cost from the dataset; never trust the AI.
// plan.stops = [{ place_id, visit_minutes, reason }]. Returns { ok, errors, stops, total_cost_rwf, ends_at }.
export function validatePlan(plan, req, start, end, places) {
  const errors = [];
  const byId = new Map(places.map((p) => [p.id, p]));
  const day = dayKey(req.date);
  const winEnd = toMin(req.end_time);
  const stops = [];
  let cur = toMin(req.start_time);
  let pos = start;
  let total = 0;

  if (!plan.stops?.length) errors.push('plan has no stops');
  if (plan.stops?.length > MAX_STOPS) errors.push(`more than ${MAX_STOPS} stops`);

  const seen = new Set();
  for (const s of plan.stops ?? []) {
    const p = byId.get(s.place_id);
    if (!p || !p.active) {
      errors.push(`unknown or inactive place: ${s.place_id}`);
      continue;
    }
    if (seen.has(p.id)) errors.push(`duplicate place: ${p.id}`);
    seen.add(p.id);

    const visit = s.visit_minutes;
    if (visit < MIN_STOP) errors.push(`${p.id}: visit under ${MIN_STOP} min`);
    if (visit < p.visit_min || visit > p.visit_max)
      errors.push(`${p.id}: visit ${visit} outside ${p.visit_min}-${p.visit_max}`);

    const travel = travelMinutes(pos, p);
    const arrive = cur + travel;
    if (!isOpenFor(p, day, arrive, visit))
      errors.push(`${p.id}: closed ${fromMin(arrive)}-${fromMin(arrive + visit)}`);

    stops.push({
      place_id: p.id,
      name: p.name,
      arrive: fromMin(arrive),
      leave: fromMin(arrive + visit),
      visit_minutes: visit,
      travel_minutes: travel,
      cost_rwf: p.price_rwf,
      reason: s.reason ?? '',
    });
    total += p.price_rwf;
    cur = arrive + visit;
    pos = p;
  }

  const endsAt = cur + travelMinutes(pos, end);
  if (endsAt > winEnd - SAFETY_BUFFER)
    errors.push(`returns ${fromMin(endsAt)}, needs to be back by ${fromMin(winEnd - SAFETY_BUFFER)}`);

  // Quality rule: no memorial directly before nightlife.
  for (let i = 0; i < stops.length - 1; i++) {
    const a = byId.get(stops[i].place_id);
    const b = byId.get(stops[i + 1].place_id);
    if (a?.sensitive_site && b?.category === 'nightlife')
      errors.push('memorial directly before nightlife');
  }

  return { ok: errors.length === 0, errors, stops, total_cost_rwf: total, ends_at: fromMin(endsAt) };
}
