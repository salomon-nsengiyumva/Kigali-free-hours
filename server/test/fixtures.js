const week = (o, c, closed = []) =>
  Object.fromEntries(['mon','tue','wed','thu','fri','sat','sun'].map((d) => [d, closed.includes(d) ? null : [o, c]]));
const base = { active: true, tags: [], description: 'A place.', neighborhood: '', price_rwf: 0, budget_level: 'free',
  spend_min_rwf: 0, spend_max_rwf: 0, spend_note: '', spend_verified: false, indoor: true, suits: ['solo', 'colleagues', 'family'],
  booking_needed: false, sensitive_site: false, tip: '', phrase_rw: '', phrase_en: '', verified_at: '2026-12-01' };

export const places = [
  { ...base, id: 'art-1', name: 'Art One', category: 'art', lat: -1.955, lng: 30.095, visit_min: 45, visit_max: 90, opening_hours: week('09:00', '18:00') },
  { ...base, id: 'art-2', name: 'Art Two', category: 'art', lat: -1.956, lng: 30.096, visit_min: 45, visit_max: 90, opening_hours: week('09:00', '18:00') },
  { ...base, id: 'culture-sun-closed', name: 'Museum', category: 'culture', lat: -1.958, lng: 30.09, visit_min: 60, visit_max: 120, opening_hours: week('08:00', '17:00', ['sun']) },
  { ...base, id: 'memorial', name: 'Memorial', category: 'culture', sensitive_site: true, lat: -1.936, lng: 30.06, visit_min: 60, visit_max: 120, opening_hours: week('08:00', '17:00') },
  { ...base, id: 'club', name: 'Club', category: 'nightlife', price_rwf: 8000, budget_level: 'low', spend_min_rwf: 8000, spend_max_rwf: 15000, suits: ['solo', 'colleagues'], lat: -1.95, lng: 30.09, visit_min: 60, visit_max: 180, opening_hours: week('18:00', '23:59') },
  { ...base, id: 'pricey', name: 'Fancy', category: 'food', price_rwf: 40000, budget_level: 'high', spend_min_rwf: 40000, spend_max_rwf: 60000, lat: -1.95, lng: 30.09, visit_min: 60, visit_max: 90, opening_hours: week('09:00', '22:00') },
  { ...base, id: 'hidden', name: 'Hidden', category: 'art', active: false, lat: -1.95, lng: 30.09, visit_min: 45, visit_max: 60, opening_hours: week('09:00', '18:00') },
  { ...base, id: 'veg-cafe', name: 'Veg Cafe', category: 'food', tags: ['vegetarian-friendly'], spend_min_rwf: 5000, spend_max_rwf: 9000, lat: -1.9545, lng: 30.0935, visit_min: 30, visit_max: 60, opening_hours: week('08:00', '17:30') },
  { ...base, id: 'plain-cafe', name: 'Plain Cafe', category: 'food', spend_min_rwf: 5000, spend_max_rwf: 9000, lat: -1.9537, lng: 30.0929, visit_min: 30, visit_max: 60, opening_hours: week('08:00', '17:30') },
  { ...base, id: 'park', name: 'Park', category: 'nature', indoor: false, spend_max_rwf: 2000, lat: -1.9537, lng: 30.0929, visit_min: 45, visit_max: 90, opening_hours: week('06:00', '17:30') },
  { ...base, id: 'museum-in', name: 'Indoor Museum', category: 'culture', lat: -1.9615, lng: 30.0928, visit_min: 45, visit_max: 90, opening_hours: week('08:00', '17:00') },
];
export const kcc = { id: 'kcc', name: 'KCC', lat: -1.9536, lng: 30.0928 };
export const airport = { id: 'airport', name: 'Airport', lat: -1.9686, lng: 30.1395 };
export const req = (o = {}) => ({ date: '2026-12-14', start_time: '14:00', end_time: '17:00', start_point: 'kcc', end_point: 'kcc',
  budget_rwf: 10000, interests: ['art', 'culture'], who: 'solo', pace: 'balanced', food: 'none', busy: [], exclude: [], ...o });
