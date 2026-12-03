// Rain check using the free Open-Meteo forecast (no API key). Any failure returns "unknown" and the plan still works.
const LAT = -1.9441;
const LNG = 30.0619;
export const RAIN_THRESHOLD = 50;

export function parseRain(data, startMin, endMin) {
  const times = data?.hourly?.time;
  const probs = data?.hourly?.precipitation_probability;
  if (!Array.isArray(times) || !Array.isArray(probs)) return null;
  let max = null;
  times.forEach((t, i) => {
    const h = Number(t.slice(11, 13)) * 60;
    if (h + 60 > startMin && h < endMin && probs[i] != null) max = Math.max(max ?? 0, probs[i]);
  });
  return max;
}

export async function rainForecast({ date, startMin, endMin, fetchImpl = fetch, timeoutMs = 3000 }) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LNG}&hourly=precipitation_probability&timezone=Africa%2FKigali&start_date=${date}&end_date=${date}`;
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new Error(String(res.status));
    const max = parseRain(await res.json(), startMin, endMin);
    return max == null ? { rain_probability: null, rain_likely: null } : { rain_probability: max, rain_likely: max >= RAIN_THRESHOLD };
  } catch {
    return { rain_probability: null, rain_likely: null };
  }
}
