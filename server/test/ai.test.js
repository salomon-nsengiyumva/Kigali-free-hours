import { describe, it, expect } from 'vitest';
import { createAi, buildUserMessage, parseAiJson, SYSTEM_PROMPT } from '../src/lib/ai.js';
import { planItinerary } from '../src/lib/planner.js';
import { places, kcc, req } from './fixtures.js';

const good = { title: 'T', summary: 'S', stops: [{ place_id: 'art-1', visit_minutes: 60, reason: 'r' }] };
const fakeFetch = (body, status = 200) => async () => ({ ok: status === 200, status, json: async () => body });
const reply = (text) => ({ content: [{ type: 'text', text }] });

describe('AI client', () => {
  it('prompt restricts to candidates and lists only given places', () => {
    expect(SYSTEM_PROMPT).toMatch(/ONLY from the candidate places/);
    const msg = buildUserMessage({ candidates: [places[0]], req: req(), start: kcc, end: kcc });
    expect(msg).toContain('art-1');
    expect(msg).not.toContain('culture-sun-closed');
  });
  it('includes the rejection reason on retry', () => {
    expect(buildUserMessage({ candidates: [places[0]], req: req(), start: kcc, end: kcc, error: 'closed' })).toMatch(/rejected: closed/);
  });
  it('parses fenced JSON', () => expect(parseAiJson('```json\n' + JSON.stringify(good) + '\n```').title).toBe('T'));
  it('rejects malformed output', () => expect(() => parseAiJson('{"title":1}')).toThrow());
  it('returns a validated plan', async () => {
    const ai = createAi({ apiKey: 'k', fetchImpl: fakeFetch(reply(JSON.stringify(good))) });
    expect((await ai({ candidates: places, req: req(), start: kcc, end: kcc })).stops[0].place_id).toBe('art-1');
  });
  it('throws on HTTP error and planner falls back', async () => {
    const ai = createAi({ apiKey: 'k', fetchImpl: fakeFetch({}, 500) });
    const out = await planItinerary({ places, req: req(), start: kcc, end: kcc, ai });
    expect(out.source).toBe('fallback');
  });
  it('bad JSON from the model falls back', async () => {
    const ai = createAi({ apiKey: 'k', fetchImpl: fakeFetch(reply('sorry, no')) });
    expect((await planItinerary({ places, req: req(), start: kcc, end: kcc, ai })).source).toBe('fallback');
  });
  it('a valid model plan is used end to end', async () => {
    const ai = createAi({ apiKey: 'k', fetchImpl: fakeFetch(reply(JSON.stringify(good))) });
    expect((await planItinerary({ places, req: req(), start: kcc, end: kcc, ai })).source).toBe('ai');
  });
});
