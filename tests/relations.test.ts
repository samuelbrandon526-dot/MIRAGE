import { beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '@/database/database';
import { goalProgress, isGoalStagnant, projectProgress } from '@/services/analytics/goals';
import { aspirationToGoal, setTaskStatus, toggleMilestone } from '@/services/actions';
import { freshDb } from './helpers';

let db: Database;
beforeEach(async () => {
  db = await freshDb();
});

describe('chaîne VISION → OBJECTIFS → JALONS → PROJETS → TÂCHES', () => {
  function build() {
    const vision = db.insert('visionCards', { title: 'Devenir ingénieur', progress: 0 });
    const goal = db.insert('goals', { name: 'Valider L1', domain: 'Études', priority: 1, status: 'active', visionCardId: vision.id });
    db.update('visionCards', vision.id, { goalId: goal.id });
    const m1 = db.insert('milestones', { goalId: goal.id, title: 'S1', done: false });
    db.insert('milestones', { goalId: goal.id, title: 'S2', done: false });
    const project = db.insert('projects', { name: 'Projet', category: 'academique', status: 'doing', goalId: goal.id, steps: [{ id: 'a', text: 'a', done: true }, { id: 'b', text: 'b', done: false }], milestones: [], resources: [] });
    const t1 = db.insert('tasks', { title: 'T1', priority: 1, status: 'todo', projectId: project.id, goalId: goal.id, milestoneId: m1.id });
    db.insert('tasks', { title: 'T2', priority: 2, status: 'todo', projectId: project.id });
    return { vision, goal, m1, project, t1 };
  }

  it('relie les entités entre elles', () => {
    const { goal, project, t1, vision } = build();
    expect(db.get('visionCards', vision.id)?.goalId).toBe(goal.id);
    expect(db.where('projects', (p) => p.goalId === goal.id)).toHaveLength(1);
    expect(db.where('tasks', (t) => t.projectId === project.id)).toHaveLength(2);
    expect(db.get('tasks', t1.id)?.goalId).toBe(goal.id);
  });

  it('calcule la progression du projet à partir des étapes et des tâches', () => {
    const { project, t1 } = build();
    expect(projectProgress(project, db.all('tasks'))).toBe(25); // moyenne(étapes 50 %, tâches 0 %)
    setTaskStatus(t1, 'done');
    expect(projectProgress(db.get('projects', project.id)!, db.all('tasks'))).toBe(50); // moyenne(50 %, 50 %)
  });

  it('calcule la progression de l’objectif à partir des jalons, tâches et projets', () => {
    const { goal, m1, t1 } = build();
    const calc = () => goalProgress(db.get('goals', goal.id)!, db.all('milestones'), db.all('tasks'), db.all('projects'));
    expect(calc()).toBe(Math.round(((0 + 0 + 0.25) / 3) * 100)); // jalons 0, tâches liées 0, projet 25 %
    toggleMilestone(m1.id);
    setTaskStatus(t1, 'done');
    expect(calc()).toBeGreaterThan(30);
    db.update('goals', goal.id, { manualProgress: 80 });
    expect(calc()).toBe(80);
    db.update('goals', goal.id, { status: 'done' });
    expect(calc()).toBe(100);
  });

  it('terminer une tâche enregistre sa date, la rouvrir l’efface', () => {
    const { t1 } = build();
    const done = setTaskStatus(t1, 'done');
    expect(done.completedAt).toBeTruthy();
    expect(setTaskStatus(done, 'todo').completedAt).toBeUndefined();
  });

  it('détecte un objectif stagnant puis le réactive après une avancée', () => {
    const { goal, m1 } = build();
    const run = (today: string) => isGoalStagnant(db.get('goals', goal.id)!, db.all('milestones'), db.all('tasks'), db.all('projects'), today, 21);
    expect(run(new Date().toISOString().slice(0, 10))).toBe(false); // vient d'être créé
    expect(run('2099-01-01')).toBe(true);
    toggleMilestone(m1.id);
    expect(run('2099-01-01')).toBe(true); // l'activité date d'aujourd'hui, très loin de 2099
    expect(run(new Date().toISOString().slice(0, 10))).toBe(false);
  });

  it('convertit une aspiration en objectif et conserve le lien', () => {
    const a = db.insert('aspirations', { date: '2026-01-01', title: 'Créer une startup', text: 'Un jour…' });
    const g = aspirationToGoal(a, 'Entrepreneuriat');
    expect(g.name).toBe('Créer une startup');
    expect(g.domain).toBe('Entrepreneuriat');
    expect(db.get('aspirations', a.id)?.goalId).toBe(g.id);
    expect(db.count('goals')).toBe(1);
  });
});
