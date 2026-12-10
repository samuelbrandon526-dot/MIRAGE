import type { TableName } from '@/types';

/** Toutes les tables de documents. Chaque table existe en IndexedDB (Web) et en SQLite (Android). */
export const TABLES: TableName[] = [
  'subjects', 'chapters', 'flashcards', 'revisions', 'exams', 'tds', 'grades',
  'englishSessions', 'toeicTests', 'englishErrors',
  'events', 'tasks',
  'visionCards', 'gratitude', 'aspirations', 'roadmap', 'goals', 'milestones',
  'habits', 'habitLogs', 'personalReviews',
  'notes', 'noteVersions', 'projects', 'decisions', 'focusSessions',
  'books', 'readingLogs', 'skills', 'skillLogs',
  'weights', 'meals', 'sleep',
  'transactions', 'budgets', 'wishes', 'savingsGoals', 'dues',
  'attachments', 'history', 'kv',
];

export type OnDelete = 'cascade' | 'unlink';
export interface Relation {
  /** Champ de l'enregistrement enfant qui référence le parent. */
  field: string;
  parent: TableName;
  /** cascade : supprime l'enfant ; unlink : retire seulement la référence. */
  onDelete: OnDelete;
  /** Le champ est un tableau d'identifiants. */
  array?: boolean;
}

/** Intégrité référentielle appliquée par la couche d'accès (les documents sont stockés en JSON). */
export const RELATIONS: Partial<Record<TableName, Relation[]>> = {
  chapters: [{ field: 'subjectId', parent: 'subjects', onDelete: 'cascade' }],
  flashcards: [
    { field: 'subjectId', parent: 'subjects', onDelete: 'cascade' },
    { field: 'chapterId', parent: 'chapters', onDelete: 'cascade' },
  ],
  revisions: [
    { field: 'subjectId', parent: 'subjects', onDelete: 'cascade' },
    { field: 'chapterId', parent: 'chapters', onDelete: 'cascade' },
  ],
  exams: [{ field: 'subjectId', parent: 'subjects', onDelete: 'unlink' }],
  tds: [{ field: 'subjectId', parent: 'subjects', onDelete: 'cascade' }],
  grades: [{ field: 'subjectId', parent: 'subjects', onDelete: 'cascade' }],
  events: [{ field: 'subjectId', parent: 'subjects', onDelete: 'unlink' }],
  tasks: [
    { field: 'projectId', parent: 'projects', onDelete: 'unlink' },
    { field: 'goalId', parent: 'goals', onDelete: 'unlink' },
    { field: 'milestoneId', parent: 'milestones', onDelete: 'unlink' },
    { field: 'subjectId', parent: 'subjects', onDelete: 'unlink' },
  ],
  milestones: [{ field: 'goalId', parent: 'goals', onDelete: 'cascade' }],
  projects: [{ field: 'goalId', parent: 'goals', onDelete: 'unlink' }],
  visionCards: [{ field: 'goalId', parent: 'goals', onDelete: 'unlink' }],
  aspirations: [{ field: 'goalId', parent: 'goals', onDelete: 'unlink' }],
  decisions: [
    { field: 'projectId', parent: 'projects', onDelete: 'unlink' },
    { field: 'goalId', parent: 'goals', onDelete: 'unlink' },
  ],
  habitLogs: [{ field: 'habitId', parent: 'habits', onDelete: 'cascade' }],
  noteVersions: [{ field: 'noteId', parent: 'notes', onDelete: 'cascade' }],
  focusSessions: [
    { field: 'taskId', parent: 'tasks', onDelete: 'unlink' },
    { field: 'projectId', parent: 'projects', onDelete: 'unlink' },
  ],
  readingLogs: [{ field: 'bookId', parent: 'books', onDelete: 'cascade' }],
  skillLogs: [{ field: 'skillId', parent: 'skills', onDelete: 'cascade' }],
  skills: [{ field: 'projectIds', parent: 'projects', onDelete: 'unlink', array: true }],
};

/** Champs indexés côté SQLite (json_extract) pour accélérer les jointures. */
export const INDEXES: Partial<Record<TableName, string[]>> = {
  chapters: ['subjectId'],
  flashcards: ['subjectId', 'chapterId', 'due'],
  revisions: ['targetId', 'date'],
  grades: ['subjectId'],
  events: ['date'],
  tasks: ['dueDate', 'status', 'projectId', 'goalId'],
  milestones: ['goalId'],
  habitLogs: ['habitId', 'date'],
  transactions: ['date'],
  readingLogs: ['bookId'],
  skillLogs: ['skillId'],
};
