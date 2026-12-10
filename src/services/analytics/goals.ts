import type { Goal, Milestone, Project, Task } from '@/types';
import { clamp, mean } from '@/utils/text';
import { dayOfIso, diffDays } from '@/utils/date';

export function projectProgress(p: Project, tasks: Task[]): number {
  if (p.status === 'done') return 100;
  const parts: number[] = [];
  if (p.steps.length) parts.push(p.steps.filter((s) => s.done).length / p.steps.length);
  if (p.milestones.length) parts.push(p.milestones.filter((m) => m.done).length / p.milestones.length);
  const pt = tasks.filter((t) => t.projectId === p.id);
  if (pt.length) parts.push(pt.filter((t) => t.status === 'done').length / pt.length);
  return parts.length ? Math.round(mean(parts) * 100) : 0;
}

/**
 * Progression d'un objectif : manuelle si renseignée, sinon moyenne de
 * jalons (fait/total), tâches rattachées et projets rattachés.
 */
export function goalProgress(goal: Goal, milestones: Milestone[], tasks: Task[], projects: Project[]): number {
  if (goal.status === 'done') return 100;
  if (goal.manualProgress !== undefined) return clamp(Math.round(goal.manualProgress), 0, 100);
  const parts: number[] = [];
  const ms = milestones.filter((m) => m.goalId === goal.id);
  if (ms.length) parts.push(ms.filter((m) => m.done).length / ms.length);
  const ts = tasks.filter((t) => t.goalId === goal.id);
  if (ts.length) parts.push(ts.filter((t) => t.status === 'done').length / ts.length);
  const ps = projects.filter((p) => p.goalId === goal.id);
  if (ps.length) parts.push(mean(ps.map((p) => projectProgress(p, tasks) / 100)));
  return parts.length ? Math.round(mean(parts) * 100) : 0;
}

/** Dernière activité connue sur un objectif (jalon coché, tâche terminée/modifiée, projet modifié). */
export function goalLastActivity(goal: Goal, milestones: Milestone[], tasks: Task[], projects: Project[]): string {
  const stamps: string[] = [goal.createdAt, goal.startDate ? goal.startDate + 'T12:00:00Z' : ''];
  for (const m of milestones) if (m.goalId === goal.id && m.doneAt) stamps.push(m.doneAt);
  for (const t of tasks) if (t.goalId === goal.id) stamps.push(t.completedAt ?? t.updatedAt);
  for (const p of projects) if (p.goalId === goal.id) stamps.push(p.updatedAt);
  stamps.push(goal.manualProgress !== undefined ? goal.updatedAt : '');
  return dayOfIso(stamps.filter(Boolean).sort().pop()!);
}

/** Un objectif actif est stagnant s'il n'a eu aucune activité depuis `days` jours. */
export function isGoalStagnant(goal: Goal, milestones: Milestone[], tasks: Task[], projects: Project[], today: string, days: number): boolean {
  if (goal.status !== 'active') return false;
  return diffDays(goalLastActivity(goal, milestones, tasks, projects), today) >= days;
}

export function projectLastActivity(p: Project, tasks: Task[]): string {
  const stamps = [p.updatedAt, p.createdAt];
  for (const t of tasks) if (t.projectId === p.id) stamps.push(t.completedAt ?? t.updatedAt);
  return dayOfIso(stamps.sort().pop()!);
}
