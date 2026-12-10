import type { Habit, HabitLog } from '@/types';
import { addDays, diffDays, isoWeekday } from '@/utils/date';

/** La habitude est-elle prévue ce jour-là ? */
export function isScheduled(h: Habit, day: string): boolean {
  if (day < h.startDate) return false;
  const wd = isoWeekday(day);
  switch (h.frequency) {
    case 'daily':
      return true;
    case 'weekdays':
      return wd <= 5;
    case 'days':
      return (h.days ?? []).includes(wd);
  }
}

export interface HabitStats {
  current: number;
  best: number;
  /** Prévue hier, non faite, et pas encore faite aujourd'hui : un deuxième oubli casserait la chaîne. */
  atRisk: boolean;
  /** Deux occurrences prévues consécutives manquées : la chaîne est brisée. */
  broken: boolean;
  doneToday: boolean;
  scheduledToday: boolean;
  total: number;
  /** Taux de réussite sur les 30 derniers jours prévus. */
  rate30: number;
}

export function habitStats(h: Habit, logs: HabitLog[], today: string): HabitStats {
  const done = new Set(logs.filter((l) => l.habitId === h.id).map((l) => l.date));
  const scheduledToday = isScheduled(h, today);
  const doneToday = done.has(today);

  // Série en cours : on remonte les jours prévus ; le jour courant non fait ne casse pas la série.
  let current = 0;
  let cursor = today;
  let guard = 0;
  while (cursor >= h.startDate && guard++ < 4000) {
    if (isScheduled(h, cursor)) {
      if (done.has(cursor)) current++;
      else if (cursor !== today) break;
    }
    cursor = addDays(cursor, -1);
  }

  // Record : on parcourt toute la période.
  let best = 0;
  let run = 0;
  const span = Math.min(diffDays(h.startDate, today), 3650);
  for (let i = 0; i <= span; i++) {
    const d = addDays(h.startDate, i);
    if (!isScheduled(h, d)) continue;
    if (done.has(d)) {
      run++;
      best = Math.max(best, run);
    } else if (d !== today) run = 0;
  }

  // Règle « ne jamais rater deux fois »
  const prev = previousScheduled(h, today, 1);
  const prev2 = previousScheduled(h, today, 2);
  const missedPrev = !!prev && !done.has(prev);
  const missedPrev2 = !!prev2 && !done.has(prev2);
  const atRisk = scheduledToday && !doneToday && missedPrev && !missedPrev2;
  const broken = missedPrev && (missedPrev2 || (scheduledToday && !doneToday && missedPrev && !!prev2 && !done.has(prev2)));

  // Taux sur 30 jours
  let sched = 0;
  let ok = 0;
  for (let i = 0; i < 30; i++) {
    const d = addDays(today, -i);
    if (d < h.startDate) break;
    if (!isScheduled(h, d)) continue;
    if (d === today && !doneToday) continue;
    sched++;
    if (done.has(d)) ok++;
  }
  return { current, best, atRisk, broken, doneToday, scheduledToday, total: done.size, rate30: sched ? Math.round((ok / sched) * 100) : 0 };
}

/** n-ième occurrence prévue strictement avant `day`. */
export function previousScheduled(h: Habit, day: string, n: number): string | null {
  let cursor = addDays(day, -1);
  let found = 0;
  for (let i = 0; i < 400 && cursor >= h.startDate; i++) {
    if (isScheduled(h, cursor) && ++found === n) return cursor;
    cursor = addDays(cursor, -1);
  }
  return null;
}

/** Une habitude est « abandonnée » si aucune réalisation depuis `days` jours alors qu'elle était prévue. */
export function isAbandoned(h: Habit, logs: HabitLog[], today: string, days = 14): boolean {
  if (h.archived || diffDays(h.startDate, today) < days) return false;
  const last = logs.filter((l) => l.habitId === h.id).map((l) => l.date).sort().pop();
  return !last || diffDays(last, today) >= days;
}
