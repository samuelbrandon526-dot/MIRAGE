import { describe, expect, it } from 'vitest';
import type { Grade, Subject } from '@/types';
import {
  creditsEarned, evolution, neededAverageForTarget, neededScore, overallAverage,
  subjectAverage, subjectResults, validateGrade, bestGrade,
} from '@/services/analytics/grades';
import { base } from './helpers';

const sub = (id: string, credits: number): Subject => ({ ...base, id, name: id, color: '#000', credits });
const g = (subjectId: string, score: number, weight = 1, over: Partial<Grade> = {}): Grade => ({
  ...base, id: `${subjectId}-${score}-${weight}-${over.date ?? ''}`, subjectId, kind: 'cc', title: 't', score, max: 20, weight, counts: true, date: '2026-01-10', ...over,
});

describe('notes académiques', () => {
  it('calcule la moyenne pondérée d’une matière et ramène les barèmes sur 20', () => {
    expect(subjectAverage([g('m', 10, 1), g('m', 16, 2)])).toBe(14);
    expect(subjectAverage([g('m', 15, 1, { max: 30 } as never)])).toBe(10);
  });

  it('exclut les évaluations qui ne comptent pas (examen blanc)', () => {
    expect(subjectAverage([g('m', 10), g('m', 20, 1, { kind: 'blanc', counts: false })])).toBe(10);
    expect(subjectAverage([])).toBeNull();
  });

  it('donne le MÊME poids à toutes les matières dans la moyenne générale (les crédits ne sont jamais des coefficients)', () => {
    const subjects = [sub('a', 10), sub('b', 1)]; // crédits très différents
    const res = subjectResults(subjects, [g('a', 8), g('b', 18)]);
    expect(overallAverage(res)).toBe(13); // (8 + 18) / 2, pas pondéré par les crédits
  });

  it('calcule les crédits acquis séparément : validé dès 10/20', () => {
    const subjects = [sub('a', 6), sub('b', 4), sub('c', 2)];
    const res = subjectResults(subjects, [g('a', 10), g('b', 9.99), g('c', 15)]);
    expect(creditsEarned(res)).toEqual({ earned: 8, total: 12 });
    expect(res[0].validated).toBe(true);
    expect(res[1].validated).toBe(false);
  });

  it('ignore les matières sans note dans la moyenne générale', () => {
    expect(overallAverage(subjectResults([sub('a', 1), sub('b', 1)], [g('a', 12)]))).toBe(12);
    expect(overallAverage(subjectResults([sub('a', 1)], []))).toBeNull();
  });

  it('calcule la note nécessaire pour atteindre une cible', () => {
    // moyenne actuelle 10 (poids 1) ; prochaine éval de poids 1 ; cible 12 → il faut 14
    expect(neededScore([g('m', 10)], 12, 1)).toBe(14);
    expect(neededScore([], 12, 1)).toBe(12);
    expect(neededScore([g('m', 10)], 12, 0)).toBeNull();
  });

  it('calcule la moyenne à obtenir dans les matières restantes pour la cible générale', () => {
    const res = subjectResults([sub('a', 1), sub('b', 1), sub('c', 1)], [g('a', 10)]);
    expect(neededAverageForTarget(res, 12)).toBe(13); // (12*3 - 10) / 2
    expect(neededAverageForTarget(subjectResults([sub('a', 1)], [g('a', 10)]), 12)).toBeNull();
  });

  it('retrace l’évolution et la meilleure note', () => {
    const gs = [g('m', 10, 1, { date: '2026-01-01' }), g('m', 14, 1, { date: '2026-02-01' }), g('m', 18, 1, { date: '2026-03-01' })];
    expect(evolution(gs).map((p) => p.value)).toEqual([10, 12, 14]);
    expect(bestGrade(gs)?.score).toBe(18);
  });

  it('valide les saisies', () => {
    expect(validateGrade(12, 20, 1)).toBeNull();
    expect(validateGrade(21, 20, 1)).toMatch(/entre 0 et 20/);
    expect(validateGrade(-1, 20, 1)).not.toBeNull();
    expect(validateGrade(10, 0, 1)).not.toBeNull();
    expect(validateGrade(10, 20, 0)).not.toBeNull();
  });
});
