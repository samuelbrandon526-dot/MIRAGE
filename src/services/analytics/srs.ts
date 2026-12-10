import type { Rating, SrsState } from '@/types';
import { addDays, diffDays } from '@/utils/date';
import { clamp } from '@/utils/text';

/** Intervalles de base du cycle de révision (J+1 … J+120). */
export const INTERVALS = [1, 3, 7, 14, 30, 60, 120] as const;
export const MAX_STAGE = INTERVALS.length;

export const RATING_LABELS: Record<Rating, string> = {
  easy: 'Facile',
  medium: 'Moyen',
  hard: 'Difficile',
  forgot: 'Oublié',
};

export function newSrs(today: string): SrsState {
  // Notion apprise aujourd'hui : première révision à J+1.
  return { stage: 0, ease: 1, due: addDays(today, 1), reps: 0, lapses: 0 };
}

const EASE_DELTA: Record<Rating, number> = { easy: 0.1, medium: 0, hard: -0.15, forgot: -0.2 };

/**
 * Calcule le nouvel état après une révision.
 * - Facile  : avance de 2 crans.
 * - Moyen   : avance d'1 cran.
 * - Difficile : n'avance pas, intervalle raccourci.
 * - Oublié  : recule de 3 crans et re-programme à J+1.
 * L'intervalle est l'intervalle de base multiplié par un facteur d'aisance (0,8 – 1,6) appris au fil des révisions.
 */
export function schedule(
  state: Partial<SrsState> | undefined,
  rating: Rating,
  today: string,
): { state: SrsState; intervalDays: number; stageBefore: number } {
  const stage = state?.stage ?? 0;
  const ease0 = state?.ease ?? 1;
  const ease = clamp(Math.round((ease0 + EASE_DELTA[rating]) * 100) / 100, 0.8, 1.6);

  let next: number;
  let interval: number;
  switch (rating) {
    case 'easy':
      next = Math.min(MAX_STAGE, stage + 2);
      interval = Math.round(INTERVALS[next - 1] * ease);
      break;
    case 'medium':
      next = Math.min(MAX_STAGE, stage + 1);
      interval = Math.round(INTERVALS[next - 1] * ease);
      break;
    case 'hard':
      next = Math.max(1, stage);
      interval = Math.round(INTERVALS[next - 1] * 0.6 * ease);
      break;
    case 'forgot':
    default:
      next = Math.max(0, stage - 3);
      interval = 1;
      break;
  }
  interval = Math.max(1, interval);
  return {
    stageBefore: stage,
    intervalDays: interval,
    state: {
      stage: next,
      ease,
      due: addDays(today, interval),
      lastReviewed: today,
      reps: (state?.reps ?? 0) + (rating === 'forgot' ? 0 : 1),
      lapses: (state?.lapses ?? 0) + (rating === 'forgot' ? 1 : 0),
    },
  };
}

/** Niveau de maîtrise 0–100 déduit du cycle. */
export function masteryOf(s?: Partial<SrsState>): number {
  if (!s || s.reps === undefined || s.stage === undefined) return 0;
  return Math.round((s.stage / MAX_STAGE) * 100);
}

export type DueStatus = 'overdue' | 'today' | 'upcoming' | 'none';
export function dueStatus(s: Partial<SrsState> | undefined, today: string): DueStatus {
  if (!s?.due) return 'none';
  if (s.due < today) return 'overdue';
  if (s.due === today) return 'today';
  return 'upcoming';
}
export function overdueDays(s: Partial<SrsState> | undefined, today: string): number {
  return s?.due && s.due < today ? diffDays(s.due, today) : 0;
}
/** Prévisualise les intervalles proposés pour chaque réponse. */
export function previewIntervals(state: Partial<SrsState> | undefined, today: string): Record<Rating, number> {
  const out = {} as Record<Rating, number>;
  (['easy', 'medium', 'hard', 'forgot'] as Rating[]).forEach((r) => (out[r] = schedule(state, r, today).intervalDays));
  return out;
}
