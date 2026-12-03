import { travelMinutes } from './geo.js';
import { rideFares } from './fare.js';
import { dayKey, fromMin, isOpenFor, toMin } from './time.js';
import { MIN_STOP, PACE, SAFETY_BUFFER, busyBlocks, scheduleStop } from './agenda.js';

// Validate (SRS 6.1): recompute every time and amount from the dataset; never trust the AI.
// plan.stops = [{ place_id, visit_minutes, reason }].
export function validatePlan(plan, req, start, end, places) {
  const errors = [];
  const byId = new Map(places.map((p) => [p.id, p]));
  const day = dayKey(req.date);
  const winEnd = toMin(req.end_time);
  const blocks = busyBlocks(req);
  const maxStops = PACE[req.pace ?? 'balanced']?.maxStops ?? PACE.balanced.maxStops;
  const stops = [];
  let cur = toMin(req.start_time);
  let pos = start;
  let spendMin = 0;
  let spendMax = 0;
  let rides = 0;

  if (!plan.stops?.length) errors.push('plan has no stops');
  if (plan.stops?.length > maxStops) errors.push(`more than ${maxStops} stops for a ${req.pace ?? 'balanced'} pace`);

  const seen = new Set();
  for (const s of plan.stops ?? []) {
    const p = byId.get(s.place_id);
    if (!p || !p.active) {
      errors.push(`unknown or inactive place: ${s.place_id}`);
      continue;
    }
    if (seen.has(p.id)) errors.push(`duplicate place: ${p.id}`);
    seen.add(p.id);
    if ((req.exclude ?? []).includes(p.id)) errors.push(`excluded place: ${p.id}`);

    const visit = s.visit_minutes;
    if (visit < MIN_STOP) errors.push(`${p.id}: visit under ${MIN_STOP} min`);
    if (visit < p.visit_min || visit > p.visit_max)
      errors.push(`${p.id}: visit ${visit} outside ${p.visit_min}-${p.visit_max}`);

    const sched = scheduleStop({ cur, pos, place: p, visit, start, blocks });
    if (!sched) {
      errors.push(`${p.id}: cannot be scheduled around your fixed times`);
      continue;
    }
    if (!isOpenFor(p, day, sched.arrive, visit))
      errors.push(`${p.id}: closed ${fromMin(sched.arrive)}-${fromMin(sched.leave)}`);

    const from = sched.shifted ? start : pos;
    const fare = rideFares(from, p);
    rides += fare.moto;
    spendMin += p.spend_min_rwf;
    spendMax += p.spend_max_rwf;
    stops.push({
      place_id: p.id,
      name: p.name,
      arrive: fromMin(sched.arrive),
      leave: fromMin(sched.leave),
      visit_minutes: visit,
      travel_minutes: sched.travel,
      cost_rwf: p.price_rwf,
      spend_min_rwf: p.spend_min_rwf,
      spend_max_rwf: p.spend_max_rwf,
      spend_note: p.spend_note,
      spend_verified: p.spend_verified,
      ride_moto_rwf: fare.moto,
      ride_taxi_rwf: fare.taxi,
      indoor: p.indoor,
      reason: s.reason ?? '',
      neighborhood: p.neighborhood,
      verified_at: p.verified_at ?? null,
      booking_needed: p.booking_needed ?? false,
      phone: p.phone ?? null,
      whatsapp: p.whatsapp ?? null,
      order_url: p.order_url ?? null,
      image_url: p.image_url ?? null,
      google_maps_url: p.google_maps_url ?? null,
      lat: p.lat,
      lng: p.lng,
      category: p.category,
      tip: p.tip,
      phrase_rw: p.phrase_rw,
      phrase_en: p.phrase_en,
      sensitive_site: p.sensitive_site,
    });
    cur = sched.leave;
    pos = p;
  }

  if (spendMin > req.budget_rwf) errors.push(`minimum spend ${spendMin} is over the budget ${req.budget_rwf}`);

  const back = pos === start ? { minutes: 0, moto: 0, taxi: 0 } : (() => {
    const f = rideFares(pos, end);
    return { minutes: travelMinutes(pos, end), moto: f.moto, taxi: f.taxi };
  })();
  rides += back.moto;
  const endsAt = cur + back.minutes;
  if (endsAt > winEnd - SAFETY_BUFFER)
    errors.push(`returns ${fromMin(endsAt)}, needs to be back by ${fromMin(winEnd - SAFETY_BUFFER)}`);

  // Quality rule: no memorial directly before nightlife.
  for (let i = 0; i < stops.length - 1; i++) {
    const a = byId.get(stops[i].place_id);
    const b = byId.get(stops[i + 1].place_id);
    if (a?.sensitive_site && b?.category === 'nightlife') errors.push('memorial directly before nightlife');
  }

  return {
    ok: errors.length === 0,
    errors,
    stops,
    total_spend_min_rwf: spendMin,
    total_spend_max_rwf: spendMax,
    rides_moto_rwf: rides,
    return_leg: back,
    ends_at: fromMin(endsAt),
  };
}
