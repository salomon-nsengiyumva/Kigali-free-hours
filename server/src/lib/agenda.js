import { travelMinutes } from './geo.js';
import { toMin } from './time.js';

export const MIN_STOP = 30;
export const MAX_STOPS = 5;
export const SAFETY_BUFFER = 15;

// Pace decides how many stops and how long to stay (share = how far between visit_min and visit_max).
export const PACE = {
  relaxed: { maxStops: 3, share: 0.5 },
  balanced: { maxStops: 4, share: 0.25 },
  active: { maxStops: 5, share: 0 },
};

const round5 = (n) => Math.round(n / 5) * 5;

export function visitFor(place, pace = 'balanced') {
  const { share } = PACE[pace] ?? PACE.balanced;
  const v = round5(place.visit_min + share * (place.visit_max - place.visit_min));
  return Math.min(place.visit_max, Math.max(MIN_STOP, place.visit_min, v));
}

// Fixed obligations ("busy") as minute ranges.
export const busyBlocks = (req) =>
  (req.busy ?? []).map((b) => ({ s: toMin(b.start_time), e: toMin(b.end_time) })).sort((a, b) => a.s - b.s);

export const overlaps = (from, to, blocks) => blocks.find((b) => from < b.e && to > b.s);

// Place one stop on the timeline. If travel + visit would collide with an obligation, the stop
// starts after it, and we assume the visitor is back at the start point at that moment.
export function scheduleStop({ cur, pos, place, visit, start, blocks }) {
  let c = cur;
  let p = pos;
  let shifted = false;
  for (let i = 0; i <= blocks.length + 1; i++) {
    const travel = travelMinutes(p, place);
    const arrive = c + travel;
    const hit = overlaps(c, arrive + visit, blocks);
    if (!hit) return { travel, arrive, leave: arrive + visit, shifted };
    c = hit.e;
    p = start;
    shifted = true;
  }
  return null;
}
