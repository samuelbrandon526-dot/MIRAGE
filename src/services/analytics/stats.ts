import { addDays, dayOfIso, monthKey } from '@/utils/date';
import { sum } from '@/utils/text';
import type { Snapshot } from './snapshot';
import { MAX_STAGE } from './srs';
import { habitStats } from './habits';

export interface Stats {
  revisions: number;
  chaptersMastered: number;
  booksFinished: number;
  pagesRead: number;
  projectsDone: number;
  skillsDeveloped: number;
  habitsDone: number;
  tasksDone: number;
  goalsDone: number;
}

/** Un chapitre est « maîtrisé » quand il atteint au moins le palier J+30 (stage ≥ 5). */
export const MASTERED_STAGE = 5;

export function computeStats(s: Snapshot, from?: string, to?: string): Stats {
  const inRange = (d?: string) => !!d && (!from || d >= from) && (!to || d <= to);
  return {
    revisions: s.revisions.filter((r) => inRange(r.date)).length,
    chaptersMastered: s.chapters.filter((c) => (c.stage ?? 0) >= MASTERED_STAGE && (!from || inRange(c.lastReviewed))).length,
    booksFinished: s.books.filter((b) => b.status === 'finished' && (!from || inRange(b.finishedAt))).length,
    pagesRead: sum(s.readingLogs.filter((r) => inRange(r.date)).map((r) => Math.max(0, r.toPage - r.fromPage))),
    projectsDone: s.projects.filter((p) => p.status === 'done' && (!from || inRange(dayOfIso(p.updatedAt)))).length,
    skillsDeveloped: s.skills.filter((k) => k.level > 0).length,
    habitsDone: s.habitLogs.filter((h) => inRange(h.date)).length,
    tasksDone: s.tasks.filter((t) => t.status === 'done' && (!from || inRange(t.completedAt && dayOfIso(t.completedAt)))).length,
    goalsDone: s.goals.filter((g) => g.status === 'done').length,
  };
}

/** Progression mensuelle sur les n derniers mois. */
export function monthlyProgress(s: Snapshot, months: string[]) {
  return months.map((m) => {
    const rev = s.revisions.filter((r) => monthKey(r.date) === m).length;
    const habits = s.habitLogs.filter((h) => monthKey(h.date) === m).length;
    const tasks = s.tasks.filter((t) => t.completedAt && monthKey(dayOfIso(t.completedAt)) === m).length;
    const pages = sum(s.readingLogs.filter((r) => monthKey(r.date) === m).map((r) => Math.max(0, r.toPage - r.fromPage)));
    return { month: m, revisions: rev, habits, tasks, pages };
  });
}

/** Courbe de maîtrise d'un chapitre : stage après chaque révision. */
export function chapterCurve(s: Snapshot, chapterId: string): { date: string; value: number }[] {
  return s.revisions
    .filter((r) => r.targetType === 'chapter' && r.targetId === chapterId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((r) => ({ date: r.date, value: Math.round((r.stageAfter / MAX_STAGE) * 100) }));
}

export interface Records {
  longestHabitStreak: { name: string; days: number } | null;
  bestDayRevisions: { date: string; count: number } | null;
  bestToeic: number | null;
  longestBook: { title: string; pages: number } | null;
}

export function computeRecords(s: Snapshot, today: string): Records {
  let longest: Records['longestHabitStreak'] = null;
  for (const h of s.habits) {
    const st = habitStats(h, s.habitLogs, today);
    if (st.best > (longest?.days ?? 0)) longest = { name: h.name, days: st.best };
  }
  const perDay: Record<string, number> = {};
  s.revisions.forEach((r) => (perDay[r.date] = (perDay[r.date] ?? 0) + 1));
  const bestDay = Object.entries(perDay).sort((a, b) => b[1] - a[1])[0];
  const toeic = s.toeicTests.map((t) => t.listening + t.reading);
  const fin = s.books.filter((b) => b.status === 'finished').sort((a, b) => b.totalPages - a.totalPages)[0];
  return {
    longestHabitStreak: longest,
    bestDayRevisions: bestDay ? { date: bestDay[0], count: bestDay[1] } : null,
    bestToeic: toeic.length ? Math.max(...toeic) : null,
    longestBook: fin ? { title: fin.title, pages: fin.totalPages } : null,
  };
}

export const lastNDays = (today: string, n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
