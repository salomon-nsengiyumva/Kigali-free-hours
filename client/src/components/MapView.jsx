import { useEffect, useRef } from 'react';
import L from 'leaflet';

const pin = (label, cls = '') => L.divIcon({ className: '', html: `<div class="kfh-pin ${cls}">${label}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });

// Numbered pins in visiting order, plus start (S) and end (E), joined by a route line.
export default function MapView({ stops, start, end }) {
  const ref = useRef(null);
  useEffect(() => {
    const map = L.map(ref.current, { scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    const pts = [];
    if (start) { pts.push([start.lat, start.lng]); L.marker(pts.at(-1), { icon: pin('S', 'kfh-pin-end'), title: 'Start' }).addTo(map); }
    stops.forEach((s, i) => {
      pts.push([s.lat, s.lng]);
      L.marker([s.lat, s.lng], { icon: pin(i + 1), title: s.name }).addTo(map).bindPopup(`${i + 1}. ${s.name}`);
    });
    if (end) { pts.push([end.lat, end.lng]); L.marker(pts.at(-1), { icon: pin('E', 'kfh-pin-end'), title: 'End' }).addTo(map); }
    if (pts.length > 1) L.polyline(pts, { color: '#0B5E85', weight: 4, dashArray: '6 8' }).addTo(map);
    if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 16 });
    else map.setView([-1.9536, 30.0928], 12);
    return () => map.remove();
  }, [stops, start, end]);
  return <div ref={ref} role="img" aria-label="Map of your stops in order" className="h-72 w-full rounded-xl border-2 border-sky-dark/20 lg:h-full lg:min-h-[420px]" />;
}
