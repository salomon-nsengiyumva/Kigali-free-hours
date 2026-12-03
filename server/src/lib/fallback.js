import { travelMinutes } from './geo.js';
import { dayKey, isOpenFor, toMin } from './time.js';
import { MIN_STOP, PACE, SAFETY_BUFFER, busyBlocks, scheduleStop, visitFor } from './agenda.js';
import { scorePlaces } from './filter.js';

// Rule-based fallback (SRS 6.4): greedy. From the current point take the best-scoring place that is open,
// fits the remaining budget and the fixed times, and still lets the visitor get back on time.
export function fallbackPlan(candidates, req, start, end, ctx = {}) {
  const day = dayKey(req.date);
  const winEnd = toMin(req.end_time);
  const blocks = busyBlocks(req);
  const pace = req.pace ?? 'balanced';
  const maxStops = PACE[pace].maxStops;
  const scored = scorePlaces(candidates, req, start, ctx);
  const stops = [];
  const used = new Set();
  let cur = toMin(req.start_time);
  let pos = start;
  let remaining = req.budget_rwf;

  while (stops.length < maxStops) {
    let pick = null;
    for (const { place: p } of scored) {
      if (used.has(p.id) || p.spend_min_rwf > remaining) continue;
      const last = stops.length ? candidates.find((c) => c.id === stops.at(-1).place_id) : null;
      if (last?.sensitive_site && p.category === 'nightlife') continue;
      for (const visit of new Set([visitFor(p, pace), Math.max(p.visit_min, MIN_STOP)])) {
        const s = scheduleStop({ cur, pos, place: p, visit, start, blocks });
        if (!s || !isOpenFor(p, day, s.arrive, visit)) continue;
        if (s.leave + travelMinutes(p, end) > winEnd - SAFETY_BUFFER) continue;
        pick = { p, visit, s };
        break;
      }
      if (pick) break;
    }
    if (!pick) break;
    used.add(pick.p.id);
    remaining -= pick.p.spend_min_rwf;
    stops.push({ place_id: pick.p.id, visit_minutes: pick.visit, reason: pick.p.description });
    cur = pick.s.leave;
    pos = pick.p;
  }
  return { title: 'Your quick plan', stops, summary: 'Rule-based quick plan.' };
}
