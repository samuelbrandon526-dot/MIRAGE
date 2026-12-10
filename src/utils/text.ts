export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
export function round(n: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}
export function sum(a: number[]): number {
  return a.reduce((x, y) => x + y, 0);
}
export function mean(a: number[]): number {
  return a.length ? sum(a) / a.length : 0;
}
export function stddev(a: number[]): number {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
}
export function plural(n: number, one: string, many?: string): string {
  return `${n} ${n > 1 ? many ?? one + 's' : one}`;
}
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}
export function groupBy<T>(items: T[], key: (t: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const it of items) (out[key(it)] ||= []).push(it);
  return out;
}
export function fmtNumber(n: number): string {
  return new Intl.NumberFormat('fr-FR').format(Math.round(n * 100) / 100);
}
export function formatMoney(n: number, currency = 'FCFA'): string {
  return `${fmtNumber(n)} ${currency}`;
}
