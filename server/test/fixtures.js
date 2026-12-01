const week = (o, c, closed = []) =>
  Object.fromEntries(['mon','tue','wed','thu','fri','sat','sun'].map((d) => [d, closed.includes(d) ? null : [o, c]]));
const base = { active: true, tags: [], description: '', neighborhood: '', price_rwf: 0, budget_level: 'free',
  booking_needed: false, sensitive_site: false, tip: '', phrase_rw: '', phrase_en: '', verified_at: '2026-12-01' };

export const places = [
  { ...base, id: 'art-1', name: 'Art One', category: 'art', lat: -1.955, lng: 30.095, visit_min: 45, visit_max: 90, opening_hours: week('09:00', '18:00') },
  { ...base, id: 'culture-sun-closed', name: 'Museum', category: 'culture', lat: -1.958, lng: 30.09, visit_min: 60, visit_max: 120, opening_hours: week('08:00', '17:00', ['sun']) },
  { ...base, id: 'memorial', name: 'Memorial', category: 'culture', sensitive_site: true, lat: -1.936, lng: 30.06, visit_min: 60, visit_max: 120, opening_hours: week('08:00', '17:00') },
  { ...base, id: 'club', name: 'Club', category: 'nightlife', price_rwf: 8000, budget_level: 'low', lat: -1.95, lng: 30.09, visit_min: 60, visit_max: 180, opening_hours: week('18:00', '23:59') },
  { ...base, id: 'pricey', name: 'Fancy', category: 'food', price_rwf: 40000, budget_level: 'high', lat: -1.95, lng: 30.09, visit_min: 60, visit_max: 90, opening_hours: week('09:00', '22:00') },
  { ...base, id: 'hidden', name: 'Hidden', category: 'art', active: false, lat: -1.95, lng: 30.09, visit_min: 45, visit_max: 60, opening_hours: week('09:00', '18:00') },
];
export const kcc = { id: 'kcc', name: 'KCC', lat: -1.9536, lng: 30.0928 };
export const airport = { id: 'airport', name: 'Airport', lat: -1.9686, lng: 30.1395 };
export const req = (o = {}) => ({ date: '2026-12-14', start_time: '14:00', end_time: '17:00', start_point: 'kcc', end_point: 'kcc', budget: 'low', interests: ['art', 'culture'], ...o });
