export function isWithinHours(timestamp, hours) {
  if (!timestamp) return false;
  const t = new Date(timestamp).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() <= t + hours * 60 * 60 * 1000;
}

export function nowIso() {
  return new Date().toISOString();
}

export function toIso(eventTime) {
  if (!eventTime) return new Date().toISOString();
  if (typeof eventTime === 'number') return new Date(eventTime).toISOString();
  const d = new Date(eventTime);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}
