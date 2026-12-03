// Saved plans live in this browser only. Every access is guarded: storage can be missing or blocked.
const KEY = 'kfh.plans.v1';
const MAX = 5;

function read() {
  try {
    const list = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function savePlan(plan) {
  try {
    const list = [{ id: plan.id, title: plan.title, date: plan.request?.date, saved_at: new Date().toISOString(), plan }, ...read().filter((p) => p.id !== plan.id)].slice(0, MAX);
    globalThis.localStorage?.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export const loadPlans = () => read();
export const getSaved = (id) => read().find((p) => p.id === id)?.plan ?? null;
