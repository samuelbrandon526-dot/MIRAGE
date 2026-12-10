import type { CalendarEvent, Exam, Task, Td } from '@/types';
import { addDays, diffDays, isoWeekday, minutesOfTime } from '@/utils/date';

/** Événements d'un jour donné, récurrences hebdomadaires comprises, triés par heure. */
export function eventsOn(events: CalendarEvent[], day: string): CalendarEvent[] {
  return events
    .filter((e) => {
      if (e.date === day) return true;
      if (e.recurrence === 'weekly' && day > e.date && diffDays(e.date, day) % 7 === 0) return !e.until || day <= e.until;
      return false;
    })
    .sort((a, b) => minutesOfTime(a.startTime) - minutesOfTime(b.startTime) || a.title.localeCompare(b.title));
}

export function eventsInRange(events: CalendarEvent[], from: string, to: string): Record<string, CalendarEvent[]> {
  const out: Record<string, CalendarEvent[]> = {};
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const list = eventsOn(events, d);
    if (list.length) out[d] = list;
  }
  return out;
}

export const EVENT_CATEGORIES: Record<CalendarEvent['category'], { label: string; color: string }> = {
  course: { label: 'Cours', color: '#2563EB' },
  tp: { label: 'Travaux pratiques', color: '#0EA5E9' },
  homework: { label: 'Devoir', color: '#F59E0B' },
  exam: { label: 'Examen', color: '#EF4444' },
  revision: { label: 'Révision', color: '#8B5CF6' },
  appointment: { label: 'Rendez-vous', color: '#10B981' },
  project: { label: 'Échéance projet', color: '#EC4899' },
  personal: { label: 'Personnel', color: '#64748B' },
};

/** Tri des tâches par échéance puis priorité (1 = haute). Les tâches sans échéance passent après. */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const da = a.dueDate ?? '9999-12-31';
    const db = b.dueDate ?? '9999-12-31';
    return da.localeCompare(db) || a.priority - b.priority || a.title.localeCompare(b.title);
  });
}

/** Score d'urgence : plus il est élevé, plus la tâche est prioritaire. */
export function urgencyScore(t: Task, today: string): number {
  const prio = (4 - t.priority) * 10;
  if (!t.dueDate) return prio;
  const d = diffDays(today, t.dueDate);
  const time = d < 0 ? 60 + Math.min(-d, 10) : d === 0 ? 50 : d <= 2 ? 35 : d <= 7 ? 20 : 5;
  return prio + time;
}

export function openTasks(tasks: Task[]): Task[] {
  return tasks.filter((t) => t.status !== 'done');
}

export function examCountdown(e: Pick<Exam, 'date'>, today: string): number {
  return diffDays(today, e.date);
}

export function upcomingExams(exams: Exam[], today: string, withinDays = 365): Exam[] {
  return exams
    .filter((e) => e.date >= today && diffDays(today, e.date) <= withinDays)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
}

export function tdsPending(tds: Td[]): Td[] {
  return tds.filter((t) => t.status === 'todo' || t.status === 'done');
}

/** Jours ISO d'une semaine donnée à partir de son premier jour. */
export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function isWeekend(day: string): boolean {
  return isoWeekday(day) >= 6;
}
