import type { CalendarEvent, Chapter, Exam, Flashcard, Habit, Project, Task, Td } from '@/types';
import { diffDays, formatLong } from '@/utils/date';
import { plural } from '@/utils/text';
import type { Snapshot } from './snapshot';
import { dueStatus } from './srs';
import { eventsOn, upcomingExams, urgencyScore } from './planning';
import { habitStats } from './habits';
import { detectImbalances, type Insight } from './insights';
import { goalProgress } from './goals';

export interface Priority {
  id: string;
  label: string;
  detail?: string;
  route: string;
  score: number;
  kind: 'task' | 'revision' | 'exam' | 'homework' | 'habit' | 'project';
}

export interface Briefing {
  date: string;
  greeting: string;
  courses: CalendarEvent[];
  dueChapters: Chapter[];
  dueCards: Flashcard[];
  overdueChapters: Chapter[];
  overdueCards: Flashcard[];
  tasksToday: Task[];
  tasksOverdue: Task[];
  homework: Td[];
  exams: { exam: Exam; days: number }[];
  habitsToday: { habit: Habit; done: boolean; atRisk: boolean; streak: number }[];
  activeProjects: Project[];
  goals: { id: string; name: string; progress: number }[];
  alerts: Insight[];
  priorities: Priority[];
  /** Phrase de suggestion pour démarrer. */
  firstAction: string;
  firstActionRoute: string;
  /** 0–100 : part des éléments prévus du jour déjà réalisés. null s'il n'y a rien de prévu. */
  dailyProgress: number | null;
  summary: string;
}

export function greeting(name: string, hour: number): string {
  const base = hour < 5 ? 'Bonne nuit' : hour < 18 ? 'Bonjour' : 'Bonsoir';
  return name ? `${base}, ${name.split(/\s+/)[0]}` : base;
}

/** Génère le briefing quotidien à partir de règles locales (aucune IA, aucun réseau). */
export function buildBriefing(s: Snapshot, today: string, hour = 8): Briefing {
  const courses = eventsOn(s.events, today).filter((e) => ['course', 'tp', 'appointment', 'exam'].includes(e.category));
  const dueChapters = s.chapters.filter((c) => dueStatus(c, today) === 'today');
  const dueCards = s.flashcards.filter((c) => dueStatus(c, today) === 'today');
  const overdueChapters = s.chapters.filter((c) => dueStatus(c, today) === 'overdue');
  const overdueCards = s.flashcards.filter((c) => dueStatus(c, today) === 'overdue');

  const open = s.tasks.filter((t) => t.status !== 'done');
  const tasksOverdue = open.filter((t) => t.dueDate && t.dueDate < today);
  const tasksToday = open.filter((t) => t.dueDate === today || (!t.dueDate && t.status === 'doing'));

  const homework = s.tds
    .filter((t) => (t.status === 'todo' || t.status === 'done') && t.dueDate && diffDays(today, t.dueDate) <= 7)
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));

  const exams = upcomingExams(s.exams, today, 30).map((exam) => ({ exam, days: diffDays(today, exam.date) }));

  const habitsToday = s.habits
    .filter((h) => !h.archived)
    .map((habit) => ({ habit, st: habitStats(habit, s.habitLogs, today) }))
    .filter((x) => x.st.scheduledToday)
    .map((x) => ({ habit: x.habit, done: x.st.doneToday, atRisk: x.st.atRisk, streak: x.st.current }));

  const activeProjects = s.projects.filter((p) => p.status === 'doing' || p.status === 'todo');
  const goals = s.goals
    .filter((g) => g.status === 'active')
    .map((g) => ({ id: g.id, name: g.name, progress: goalProgress(g, s.milestones, s.tasks, s.projects) }))
    .slice(0, 5);
  const alerts = detectImbalances(s, today);

  // ───── priorités classées par score ─────
  const pr: Priority[] = [];
  for (const t of [...tasksOverdue, ...tasksToday]) {
    pr.push({ id: 't' + t.id, label: t.title, detail: t.dueDate && t.dueDate < today ? 'En retard' : undefined, route: '/planning/taches', score: 40 + urgencyScore(t, today), kind: 'task' });
  }
  const overdueTotal = overdueChapters.length + overdueCards.length;
  const dueTotal = dueChapters.length + dueCards.length;
  if (overdueTotal) pr.push({ id: 'rev-overdue', label: `Rattraper ${plural(overdueTotal, 'révision')} en retard`, route: '/etudier/revisions', score: 85, kind: 'revision' });
  if (dueTotal) pr.push({ id: 'rev-due', label: `Faire ${plural(dueTotal, 'révision')} du jour`, route: '/etudier/revisions', score: 70, kind: 'revision' });
  for (const { exam, days } of exams) {
    if (days <= 7) pr.push({ id: 'e' + exam.id, label: `${exam.title} ${days === 0 ? 'aujourd’hui' : days === 1 ? 'demain' : `dans ${days} jours`}`, route: '/etudier/examens', score: 120 - days * 6, kind: 'exam' });
  }
  for (const td of homework) {
    const d = diffDays(today, td.dueDate!);
    pr.push({ id: 'h' + td.id, label: `Rendre : ${td.topic}`, detail: d < 0 ? 'En retard' : d === 0 ? 'Aujourd’hui' : `Dans ${d} j`, route: '/etudier/tds', score: 90 - Math.max(0, d) * 8, kind: 'homework' });
  }
  for (const h of habitsToday.filter((x) => x.atRisk)) {
    pr.push({ id: 'ha' + h.habit.id, label: `Ne pas rater deux fois : ${h.habit.name}`, detail: h.habit.minimalVersion ? `Version minimale : ${h.habit.minimalVersion}` : undefined, route: '/progres/habitudes', score: 75, kind: 'habit' });
  }
  pr.sort((a, b) => b.score - a.score);
  const priorities = pr.slice(0, 5);

  const first = priorities[0];
  let firstAction = 'Rien d’urgent : choisissez une tâche ou un projet et lancez le Mode Focus.';
  let firstActionRoute = '/plus/focus';
  if (first) {
    firstAction = first.label;
    firstActionRoute = first.route;
  } else if (habitsToday.some((h) => !h.done)) {
    const h = habitsToday.find((x) => !x.done)!;
    firstAction = `Commencer par l’habitude « ${h.habit.name} »`;
    firstActionRoute = '/progres/habitudes';
  }

  // Progression du jour : habitudes faites + tâches terminées aujourd'hui + révisions faites aujourd'hui
  const doneTasksToday = s.tasks.filter((t) => t.status === 'done' && t.completedAt && t.completedAt.slice(0, 10) === today).length;
  const revsToday = s.revisions.filter((r) => r.date === today).length;
  const habitsDoneToday = habitsToday.filter((h) => h.done).length;
  const planned = tasksToday.length + tasksOverdue.length + dueTotal + overdueTotal + habitsToday.length + doneTasksToday + revsToday;
  const done = doneTasksToday + revsToday + habitsDoneToday;
  const dailyProgress = planned === 0 ? null : Math.min(100, Math.round((done / planned) * 100));

  const parts: string[] = [];
  if (courses.length) parts.push(plural(courses.length, 'cours/rendez-vous'));
  if (dueTotal + overdueTotal) parts.push(plural(dueTotal + overdueTotal, 'révision'));
  if (tasksToday.length + tasksOverdue.length) parts.push(plural(tasksToday.length + tasksOverdue.length, 'tâche'));
  if (habitsToday.length) parts.push(plural(habitsToday.length, 'habitude'));
  const summary = parts.length ? `${formatLong(today)} — au programme : ${parts.join(', ')}.` : `${formatLong(today)} — journée libre : rien de planifié.`;

  return {
    date: today,
    greeting: greeting(s.settings.name, hour),
    courses,
    dueChapters,
    dueCards,
    overdueChapters,
    overdueCards,
    tasksToday,
    tasksOverdue,
    homework,
    exams,
    habitsToday,
    activeProjects,
    goals,
    alerts,
    priorities,
    firstAction,
    firstActionRoute,
    dailyProgress,
    summary,
  };
}
