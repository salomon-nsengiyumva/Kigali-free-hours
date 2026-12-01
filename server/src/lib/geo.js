// Travel-time estimate (SRS 6.2): haversine x 1.4 road factor at 20 km/h + 5 min to find transport,
// rounded up to the next 5 minutes.
const R = 6371;
const rad = (d) => (d * Math.PI) / 180;

export function haversineKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function travelMinutes(a, b) {
  const km = haversineKm(a, b);
  const raw = ((km * 1.4) / 20) * 60 + 5;
  return Math.ceil(raw / 5) * 5;
}
