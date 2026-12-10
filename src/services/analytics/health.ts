import type { MealEntry, Settings, SleepEntry, WeightEntry } from '@/types';
import { addDays } from '@/utils/date';
import { mean, round, sum } from '@/utils/text';

/** Toutes les valeurs de ce module sont des ESTIMATIONS indicatives, jamais un avis médical. */
export const HEALTH_DISCLAIMER =
  'Valeurs estimées à partir de formules générales (Mifflin-St Jeor). Elles ne constituent ni un diagnostic ni un avis médical.';

const ACTIVITY_FACTOR = { low: 1.3, moderate: 1.5, high: 1.7 } as const;

export function bmr(s: Pick<Settings, 'sex' | 'age' | 'heightCm'>, weightKg: number): number | null {
  if (!s.age || !s.heightCm || !weightKg) return null;
  const base = 10 * weightKg + 6.25 * s.heightCm - 5 * s.age;
  const adj = s.sex === 'm' ? 5 : s.sex === 'f' ? -161 : -78; // « non précisé » : valeur intermédiaire
  return Math.round(base + adj);
}

/** Dépense énergétique quotidienne estimée (kcal). */
export function tdee(s: Settings, weightKg: number): number | null {
  const b = bmr(s, weightKg);
  return b === null ? null : Math.round(b * ACTIVITY_FACTOR[s.activity]);
}

export function latestWeight(weights: WeightEntry[]): WeightEntry | undefined {
  return [...weights].sort((a, b) => a.date.localeCompare(b.date)).pop();
}

export function dailyIntake(meals: MealEntry[], day: string): number {
  return sum(meals.filter((m) => m.date === day).map((m) => m.kcal));
}

export interface EnergyBalance {
  intake: number;
  expenditure: number | null;
  delta: number | null;
}
export function energyBalance(meals: MealEntry[], settings: Settings, weights: WeightEntry[], day: string): EnergyBalance {
  const intake = dailyIntake(meals, day);
  const w = latestWeight(weights)?.kg;
  const expenditure = w ? tdee(settings, w) : null;
  return { intake, expenditure, delta: expenditure === null ? null : intake - expenditure };
}

export function weightChange(weights: WeightEntry[], days = 30, today: string): { from: number; to: number; delta: number } | null {
  const since = addDays(today, -days);
  const ws = weights.filter((w) => w.date >= since && w.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  if (ws.length < 2) return null;
  return { from: ws[0].kg, to: ws[ws.length - 1].kg, delta: round(ws[ws.length - 1].kg - ws[0].kg, 1) };
}

export const SLEEP_MIN_HOURS = 6;

export function sleepSummary(entries: SleepEntry[], today: string, days = 7) {
  const since = addDays(today, -(days - 1));
  const rec = entries.filter((e) => e.date >= since && e.date <= today);
  const short = rec.filter((e) => e.hours < SLEEP_MIN_HOURS).length;
  return { count: rec.length, average: rec.length ? round(mean(rec.map((e) => e.hours)), 1) : null, short };
}

/** Sommeil « régulièrement court » : au moins 4 nuits renseignées sur 7 jours dont 3 sous 6 h. */
export function isSleepRegularlyShort(entries: SleepEntry[], today: string): boolean {
  const s = sleepSummary(entries, today, 7);
  return s.count >= 4 && s.short >= 3;
}
