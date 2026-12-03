import { travelMinutes } from './geo.js';
import { aiPlan } from './schemas.js';

export const SYSTEM_PROMPT =
  'You are a Kigali local guide. Choose ONLY from the candidate places given. ' +
  'Return ONLY JSON matching the schema. Respect each place\'s visit_min and visit_max. ' +
  'Leave a buffer to reach the end point on time.';

const SCHEMA_TEXT =
  '{"title": string, "stops": [{"place_id": string, "visit_minutes": int, "reason": string}], "summary": string}';

// User message (SRS 6.3): only fixed choices and dataset text, never free text from the visitor.
export function buildUserMessage({ candidates, req, start, end, error }) {
  const list = candidates.map((p) => ({
    id: p.id, name: p.name, category: p.category,
    visit_min: p.visit_min, visit_max: p.visit_max, price_rwf: p.price_rwf,
    hours_today: p.opening_hours, travel_min_from_start: travelMinutes(start, p),
  }));
  return [
    `Window: ${req.date} ${req.start_time}-${req.end_time}`,
    `Start: ${start.name ?? 'your location'}  End: ${end.name}`,
    `Budget: ${req.budget}  Interests: ${req.interests.join(', ')}`,
    'Plan 2-5 stops in visiting order. Each stop needs at least 30 minutes. Be back at the end point at least 15 minutes before the window ends.',
    `Output schema: ${SCHEMA_TEXT}`,
    `Candidates: ${JSON.stringify(list)}`,
    error ? `Your previous plan was rejected: ${error}. Fix it and return corrected JSON only.` : '',
  ].filter(Boolean).join('\n');
}

export function parseAiJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return aiPlan.parse(JSON.parse(cleaned));
}

// Returns an `ai` function for the planner. Throws on any failure so the planner can retry or fall back.
export function createAi({ apiKey, model = 'claude-sonnet-4-5', timeoutMs = 8000, fetchImpl = fetch }) {
  return async (ctx) => {
    const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model, max_tokens: 800, temperature: 0.3, system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: buildUserMessage(ctx) }],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
    const data = await res.json();
    const text = data.content?.find((c) => c.type === 'text')?.text;
    if (!text) throw new Error('empty AI response');
    return parseAiJson(text);
  };
}
