import type { ToeicTest } from '@/types';

export const TOEIC_SECTION_MAX = 495;
export const TOEIC_MAX = 990;

export const totalScore = (t: Pick<ToeicTest, 'listening' | 'reading'>) => t.listening + t.reading;

/** Section TOEIC valide : 5 à 495, par pas de 5. */
export function validateSection(n: number): string | null {
  if (!Number.isInteger(n)) return 'Score entier attendu';
  if (n < 5 || n > TOEIC_SECTION_MAX) return 'Chaque section est notée de 5 à 495';
  if (n % 5 !== 0) return 'Les scores TOEIC vont de 5 en 5';
  return null;
}

/** Repères indicatifs (échelle CECRL publiée par ETS pour le TOEIC Listening & Reading). */
export function cefrLevel(total: number): string {
  if (total >= 945) return 'C1';
  if (total >= 785) return 'B2';
  if (total >= 550) return 'B1';
  if (total >= 225) return 'A2';
  if (total >= 120) return 'A1';
  return 'Sous A1';
}

export function progression(tests: ToeicTest[]): { date: string; value: number }[] {
  return [...tests].sort((a, b) => a.date.localeCompare(b.date)).map((t) => ({ date: t.date, value: totalScore(t) }));
}
