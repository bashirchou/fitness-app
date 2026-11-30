const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number) => String(n).padStart(2, '0');

export const monthName = (monthIndex: number) => MONTHS[monthIndex];

// '2026-11-25' -> 'November 25 2026'
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d} ${y}`;
}

// '2026-11-25' -> 'Nov 25 2026'
export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1].slice(0, 3)} ${d} ${y}`;
}

export function toIso(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
}

export function todayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}

export function monthRange(year: number, monthIndex: number) {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  return { from: toIso(year, monthIndex, 1), to: toIso(year, monthIndex, last) };
}

// 'just now', '5m', '3h', 'Tue', 'Nov 20'
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 60 * 24 * 7) return WEEKDAYS[then.getDay()];
  return `${MONTHS[then.getMonth()].slice(0, 3)} ${then.getDate()}`;
}

export function clockTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const formatSet = (weight: number, reps: number) => `${weight} x ${reps}`;
