// Utilitaires de dates en heure LOCALE. Les « jours » sont des chaînes YYYY-MM-DD.

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}
export function todayStr(now: Date = new Date()): string {
  return toDateStr(now);
}
export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}
/** Nombre de jours entre a et b (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000);
}
/** Jour de semaine ISO : 1 = lundi … 7 = dimanche. */
export function isoWeekday(s: string): number {
  const d = parseDate(s).getDay();
  return d === 0 ? 7 : d;
}
export function startOfWeek(s: string, weekStart: 1 | 7 = 1): string {
  const wd = isoWeekday(s);
  const offset = weekStart === 1 ? wd - 1 : wd % 7;
  return addDays(s, -offset);
}
export function startOfMonth(s: string): string {
  return s.slice(0, 7) + '-01';
}
export function endOfMonth(s: string): string {
  const d = parseDate(s);
  return toDateStr(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
}
export function addMonths(s: string, n: number): string {
  const d = parseDate(startOfMonth(s));
  d.setMonth(d.getMonth() + n);
  return toDateStr(d);
}
export function monthKey(s: string): string {
  return s.slice(0, 7);
}
export function daysInRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
export function isoNow(): string {
  return new Date().toISOString();
}
/** Jour local d'un horodatage ISO. */
export function dayOfIso(iso: string): string {
  return toDateStr(new Date(iso));
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const DAY_SHORT = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
export const monthName = (i: number) => MONTHS[i];

export function formatLong(s: string): string {
  const d = parseDate(s);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function formatShort(s: string): string {
  const d = parseDate(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 4)}${MONTHS[d.getMonth()].length > 4 ? '.' : ''}`;
}
export function formatMonth(s: string): string {
  const d = parseDate(s);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function weekdayName(s: string): string {
  return DAYS[parseDate(s).getDay()];
}
export function relativeDay(s: string, today: string = todayStr()): string {
  const n = diffDays(today, s);
  if (n === 0) return "aujourd'hui";
  if (n === 1) return 'demain';
  if (n === -1) return 'hier';
  if (n > 1) return `dans ${n} j`;
  return `il y a ${-n} j`;
}
export function minutesOfTime(t?: string): number {
  if (!t) return 0;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}
/** Construit une Date locale à partir d'un jour et d'une heure HH:MM. */
export function dateTime(day: string, time = '09:00'): Date {
  const [y, m, d] = day.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi || 0, 0, 0);
}
