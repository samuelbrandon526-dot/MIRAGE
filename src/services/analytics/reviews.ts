import type { ReviewKind } from '@/types';
import { addDays, dayOfIso, endOfMonth, formatShort, monthKey, startOfMonth, startOfWeek } from '@/utils/date';
import { formatMoney, plural } from '@/utils/text';
import type { Snapshot } from './snapshot';
import { computeStats } from './stats';
import { goalProgress } from './goals';
import { monthSummary } from './finance';
import { habitStats } from './habits';

export interface ReviewFieldSpec {
  key: string;
  label: string;
  /** Pré-rempli à partir des données (modifiable). */
  auto: boolean;
  hint?: string;
}

export const REVIEW_LABELS: Record<ReviewKind, string> = {
  daily: 'Quotidienne',
  weekly: 'Hebdomadaire',
  monthly: 'Mensuelle',
  quarterly: 'Trimestrielle',
};

export const REVIEW_FIELDS: Record<ReviewKind, ReviewFieldSpec[]> = {
  daily: [
    { key: 'achievements', label: 'Réalisations', auto: true },
    { key: 'difficulties', label: 'Difficultés', auto: false, hint: 'Qu’est-ce qui a été difficile aujourd’hui ?' },
    { key: 'unfinished', label: 'Tâches non terminées', auto: true },
    { key: 'lessons', label: 'Leçons', auto: false, hint: 'Qu’ai-je appris ?' },
    { key: 'tomorrow', label: 'Priorités du lendemain', auto: true },
  ],
  weekly: [
    { key: 'results', label: 'Résultats de la semaine', auto: true },
    { key: 'studies', label: 'Études', auto: true },
    { key: 'habits', label: 'Habitudes', auto: true },
    { key: 'projects', label: 'Projets', auto: true },
    { key: 'goals', label: 'Objectifs', auto: true },
    { key: 'difficulties', label: 'Difficultés', auto: false },
    { key: 'next', label: 'Priorités suivantes', auto: false },
  ],
  monthly: [
    { key: 'evolution', label: 'Évolution générale', auto: true },
    { key: 'results', label: 'Résultats', auto: true },
    { key: 'finances', label: 'Finances', auto: true },
    { key: 'skills', label: 'Compétences', auto: true },
    { key: 'goals', label: 'Objectifs', auto: true },
    { key: 'decisions', label: 'Décisions importantes', auto: true },
  ],
  quarterly: [
    { key: 'vision', label: 'Évaluation de la vision', auto: false, hint: 'Ma vision est-elle toujours juste ?' },
    { key: 'achievements', label: 'Grandes réalisations', auto: true },
    { key: 'goals', label: 'Objectifs atteints ou abandonnés', auto: true },
    { key: 'changes', label: 'Changements nécessaires', auto: false },
    { key: 'orientation', label: 'Nouvelle orientation', auto: false },
  ],
};

export function reviewPeriod(kind: ReviewKind, day: string, weekStart: 1 | 7 = 1): { start: string; end: string } {
  switch (kind) {
    case 'daily':
      return { start: day, end: day };
    case 'weekly': {
      const start = startOfWeek(day, weekStart);
      return { start, end: addDays(start, 6) };
    }
    case 'monthly':
      return { start: startOfMonth(day), end: endOfMonth(day) };
    case 'quarterly': {
      const d = new Date(Number(day.slice(0, 4)), Math.floor((Number(day.slice(5, 7)) - 1) / 3) * 3, 1, 12);
      const start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
      const endD = new Date(d.getFullYear(), d.getMonth() + 3, 0, 12);
      const end = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, '0')}-${String(endD.getDate()).padStart(2, '0')}`;
      return { start, end };
    }
  }
}

const bullets = (items: string[], empty = 'Aucune donnée enregistrée sur cette période.') =>
  items.length ? items.map((i) => `• ${i}`).join('\n') : empty;

export interface GeneratedReview {
  kind: ReviewKind;
  periodStart: string;
  periodEnd: string;
  fields: Record<string, string>;
  stats: Record<string, number | string>;
}

/** Génère un bilan à partir des données réelles de la période. Tous les champs restent modifiables. */
export function generateReview(s: Snapshot, kind: ReviewKind, day: string): GeneratedReview {
  const { start, end } = reviewPeriod(kind, day, s.settings.weekStart);
  const within = (d?: string) => !!d && d >= start && d <= end;
  const st = computeStats(s, start, end);
  const fields: Record<string, string> = {};
  for (const f of REVIEW_FIELDS[kind]) fields[f.key] = '';

  const tasksDone = s.tasks.filter((t) => t.completedAt && within(dayOfIso(t.completedAt)));
  const revs = s.revisions.filter((r) => within(r.date));
  const forgotten = revs.filter((r) => r.rating === 'forgot').length;
  const habitDone = s.habitLogs.filter((h) => within(h.date));
  const pages = s.readingLogs.filter((r) => within(r.date)).reduce((a, r) => a + Math.max(0, r.toPage - r.fromPage), 0);
  const unfinished = s.tasks.filter((t) => t.status !== 'done' && t.dueDate && t.dueDate <= end);

  if (kind === 'daily') {
    fields.achievements = bullets([
      ...tasksDone.map((t) => `Tâche terminée : ${t.title}`),
      ...(revs.length ? [`${plural(revs.length, 'révision')} effectuée(s)`] : []),
      ...(habitDone.length ? [`${plural(habitDone.length, 'habitude')} accomplie(s)`] : []),
      ...(pages ? [`${pages} pages lues`] : []),
    ]);
    fields.unfinished = bullets(unfinished.map((t) => t.title), 'Aucune tâche en retard.');
    const nextDay = addDays(end, 1);
    const tom = s.tasks.filter((t) => t.status !== 'done' && (t.dueDate === nextDay || (t.dueDate && t.dueDate <= end))).sort((a, b) => a.priority - b.priority).slice(0, 3);
    fields.tomorrow = bullets(tom.map((t) => t.title), 'Aucune tâche prévue pour demain.');
    if (forgotten) fields.difficulties = `${plural(forgotten, 'notion')} oubliée(s) à revoir.`;
  }

  if (kind === 'weekly') {
    fields.results = bullets([
      `${plural(tasksDone.length, 'tâche')} terminée(s)`,
      `${plural(revs.length, 'révision')}`,
      `${plural(habitDone.length, 'habitude')} accomplie(s)`,
      ...(pages ? [`${pages} pages lues`] : []),
    ]);
    const bySubject = new Map<string, number>();
    revs.forEach((r) => {
      const name = s.subjects.find((x) => x.id === r.subjectId)?.name ?? 'Autres';
      bySubject.set(name, (bySubject.get(name) ?? 0) + 1);
    });
    fields.studies = bullets([...bySubject].map(([n, c]) => `${n} : ${plural(c, 'révision')}`), 'Aucune révision enregistrée.');
    fields.habits = bullets(
      s.habits.filter((h) => !h.archived).map((h) => {
        const hs = habitStats(h, s.habitLogs, end);
        return `${h.name} : ${s.habitLogs.filter((l) => l.habitId === h.id && within(l.date)).length} fois (série ${hs.current})`;
      }),
      'Aucune habitude suivie.',
    );
    fields.projects = bullets(
      s.projects.filter((p) => p.status === 'doing').map((p) => `${p.name} (${p.status})`),
      'Aucun projet en cours.',
    );
    fields.goals = bullets(
      s.goals.filter((g) => g.status === 'active').map((g) => `${g.name} : ${goalProgress(g, s.milestones, s.tasks, s.projects)} %`),
      'Aucun objectif actif.',
    );
    if (forgotten) fields.difficulties = `${plural(forgotten, 'notion')} oubliée(s) cette semaine.`;
  }

  if (kind === 'monthly' || kind === 'quarterly') {
    const goalsDone = s.goals.filter((g) => g.status === 'done' && within(dayOfIso(g.updatedAt)));
    const goalsDropped = s.goals.filter((g) => g.status === 'dropped' && within(dayOfIso(g.updatedAt)));
    const projectsDone = s.projects.filter((p) => p.status === 'done' && within(dayOfIso(p.updatedAt)));
    if (kind === 'monthly') {
      const m = monthKey(start);
      const fin = monthSummary(s.transactions, m);
      fields.evolution = bullets([
        `${plural(revs.length, 'révision')}, ${plural(tasksDone.length, 'tâche')} terminée(s), ${plural(habitDone.length, 'habitude')} accomplie(s)`,
      ]);
      fields.results = bullets([
        ...projectsDone.map((p) => `Projet terminé : ${p.name}`),
        ...s.books.filter((b) => b.status === 'finished' && within(b.finishedAt)).map((b) => `Livre terminé : ${b.title}`),
        ...(pages ? [`${pages} pages lues`] : []),
      ]);
      fields.finances = s.transactions.some((t) => monthKey(t.date) === m)
        ? `Revenus : ${formatMoney(fin.income, s.settings.currency)}\nDépenses : ${formatMoney(fin.expense, s.settings.currency)}\nSolde : ${formatMoney(fin.balance, s.settings.currency)}`
        : 'Aucune transaction enregistrée ce mois-ci.';
      fields.skills = bullets(
        s.skills.map((k) => {
          const logs = s.skillLogs.filter((l) => l.skillId === k.id && within(l.date));
          const h = logs.reduce((a, l) => a + l.hoursAdded, 0);
          return logs.length ? `${k.name} : niveau ${k.level}/100, +${h} h` : '';
        }).filter(Boolean),
        'Aucune pratique de compétence enregistrée.',
      );
      fields.goals = bullets(s.goals.filter((g) => g.status === 'active').map((g) => `${g.name} : ${goalProgress(g, s.milestones, s.tasks, s.projects)} %`), 'Aucun objectif actif.');
      fields.decisions = bullets(
        s.decisions.filter((d) => within(d.date)).map((d) => `${formatShort(d.date)} — ${d.title}`),
        'Aucune décision enregistrée ce mois-ci.',
      );
    } else {
      fields.achievements = bullets([
        ...projectsDone.map((p) => `Projet terminé : ${p.name}`),
        ...s.books.filter((b) => b.status === 'finished' && within(b.finishedAt)).map((b) => `Livre terminé : ${b.title}`),
        ...(st.revisions ? [`${plural(st.revisions, 'révision')} sur le trimestre`] : []),
      ]);
      fields.goals = bullets([...goalsDone.map((g) => `Atteint : ${g.name}`), ...goalsDropped.map((g) => `Abandonné : ${g.name}`)], 'Aucun objectif clôturé ce trimestre.');
    }
  }

  return {
    kind,
    periodStart: start,
    periodEnd: end,
    fields,
    stats: {
      revisions: st.revisions,
      tasksDone: tasksDone.length,
      habitsDone: habitDone.length,
      pagesRead: pages,
      booksFinished: st.booksFinished,
      projectsDone: st.projectsDone,
    },
  };
}
