import { getDb } from '@/database/database';
import { TABLES } from '@/database/schema/tables';
import type { TableName } from '@/types';
import { addDays, todayStr } from '@/utils/date';
import { createChapter, createFlashcard } from '../actions';
import { newSrs } from '../analytics/srs';

/**
 * Jeu de démonstration FACULTATIF. Chaque enregistrement créé est marqué `demo: true`, ce qui permet de
 * tout supprimer en un clic sans toucher aux données personnelles. Les valeurs sont génériques et
 * clairement identifiées comme exemples dans l'interface.
 */
export function seedDemo(today = todayStr()): number {
  const db = getDb();
  if (hasDemo()) return 0;
  const before = totalRows();
  db.batch(() => {
    const mk = <T extends TableName>(t: T, data: never) => db.insert(t, { ...(data as object), demo: true } as never);

    const maths = mk('subjects', { name: 'Mathématiques (exemple)', color: '#2563EB', credits: 6, description: 'Matière de démonstration' } as never) as { id: string };
    const phys = mk('subjects', { name: 'Physique (exemple)', color: '#0EA5E9', credits: 4 } as never) as { id: string };
    const eng = mk('subjects', { name: 'Anglais (exemple)', color: '#8B5CF6', credits: 2 } as never) as { id: string };

    const c1 = createChapter({ subjectId: maths.id, title: 'Dérivées', description: 'Taux de variation et règles de dérivation', summary: 'La dérivée mesure la pente locale d’une fonction.', keyPoints: ['(u+v)′ = u′ + v′', '(uv)′ = u′v + uv′'], formulas: ['f′(x) = lim (f(x+h) − f(x)) / h'], recallQuestions: ['Que représente f′(a) ?'], demo: true } as never, addDays(today, -3));
    const c2 = createChapter({ subjectId: maths.id, title: 'Intégrales', summary: '', demo: true } as never, addDays(today, -1));
    createChapter({ subjectId: phys.id, title: 'Cinématique', demo: true } as never, today);
    db.update('chapters', (c1 as { id: string }).id, { due: addDays(today, -1) });
    db.update('chapters', (c2 as { id: string }).id, { due: today });
    const f = createFlashcard({ question: 'Dérivée de x² ?', answer: '2x', subjectId: maths.id, chapterId: (c1 as { id: string }).id }, today);
    db.update('flashcards', f.id, { demo: true, due: today });
    const f2 = createFlashcard({ question: 'Traduction : « deadline »', answer: 'date limite', subjectId: eng.id }, today);
    db.update('flashcards', f2.id, { demo: true });

    mk('exams', { subjectId: maths.id, title: 'Partiel de mathématiques', date: addDays(today, 6), time: '08:00', room: 'A12', type: 'partiel' } as never);
    mk('tds', { subjectId: phys.id, topic: 'TD 2 — Cinématique', dueDate: addDays(today, 2), status: 'todo', hardExercises: ['Exercice 4'] } as never);
    mk('grades', { subjectId: maths.id, kind: 'cc', title: 'Contrôle 1', score: 13, max: 20, weight: 1, counts: true, date: addDays(today, -20) } as never);
    mk('grades', { subjectId: maths.id, kind: 'td', title: 'TD noté', score: 15, max: 20, weight: 1, counts: true, date: addDays(today, -8) } as never);
    mk('grades', { subjectId: phys.id, kind: 'cc', title: 'Contrôle 1', score: 8, max: 20, weight: 1, counts: true, date: addDays(today, -12) } as never);
    mk('toeicTests', { date: addDays(today, -30), kind: 'blanc', listening: 300, reading: 250 } as never);
    mk('toeicTests', { date: addDays(today, -5), kind: 'blanc', listening: 340, reading: 285 } as never);
    mk('englishSessions', { date: addDays(today, -1), skill: 'listening', score: 62, minutes: 30 } as never);

    mk('events', { title: 'Cours de mathématiques', date: today, startTime: '08:00', endTime: '10:00', category: 'course', color: '#2563EB', recurrence: 'weekly', location: 'Salle A12' } as never);
    mk('events', { title: 'Rendez-vous exemple', date: addDays(today, 1), startTime: '15:00', category: 'appointment', color: '#10B981' } as never);

    const goal = mk('goals', { name: 'Valider le semestre (exemple)', domain: 'Études', priority: 1, status: 'active', startDate: addDays(today, -30), targetDate: addDays(today, 90), why: 'Exemple de motivation' } as never) as { id: string };
    const ms = mk('milestones', { goalId: goal.id, title: 'Réviser les 3 premiers chapitres', done: false, date: addDays(today, 14) } as never) as { id: string };
    const proj = mk('projects', { name: 'Projet exemple', category: 'personnel', goalId: goal.id, status: 'doing', steps: [{ id: 's1', text: 'Définir le besoin', done: true }, { id: 's2', text: 'Premier prototype', done: false }], milestones: [], resources: [] } as never) as { id: string };
    mk('tasks', { title: 'Relire le chapitre Dérivées', dueDate: today, priority: 1, status: 'todo', goalId: goal.id, milestoneId: ms.id, subjectId: maths.id } as never);
    mk('tasks', { title: 'Préparer le prototype', dueDate: addDays(today, 3), priority: 2, status: 'todo', projectId: proj.id } as never);

    mk('habits', { name: 'Lire 10 pages (exemple)', frequency: 'daily', time: '21:00', minimalVersion: 'Lire 1 page', startDate: addDays(today, -10) } as never);
    mk('visionCards', { title: 'Carte de vision (exemple)', description: 'Décrivez ici ce que vous voulez atteindre.', why: 'Pourquoi c’est important', targetDate: addDays(today, 365), progress: 10 } as never);
    mk('roadmap', { domain: 'Études', title: 'Étape de roadmap (exemple)', status: 'active', targetDate: addDays(today, 180), nextAction: 'Définir la première action' } as never);
    mk('notes', { title: 'Note exemple', body: 'Ceci est une note de démonstration. Liez-la à une autre avec [[Autre note exemple]].', tags: ['exemple'] } as never);
    mk('notes', { title: 'Autre note exemple', body: 'Seconde note de démonstration.', tags: ['exemple'] } as never);
    mk('books', { title: 'Livre exemple', author: 'Auteur', totalPages: 200, currentPage: 40, status: 'reading', summary: '' } as never);
    mk('skills', { name: 'Compétence exemple', level: 20, hours: 5, resources: [] } as never);
    mk('transactions', { type: 'income', amount: 50000, category: 'Autres', date: addDays(today, -5), reason: 'Revenu exemple' } as never);
    mk('transactions', { type: 'expense', amount: 8000, category: 'Transport', date: addDays(today, -2), reason: 'Dépense exemple' } as never);
    mk('budgets', { category: 'Transport', monthlyLimit: 20000 } as never);
    // État SRS neutre pour éviter des champs manquants
    void newSrs;
  });
  return totalRows() - before;
}

function totalRows(): number {
  const db = getDb();
  return TABLES.reduce((n, t) => n + db.count(t), 0);
}

export function hasDemo(): boolean {
  const db = getDb();
  return TABLES.some((t) => t !== 'kv' && db.all(t).some((r) => (r as { demo?: boolean }).demo));
}

/** Supprime uniquement les enregistrements marqués « démo » (et leurs dépendances directes). */
export function clearDemo(): number {
  const db = getDb();
  const before = totalRows();
  const removed = new Set<string>();
  db.batch(() => {
    for (const t of TABLES) {
      if (t === 'kv' || t === 'attachments' || t === 'history') continue;
      for (const r of db.all(t)) {
        if ((r as { demo?: boolean }).demo && db.get(t, r.id)) {
          removed.add(r.id);
          db.remove(t, r.id);
        }
      }
    }
    // L'historique des éléments de démonstration disparaît avec eux
    for (const h of db.all('history')) if (removed.has(h.entityId)) db.remove('history', h.id);
  });
  return before - totalRows();
}
