const BASE = import.meta.env.VITE_API_URL ?? '';

// Photos uploaded in the admin page are served by the API, so they need the API address in production.
export const imgSrc = (url) => (url && url.startsWith('/uploads/') ? `${BASE}${url}` : url);

export async function call(path, opts) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, opts);
  } catch {
    const e = new Error('network');
    e.code = 'NETWORK';
    throw e;
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(body.error?.message ?? 'error');
    e.code = body.error?.code ?? 'INTERNAL';
    throw e;
  }
  return body;
}

export const getStartPoints = () => call('/api/start-points');
export const getPlan = (id) => call(`/api/itineraries/${encodeURIComponent(id)}`);
export const createPlan = (req) =>
  call('/api/itineraries', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req) });
export const swapStop = (id, place_id) =>
  call(`/api/itineraries/${encodeURIComponent(id)}/swap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ place_id }) });
export const getPlaces = () => call('/api/places');
export const editPlan = (id, body) =>
  call(`/api/itineraries/${encodeURIComponent(id)}/edit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const json = (method, body) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
export const startPoll = (planId) => call(`/api/itineraries/${encodeURIComponent(planId)}/poll`, { method: 'POST' });
export const getPoll = (id) => call(`/api/polls/${encodeURIComponent(id)}`);
export const sendVote = (id, voter_id, choices) => call(`/api/polls/${encodeURIComponent(id)}/vote`, json('PUT', { voter_id, choices }));
export const finalizePoll = (id, owner_token) => call(`/api/polls/${encodeURIComponent(id)}/finalize`, json('POST', { owner_token }));
// Anonymous counter: no cookies, no IP, no user id. Never blocks or breaks the page.
export const track = (kind, key) => { try { fetch(`${BASE}/api/track`, { ...json('POST', { kind, ...(key ? { key } : {}) }), keepalive: true }).catch(() => {}); } catch { /* ignore */ } };
export const getEvents = () => call('/api/events');

// Admin calls send the password in a header on every request.
export const admin = (pw) => {
  const h = { 'x-admin-password': pw, 'content-type': 'application/json' };
  const send = (method, path, body) => call(`/api/admin${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  return {
    login: () => send('POST', '/login'),
    places: () => send('GET', '/places'),
    savePlace: (p) => send('PUT', `/places/${encodeURIComponent(p.id)}`, p),
    createPlace: (p) => send('POST', '/places', p),
    uploadPhoto: (id, data) => send('POST', `/places/${encodeURIComponent(id)}/photo`, { data }),
    exportPlaces: async () => {
      const res = await fetch(`${BASE}/api/admin/places/export`, { headers: { 'x-admin-password': pw } });
      if (!res.ok) throw new Error('export failed');
      return res.blob();
    },
    events: () => send('GET', '/events'),
    createEvent: (e) => send('POST', '/events', e),
    saveEvent: (e) => send('PUT', `/events/${encodeURIComponent(e.id)}`, e),
    stats: (days = 30) => send('GET', `/stats?days=${days}`),
    deleteEvent: (id) => send('DELETE', `/events/${encodeURIComponent(id)}`),
  };
};
