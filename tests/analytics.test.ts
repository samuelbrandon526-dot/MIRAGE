import { describe, expect, it } from 'vitest';
import type { Habit } from '@/types';
import { buildBriefing } from '@/services/analytics/briefing';
import { detectImbalances } from '@/services/analytics/insights';
import { budgetStatuses, monthSummary, unusualSpending } from '@/services/analytics/finance';
import { bmr, energyBalance, isSleepRegularlyShort, tdee } from '@/services/analytics/health';
import { cefrLevel, totalScore, validateSection } from '@/services/analytics/toeic';
import { computeStats } from '@/services/analytics/stats';
import { generateReview, reviewPeriod } from '@/services/analytics/reviews';
import { eventsOn, sortTasks, urgencyScore } from '@/services/analytics/planning';
import { DEFAULT_SETTINGS } from '@/database/repositories';
import { base, snap } from './helpers';

const TODAY = '2026-03-10';
let n = 0;
const id = () => `id${++n}`;

describe('détection des déséquilibres', () => {
  it('ne produit aucune alerte sans données (rien n’est inventé)', () => {
    expect(detectImbalances(snap(), TODAY)).toEqual([]);
  });

  it('signale les révisions accumulées', () => {
    const chapters = Array.from({ length: 6 }, (_, i) => ({ ...base, id: id(), subjectId: 's', title: 'c' + i, due: '2026-03-01' }));
    const out = detectImbalances(snap({ chapters }), TODAY);
    expect(out.find((i) => i.id === 'reviews-backlog')?.title).toContain('6');
  });

  it('signale un projet sans activité, un objectif stagnant et une habitude abandonnée', () => {
    const old = '2026-01-01T00:00:00.000Z';
    const habit: Habit = { ...base, id: 'h', name: 'Sport', frequency: 'daily', startDate: '2026-01-01' };
    const out = detectImbalances(
      snap({
        projects: [{ ...base, id: 'p', name: 'Vieux projet', category: 'technique', status: 'doing', steps: [], milestones: [], resources: [], createdAt: old, updatedAt: old }],
        goals: [{ ...base, id: 'g', name: 'But', domain: 'Études', priority: 1, status: 'active', createdAt: old, updatedAt: old }],
        habits: [habit],
      }),
      TODAY,
    );
    const ids = out.map((i) => i.id);
    expect(ids).toContain('project-idle-p');
    expect(ids).toContain('goal-stagnant-g');
    expect(ids).toContain('habit-abandoned-h');
    expect(ids).toContain('domain-neglected-Études');
    expect(out.every((i) => i.action.length > 0)).toBe(true);
  });

  it('détecte les dépenses inhabituelles et le sommeil court, sans diagnostic', () => {
    const tx = (date: string, amount: number) => ({ ...base, id: id(), type: 'expense' as const, amount, category: 'Loisirs', date });
    const sleep = [5, 5.5, 4.5, 8, 5].map((h, i) => ({ ...base, id: id(), date: `2026-03-0${i + 5}`, hours: h, feeling: 2 as const }));
    const out = detectImbalances(
      snap({ transactions: [tx('2026-02-05', 10000), tx('2026-01-05', 12000), tx('2025-12-05', 11000), tx('2026-03-03', 40000)], sleep }),
      TODAY,
    );
    expect(out.find((i) => i.id === 'spending-Loisirs')).toBeDefined();
    const sl = out.find((i) => i.id === 'sleep-short')!;
    expect(sl.detail).toMatch(/pas un avis médical/);
    expect(JSON.stringify(out)).not.toMatch(/diagnostic de|trouble|dépression/i);
  });
});

describe('briefing quotidien', () => {
  it('agrège cours, révisions, tâches, examens, habitudes et propose une première action', () => {
    const s = snap({
      settings: { ...DEFAULT_SETTINGS, name: 'Brandon Samuel' },
      events: [{ ...base, id: 'e', title: 'Cours', date: '2026-03-03', startTime: '08:00', category: 'course', color: '#000', recurrence: 'weekly' }],
      chapters: [{ ...base, id: 'c1', subjectId: 's', title: 'A', due: TODAY }, { ...base, id: 'c2', subjectId: 's', title: 'B', due: '2026-03-08' }],
      tasks: [{ ...base, id: 't', title: 'Lire un article', priority: 3, status: 'todo', dueDate: TODAY }],
      exams: [{ ...base, id: 'x', title: 'Partiel', date: '2026-03-12', type: 'partiel' }],
      habits: [{ ...base, id: 'h', name: 'Lire', frequency: 'daily', startDate: '2026-03-01' }],
    });
    const b = buildBriefing(s, TODAY, 9);
    expect(b.greeting).toBe('Bonjour, Brandon');
    expect(b.courses).toHaveLength(1);
    expect(b.dueChapters).toHaveLength(1);
    expect(b.overdueChapters).toHaveLength(1);
    expect(b.tasksToday).toHaveLength(1);
    expect(b.exams[0].days).toBe(2);
    expect(b.habitsToday).toHaveLength(1);
    expect(b.priorities[0].kind).toBe('exam'); // examen dans 2 jours > tâche de priorité basse
    expect(b.firstAction).toContain('Partiel');
    expect(b.dailyProgress).toBe(0);
  });

  it('classe une tâche haute priorité due aujourd’hui avant un examen éloigné', () => {
    const s = snap({
      tasks: [{ ...base, id: 't', title: 'Rendre le rapport', priority: 1, status: 'todo', dueDate: TODAY }],
      exams: [{ ...base, id: 'x', title: 'Partiel', date: '2026-03-15', type: 'partiel' }],
    });
    expect(buildBriefing(s, TODAY).priorities.map((p) => p.kind)).toEqual(['task', 'exam']);
  });

  it('indique une journée libre quand il n’y a rien', () => {
    const b = buildBriefing(snap(), TODAY, 20);
    expect(b.greeting).toBe('Bonsoir');
    expect(b.priorities).toEqual([]);
    expect(b.dailyProgress).toBeNull();
    expect(b.summary).toMatch(/journée libre/);
  });
});

describe('finances', () => {
  const tx = (type: 'income' | 'expense', amount: number, category: string, date: string) => ({ ...base, id: id(), type, amount, category, date });
  it('calcule revenus, dépenses, solde et répartition', () => {
    const m = monthSummary([tx('income', 100000, 'Autres', '2026-03-01'), tx('expense', 30000, 'Transport', '2026-03-02'), tx('expense', 5000, 'Transport', '2026-03-03'), tx('expense', 9999, 'Transport', '2026-02-03')], '2026-03');
    expect(m).toMatchObject({ income: 100000, expense: 35000, balance: 65000 });
    expect(m.byCategory.Transport).toBe(35000);
  });
  it('alerte à 80 % puis au dépassement du budget', () => {
    const b = { ...base, id: 'b', category: 'Transport', monthlyLimit: 10000 };
    const st = (amount: number) => budgetStatuses([b], [tx('expense', amount, 'Transport', '2026-03-02')], '2026-03')[0].level;
    expect(st(7999)).toBe('ok');
    expect(st(8000)).toBe('warn');
    expect(st(10001)).toBe('over');
  });
  it('exige au moins deux mois d’historique pour parler de dépense inhabituelle', () => {
    expect(unusualSpending([tx('expense', 5000, 'Loisirs', '2026-02-02'), tx('expense', 50000, 'Loisirs', '2026-03-02')], '2026-03')).toEqual([]);
  });
});

describe('santé (estimations)', () => {
  const st = { ...DEFAULT_SETTINGS, sex: 'm' as const, age: 20, heightCm: 175, activity: 'moderate' as const };
  it('estime le métabolisme de base et la dépense énergétique (Mifflin-St Jeor)', () => {
    expect(bmr(st, 70)).toBe(Math.round(700 + 1093.75 - 100 + 5));
    expect(tdee(st, 70)).toBe(Math.round(1699 * 1.5)); // 1698,75 arrondi → 1699
    expect(bmr({ ...st, age: undefined }, 70)).toBeNull();
  });
  it('compare apports et dépense estimée', () => {
    const e = energyBalance([{ ...base, id: 'm', date: TODAY, label: 'Repas', kcal: 2000 }], st, [{ ...base, id: 'w', date: TODAY, kg: 70 }], TODAY);
    expect(e.intake).toBe(2000);
    expect(e.delta).toBe(2000 - 2549);
    expect(energyBalance([], st, [], TODAY).expenditure).toBeNull();
  });
  it('ne conclut sur le sommeil qu’avec assez de données', () => {
    const s = (h: number, d: number) => ({ ...base, id: id(), date: `2026-03-${String(d).padStart(2, '0')}`, hours: h, feeling: 3 as const });
    expect(isSleepRegularlyShort([s(5, 9), s(5, 10)], TODAY)).toBe(false);
    expect(isSleepRegularlyShort([s(5, 6), s(5, 7), s(5, 8), s(8, 9)], TODAY)).toBe(true);
  });
});

describe('TOEIC', () => {
  it('valide les sections (5–495 par pas de 5) et calcule le total sur 990', () => {
    expect(validateSection(495)).toBeNull();
    expect(validateSection(5)).toBeNull();
    expect(validateSection(500)).not.toBeNull();
    expect(validateSection(0)).not.toBeNull();
    expect(validateSection(302)).not.toBeNull();
    expect(totalScore({ listening: 400, reading: 350 })).toBe(750);
    expect(cefrLevel(750)).toBe('B1');
    expect(cefrLevel(800)).toBe('B2');
  });
});

describe('planning', () => {
  it('développe les récurrences hebdomadaires et respecte la date de fin', () => {
    const e = { ...base, id: 'e', title: 'Cours', date: '2026-03-03', startTime: '08:00', category: 'course' as const, color: '#000', recurrence: 'weekly' as const, until: '2026-03-17' };
    expect(eventsOn([e], '2026-03-10')).toHaveLength(1);
    expect(eventsOn([e], '2026-03-11')).toHaveLength(0);
    expect(eventsOn([e], '2026-03-24')).toHaveLength(0);
    expect(eventsOn([e], '2026-02-24')).toHaveLength(0);
  });
  it('organise les tâches par échéance puis priorité', () => {
    const t = (title: string, priority: 1 | 2 | 3, dueDate?: string) => ({ ...base, id: title, title, priority, status: 'todo' as const, dueDate });
    const sorted = sortTasks([t('sans date', 1), t('b', 2, '2026-03-11'), t('a', 3, '2026-03-10'), t('c', 1, '2026-03-11')]);
    expect(sorted.map((x) => x.title)).toEqual(['a', 'c', 'b', 'sans date']);
    expect(urgencyScore(t('x', 1, '2026-03-01'), TODAY)).toBeGreaterThan(urgencyScore(t('y', 1, '2026-03-30'), TODAY));
  });
});

describe('statistiques et revues', () => {
  it('compte les statistiques à partir des données réelles', () => {
    const s = snap({
      revisions: [{ ...base, id: 'r', targetType: 'chapter', targetId: 'c', date: TODAY, rating: 'easy', stageBefore: 0, stageAfter: 2, intervalDays: 3 }],
      books: [{ ...base, id: 'b', title: 'L', totalPages: 100, currentPage: 100, status: 'finished', finishedAt: TODAY }],
      readingLogs: [{ ...base, id: 'rl', bookId: 'b', date: TODAY, fromPage: 0, toPage: 40 }],
    });
    expect(computeStats(s)).toMatchObject({ revisions: 1, booksFinished: 1, pagesRead: 40 });
  });
  it('calcule les périodes de revue', () => {
    expect(reviewPeriod('weekly', '2026-03-11', 1)).toEqual({ start: '2026-03-09', end: '2026-03-15' });
    expect(reviewPeriod('monthly', '2026-02-10')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(reviewPeriod('quarterly', '2026-05-20')).toEqual({ start: '2026-04-01', end: '2026-06-30' });
  });
  it('génère une revue quotidienne modifiable depuis les données', () => {
    const s = snap({
      tasks: [
        { ...base, id: 't1', title: 'Fini', priority: 1, status: 'done', completedAt: '2026-03-10T10:00:00.000Z' },
        { ...base, id: 't2', title: 'En retard', priority: 1, status: 'todo', dueDate: '2026-03-09' },
      ],
    });
    const r = generateReview(s, 'daily', TODAY);
    expect(r.fields.achievements).toContain('Fini');
    expect(r.fields.unfinished).toContain('En retard');
    expect(r.fields.lessons).toBe('');
    expect(generateReview(snap(), 'monthly', TODAY).fields.finances).toMatch(/Aucune transaction/);
  });
});
