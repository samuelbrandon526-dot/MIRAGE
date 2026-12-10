import type { Aspiration, Book, Chapter, Flashcard, Goal, Habit, Rating, Task, Td } from '@/types';
import { getDb } from '@/database/database';
import { addDays, dayOfIso, isoNow, todayStr } from '@/utils/date';
import { clamp } from '@/utils/text';
import { masteryOf, newSrs, schedule } from './analytics/srs';

/** Actions métier qui touchent plusieurs tables. Toutes passent par la couche d'accès (historique, intégrité). */

// ───── Études ─────
export function createChapter(data: Omit<Chapter, 'id' | 'createdAt' | 'updatedAt' | 'stage' | 'ease' | 'due' | 'reps' | 'lapses'>, today = todayStr()): Chapter {
  return getDb().insert('chapters', { ...data, ...newSrs(today) } as never);
}
export function createFlashcard(data: Pick<Flashcard, 'question' | 'answer' | 'subjectId' | 'chapterId'>, today = todayStr()): Flashcard {
  return getDb().insert('flashcards', { ...data, ...newSrs(today), mastery: 0 } as never);
}

/** Enregistre une révision de chapitre ou de fiche et reprogramme la prochaine échéance. */
export function reviewItem(
  targetType: 'chapter' | 'flashcard',
  id: string,
  rating: Rating,
  today = todayStr(),
): { nextDue: string; intervalDays: number } {
  const db = getDb();
  const item = targetType === 'chapter' ? db.get('chapters', id) : db.get('flashcards', id);
  if (!item) throw new Error('Élément à réviser introuvable');
  const res = schedule(item, rating, today);
  return db.batch(() => {
    const patch = { ...res.state, mastery: masteryOf({ ...res.state, reps: Math.max(1, res.state.reps) }) };
    if (targetType === 'chapter') db.update('chapters', id, patch as Partial<Chapter>);
    else db.update('flashcards', id, patch as Partial<Flashcard>);
    const chapterId = targetType === 'chapter' ? id : (item as Flashcard).chapterId;
    const subjectId = (item as Chapter | Flashcard).subjectId;
    db.insert('revisions', {
      targetType,
      targetId: id,
      subjectId,
      chapterId,
      date: today,
      rating,
      stageBefore: res.stageBefore,
      stageAfter: res.state.stage,
      intervalDays: res.intervalDays,
    });
    return { nextDue: res.state.due!, intervalDays: res.intervalDays };
  });
}

/** Transforme les exercices difficiles d'un TD en fiches de révision (sans doublon). */
export function tdHardToCards(td: Td, today = todayStr()): number {
  const db = getDb();
  const existing = new Set(db.all('flashcards').map((f) => f.question));
  let n = 0;
  db.batch(() => {
    for (const ex of td.hardExercises ?? []) {
      const q = `TD « ${td.topic} » — ${ex}`;
      if (existing.has(q)) continue;
      createFlashcard({ question: q, answer: 'À rédiger : méthode et correction de l’exercice.', subjectId: td.subjectId }, today);
      n++;
    }
  });
  return n;
}

// ───── Tâches ─────
export function setTaskStatus(task: Task, status: Task['status']): Task {
  const db = getDb();
  return db.update('tasks', task.id, { status, completedAt: status === 'done' ? isoNow() : undefined });
}

// ───── Habitudes ─────
/** Coche / décoche une habitude pour un jour. Retourne true si elle est maintenant cochée. */
export function toggleHabit(habit: Habit, day = todayStr(), status: 'done' | 'minimal' = 'done'): boolean {
  const db = getDb();
  const existing = db.where('habitLogs', (l) => l.habitId === habit.id && l.date === day)[0];
  if (existing) {
    db.remove('habitLogs', existing.id);
    return false;
  }
  db.insert('habitLogs', { habitId: habit.id, date: day, status });
  return true;
}

// ───── Livres ─────
export const REREAD_OFFSETS = [7, 30, 90, 180];

export function updateBookProgress(book: Book, newPage: number, note?: string, today = todayStr()): Book {
  const db = getDb();
  const page = clamp(Math.round(newPage), 0, book.totalPages);
  return db.batch(() => {
    if (page !== book.currentPage) {
      db.insert('readingLogs', { bookId: book.id, date: today, fromPage: book.currentPage, toPage: page, note });
    }
    const finished = page >= book.totalPages && book.totalPages > 0;
    return db.update('books', book.id, {
      currentPage: page,
      status: finished ? 'finished' : 'reading',
      startedAt: book.startedAt ?? today,
      finishedAt: finished ? today : undefined,
      rereadDue: finished ? REREAD_OFFSETS.map((o) => addDays(today, o)) : undefined,
      rereadsDone: finished ? 0 : book.rereadsDone,
    });
  });
}

/** Marque la relecture du résumé comme faite : retire le plus ancien rappel. */
export function markRereadDone(book: Book): Book {
  const rest = (book.rereadDue ?? []).slice(1);
  return getDb().update('books', book.id, { rereadDue: rest, rereadsDone: (book.rereadsDone ?? 0) + 1 });
}

// ───── Objectifs ─────
/** Convertit une aspiration en objectif et conserve le lien. */
export function aspirationToGoal(a: Aspiration, domain = 'Personnel'): Goal {
  const db = getDb();
  return db.batch(() => {
    const goal = db.insert('goals', {
      name: a.title,
      description: a.text,
      domain,
      priority: 2,
      status: 'active',
      startDate: todayStr(),
      why: '',
    });
    db.update('aspirations', a.id, { goalId: goal.id });
    return goal;
  });
}

export function toggleMilestone(id: string): void {
  const db = getDb();
  const m = db.get('milestones', id);
  if (!m) return;
  db.update('milestones', id, { done: !m.done, doneAt: !m.done ? isoNow() : undefined });
}

export function logSkill(skillId: string, level: number, hoursAdded: number, note?: string, today = todayStr()) {
  const db = getDb();
  const sk = db.get('skills', skillId);
  if (!sk) return;
  db.batch(() => {
    db.update('skills', skillId, { level: clamp(Math.round(level), 0, 100), hours: Math.max(0, sk.hours + Math.max(0, hoursAdded)) });
    db.insert('skillLogs', { skillId, date: today, level: clamp(Math.round(level), 0, 100), hoursAdded: Math.max(0, hoursAdded), note });
  });
}

export const taskCompletedDay = (t: Task) => (t.completedAt ? dayOfIso(t.completedAt) : undefined);
