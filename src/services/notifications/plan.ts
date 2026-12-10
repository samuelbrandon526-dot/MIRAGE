import { addDays, dateTime, diffDays, formatShort, minutesOfTime } from '@/utils/date';
import { hashInt } from '@/utils/id';
import { plural } from '@/utils/text';
import type { Snapshot } from '../analytics/snapshot';
import { eventsOn } from '../analytics/planning';
import { isScheduled } from '../analytics/habits';
import { overdueRevisionCount } from '../analytics/insights';

export type NotifKind = 'daily' | 'revision' | 'homework' | 'exam' | 'habit' | 'event' | 'book' | 'task';

export interface PlannedNotification {
  /** Identifiant entier stable (Android) dérivé d'une clé logique. */
  id: number;
  key: string;
  kind: NotifKind;
  title: string;
  body: string;
  at: Date;
  route: string;
}

export const HORIZON_DAYS = 30;
export const MAX_NOTIFICATIONS = 180;

export function isOnVacation(day: string, start?: string, end?: string): boolean {
  if (!start) return false;
  return day >= start && day <= (end || start);
}

/**
 * Construit la liste (pure et déterministe) des notifications à programmer sur les 30 prochains jours.
 * Les dates sont construites à l'heure locale de l'appareil : un changement de fuseau est donc corrigé
 * à la prochaine reprogrammation (au lancement et à la reprise de l'application).
 */
export function buildNotificationPlan(s: Snapshot, now: Date, horizon = HORIZON_DAYS): PlannedNotification[] {
  const st = s.settings;
  if (!st.notifEnabled) return [];
  const out: PlannedNotification[] = [];
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const push = (key: string, kind: NotifKind, day: string, time: string, title: string, body: string, route: string) => {
    if (isOnVacation(day, st.vacationStart, st.vacationEnd)) return;
    const at = dateTime(day, time);
    if (at.getTime() <= now.getTime() + 30_000) return;
    out.push({ id: hashInt(key), key, kind, title, body, at, route });
  };

  // Rappel quotidien (briefing)
  for (let i = 0; i <= horizon; i++) {
    const day = addDays(today, i);
    push(`daily-${day}`, 'daily', day, st.dailyTime, 'MIRAGE — votre journée', 'Ouvrez votre briefing quotidien.', '/briefing');
  }

  // Révisions : un rappel par jour où des révisions sont dues (17 h)
  if (st.notifReviews) {
    const items = [...s.chapters, ...s.flashcards].filter((x) => x.due);
    for (let i = 0; i <= horizon; i++) {
      const day = addDays(today, i);
      const n = items.filter((x) => (i === 0 ? (x.due as string) <= day : x.due === day)).length;
      if (n > 0) push(`rev-${day}`, 'revision', day, '17:00', 'Révisions du jour', `${plural(n, 'révision')} à faire.`, '/etudier/revisions');
    }
    // Les révisions en retard sont rappelées chaque soir pendant 3 jours
    const overdue = overdueRevisionCount(s, today);
    if (overdue > 0) for (let i = 1; i <= 3; i++) push(`rev-overdue-${addDays(today, i)}`, 'revision', addDays(today, i), '18:30', 'Révisions en retard', `${plural(overdue, 'révision')} en retard : un petit rattrapage ?`, '/etudier/revisions');
  }

  // Devoirs (TD) : la veille à 18 h et le jour même à 8 h
  if (st.notifHomework) {
    for (const td of s.tds) {
      if (!td.dueDate || td.status === 'submitted' || td.status === 'corrected') continue;
      const topic = td.topic;
      push(`td-${td.id}-1`, 'homework', addDays(td.dueDate, -1), '18:00', 'Devoir à rendre demain', topic, '/etudier/tds');
      push(`td-${td.id}-0`, 'homework', td.dueDate, '08:00', 'Devoir à rendre aujourd’hui', topic, '/etudier/tds');
    }
    for (const t of s.tasks) {
      if (t.status === 'done' || !t.reminder || !t.dueDate) continue;
      push(`task-${t.id}`, 'task', t.dueDate, '08:00', 'Tâche à faire aujourd’hui', t.title, '/planning/taches');
    }
  }

  // Examens : J-7, J-3, J-1 (et le jour même)
  if (st.notifExams) {
    for (const e of s.exams) {
      for (const d of [7, 3, 1, 0]) {
        const subject = s.subjects.find((x) => x.id === e.subjectId)?.name;
        const label = d === 0 ? 'aujourd’hui' : d === 1 ? 'demain' : `dans ${d} jours`;
        push(`exam-${e.id}-${d}`, 'exam', addDays(e.date, -d), d === 0 ? '07:00' : '09:00', `Examen ${label}`, `${e.title}${subject ? ` (${subject})` : ''}${e.time ? ` à ${e.time}` : ''}${e.room ? ` — salle ${e.room}` : ''}`, '/etudier/examens');
      }
    }
  }

  // Habitudes avec rappel (14 prochains jours)
  if (st.notifHabits) {
    for (const h of s.habits) {
      if (h.archived || !h.reminder || !h.time) continue;
      for (let i = 0; i <= Math.min(horizon, 14); i++) {
        const day = addDays(today, i);
        if (!isScheduled(h, day)) continue;
        if (i === 0 && s.habitLogs.some((l) => l.habitId === h.id && l.date === day)) continue;
        push(`habit-${h.id}-${day}`, 'habit', day, h.time, `Habitude : ${h.name}`, h.minimalVersion ? `Version minimale : ${h.minimalVersion}` : 'C’est le moment.', '/progres/habitudes');
      }
    }
  }

  // Événements du planning avec rappel
  for (const e of s.events) {
    if (e.reminderMinutes === undefined || e.reminderMinutes < 0) continue;
    for (let i = 0; i <= horizon; i++) {
      const day = addDays(today, i);
      if (!eventsOn([e], day).length) continue;
      const startMin = minutesOfTime(e.startTime ?? '08:00') - e.reminderMinutes;
      const m = Math.max(0, startMin);
      const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      push(`event-${e.id}-${day}`, 'event', day, time, e.title, e.startTime ? `À ${e.startTime}${e.location ? ` — ${e.location}` : ''}` : 'Aujourd’hui', '/planning');
    }
  }

  // Relecture des résumés de livres
  if (st.notifBooks) {
    for (const b of s.books) {
      for (const due of b.rereadDue ?? []) {
        const day = diffDays(today, due) < 0 ? today : due;
        push(`book-${b.id}-${due}`, 'book', day, '10:00', 'Relire un résumé', `« ${b.title} » — rappel du ${formatShort(due)}`, '/plus/livres');
      }
    }
  }

  out.sort((a, b) => a.at.getTime() - b.at.getTime());
  // Dédoublonnage par id (collisions de hachage improbables) puis plafond
  const seen = new Set<number>();
  const uniq = out.filter((n) => (seen.has(n.id) ? false : (seen.add(n.id), true)));
  return uniq.slice(0, MAX_NOTIFICATIONS);
}
