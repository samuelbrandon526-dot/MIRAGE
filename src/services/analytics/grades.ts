import type { Grade, Subject } from '@/types';
import { mean, round } from '@/utils/text';

export const PASS_MARK = 10;

/** Ramène une note sur 20. */
export const on20 = (g: Pick<Grade, 'score' | 'max'>): number => (g.max > 0 ? (g.score / g.max) * 20 : 0);

/** Évaluations qui comptent dans la moyenne (les examens blancs sont exclus par défaut). */
export const counted = (grades: Grade[]) => grades.filter((g) => g.counts);

/** Moyenne pondérée d'une matière (poids = poids de l'évaluation dans la matière). */
export function subjectAverage(grades: Grade[]): number | null {
  const gs = counted(grades).filter((g) => g.weight > 0);
  const w = gs.reduce((s, g) => s + g.weight, 0);
  if (!gs.length || w === 0) return null;
  return round(gs.reduce((s, g) => s + on20(g) * g.weight, 0) / w);
}

export interface SubjectResult {
  subject: Subject;
  average: number | null;
  validated: boolean;
  gradesCount: number;
  best: Grade | null;
}

export function subjectResults(subjects: Subject[], grades: Grade[]): SubjectResult[] {
  return subjects.map((subject) => {
    const gs = grades.filter((g) => g.subjectId === subject.id);
    const average = subjectAverage(gs);
    const cs = counted(gs);
    const best = cs.length ? cs.reduce((a, b) => (on20(b) > on20(a) ? b : a)) : null;
    return { subject, average, validated: average !== null && average >= PASS_MARK, gradesCount: gs.length, best };
  });
}

/**
 * Moyenne générale : toutes les matières notées ont le MÊME poids.
 * Les crédits ne sont JAMAIS utilisés comme coefficients.
 */
export function overallAverage(results: SubjectResult[]): number | null {
  const avs = results.filter((r) => r.average !== null).map((r) => r.average as number);
  return avs.length ? round(mean(avs)) : null;
}

/** Crédits acquis : somme des crédits des matières validées (≥ 10/20). Calcul indépendant de la moyenne. */
export function creditsEarned(results: SubjectResult[]): { earned: number; total: number } {
  let earned = 0;
  let total = 0;
  for (const r of results) {
    const c = r.subject.credits ?? 0;
    total += c;
    if (r.validated) earned += c;
  }
  return { earned, total };
}

/** Note (sur 20) à obtenir à la prochaine évaluation de poids `nextWeight` pour atteindre `target` dans la matière. */
export function neededScore(grades: Grade[], target: number, nextWeight = 1): number | null {
  if (nextWeight <= 0) return null;
  const gs = counted(grades).filter((g) => g.weight > 0);
  const w = gs.reduce((s, g) => s + g.weight, 0);
  const acc = gs.reduce((s, g) => s + on20(g) * g.weight, 0);
  return round((target * (w + nextWeight) - acc) / nextWeight);
}

/**
 * Moyenne qu'il faut obtenir dans les matières restantes (non encore notées) pour atteindre
 * la cible de moyenne générale, toutes matières à poids égal.
 */
export function neededAverageForTarget(results: SubjectResult[], target: number): number | null {
  const noted = results.filter((r) => r.average !== null);
  const remaining = results.length - noted.length;
  if (remaining === 0) return null;
  const sumNoted = noted.reduce((s, r) => s + (r.average as number), 0);
  return round((target * results.length - sumNoted) / remaining);
}

/** Évolution de la moyenne cumulée d'une matière, évaluation après évaluation (ordre chronologique). */
export function evolution(grades: Grade[]): { date: string; value: number }[] {
  const sorted = counted(grades).sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((_, i) => ({ date: sorted[i].date, value: subjectAverage(sorted.slice(0, i + 1)) as number }));
}

/** Évolution de la moyenne générale dans le temps. */
export function overallEvolution(subjects: Subject[], grades: Grade[]): { date: string; value: number }[] {
  const dates = Array.from(new Set(counted(grades).map((g) => g.date))).sort();
  const out: { date: string; value: number }[] = [];
  for (const d of dates) {
    const upto = grades.filter((g) => g.date <= d);
    const avg = overallAverage(subjectResults(subjects, upto));
    if (avg !== null) out.push({ date: d, value: avg });
  }
  return out;
}

export function bestGrade(grades: Grade[]): Grade | null {
  const cs = counted(grades);
  return cs.length ? cs.reduce((a, b) => (on20(b) > on20(a) ? b : a)) : null;
}

/** Validation d'une note saisie. Retourne un message d'erreur ou null. */
export function validateGrade(score: number, max: number, weight: number): string | null {
  if (!Number.isFinite(score) || !Number.isFinite(max)) return 'Note invalide';
  if (max <= 0) return 'Le barème doit être supérieur à 0';
  if (score < 0 || score > max) return `La note doit être comprise entre 0 et ${max}`;
  if (!Number.isFinite(weight) || weight <= 0) return 'Le poids doit être supérieur à 0';
  return null;
}
