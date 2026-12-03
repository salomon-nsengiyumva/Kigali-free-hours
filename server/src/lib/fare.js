import { haversineKm } from './geo.js';

// ROUGH fare estimates for Kigali (not live prices, not from any app). Check with Yego / MOVE.
export const FARE = {
  moto: { base: 500, perKm: 300, min: 700 },
  taxi: { base: 1500, perKm: 700, min: 2500 },
};
const up100 = (n) => Math.ceil(n / 100) * 100;

export function rideFares(a, b) {
  const km = (haversineKm(a, b) * 1.4);
  const f = (m) => up100(Math.max(m.min, m.base + m.perKm * km));
  return { km: Math.round(km * 10) / 10, moto: f(FARE.moto), taxi: f(FARE.taxi) };
}
