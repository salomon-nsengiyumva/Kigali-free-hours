import { travelMinutes } from './geo.js';
import { dayKey, isOpenFor, toMin } from './time.js';
import { MAX_STOPS, MIN_STOP, SAFETY_BUFFER, scorePlaces } from './filter.js';

// Rule-based fallback (SRS 6.4): greedy. From the current point, take the best-scoring open place
// that still lets the visitor get back on time; repeat until nothing fits.
export function fallbackPlan(candidates, req, start, end) {
  const day = dayKey(req.date);
  const winEnd = toMin(req.end_time);
  const scored = scorePlaces(candidates, req, start);
  const stops = [];
  const used = new Set();
  let cur = toMin(req.start_time);
  let pos = start;

  while (stops.length < MAX_STOPS) {
    let pick = null;
    for (const { place: p } of scored) {
      if (used.has(p.id)) continue;
      const visit = Math.max(p.visit_min, MIN_STOP);
      const arrive = cur + travelMinutes(pos, p);
      if (!isOpenFor(p, day, arrive, visit)) continue;
      if (arrive + visit + travelMinutes(p, end) > winEnd - SAFETY_BUFFER) continue;
      // avoid memorial -> nightlife
      const last = stops.length ? candidates.find((c) => c.id === stops.at(-1).place_id) : null;
      if (last?.sensitive_site && p.category === 'nightlife') continue;
      pick = { p, visit, arrive };
      break;
    }
    if (!pick) break;
    used.add(pick.p.id);
    stops.push({
      place_id: pick.p.id,
      visit_minutes: pick.visit,
      reason: `Quick plan: a good ${pick.p.category} stop that fits your window.`,
    });
    cur = pick.arrive + pick.visit;
    pos = pick.p;
  }
  return { title: 'Your quick plan', stops, summary: 'Rule-based quick plan.' };
}
