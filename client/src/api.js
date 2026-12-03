const BASE = import.meta.env.VITE_API_URL ?? '';

async function call(path, opts) {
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
