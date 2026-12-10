// Modèles de données MIRAGE. Toutes les dates « jour » sont des chaînes locales YYYY-MM-DD,
// les horodatages sont des chaînes ISO UTC.

export type ID = string;

export interface BaseRow {
  id: ID;
  createdAt: string;
  updatedAt: string;
  /** Marque les données de démonstration (supprimables en un clic). */
  demo?: boolean;
}

/** État de répétition espacée partagé par chapitres et fiches. */
export interface SrsState {
  stage: number; // index dans INTERVALS (0 = jamais révisé)
  ease: number; // facteur d'ajustement (0.8 – 1.6)
  due?: string; // prochaine révision (YYYY-MM-DD)
  lastReviewed?: string;
  reps: number;
  lapses: number;
}

export type Rating = 'easy' | 'medium' | 'hard' | 'forgot';

// ───────── Études ─────────
export interface Subject extends BaseRow {
  name: string;
  description?: string;
  color: string;
  credits?: number;
  semester?: string;
}

export interface Chapter extends BaseRow, Partial<SrsState> {
  subjectId: ID;
  title: string;
  description?: string;
  summary?: string;
  keyPoints?: string[];
  formulas?: string[];
  recallQuestions?: string[];
  /** Maîtrise déclarée 0–100 (ajustable). */
  mastery?: number;
  order?: number;
  attachmentIds?: ID[];
}

export interface Flashcard extends BaseRow, Partial<SrsState> {
  subjectId?: ID;
  chapterId?: ID;
  question: string;
  answer: string;
  mastery?: number; // 0–100 calculé à partir du stage
}

export interface RevisionLog extends BaseRow {
  targetType: 'chapter' | 'flashcard';
  targetId: ID;
  subjectId?: ID;
  chapterId?: ID;
  date: string;
  rating: Rating;
  stageBefore: number;
  stageAfter: number;
  intervalDays: number;
}

export type ExamType = 'partiel' | 'controle' | 'oral' | 'tp' | 'concours' | 'autre';
export interface Exam extends BaseRow {
  subjectId?: ID;
  title: string;
  date: string;
  time?: string;
  room?: string;
  type: ExamType;
  description?: string;
}

export type TdStatus = 'todo' | 'done' | 'submitted' | 'corrected';
export interface Td extends BaseRow {
  subjectId: ID;
  topic: string;
  date?: string;
  dueDate?: string;
  status: TdStatus;
  score?: number;
  scoreMax?: number;
  hardExercises?: string[];
}

export type GradeKind = 'cc' | 'td' | 'partiel' | 'blanc';
export interface Grade extends BaseRow {
  subjectId: ID;
  kind: GradeKind;
  title: string;
  score: number;
  max: number;
  /** Poids de l'évaluation à l'intérieur de la matière. */
  weight: number;
  /** Compte dans la moyenne officielle ? (faux par défaut pour un examen blanc) */
  counts: boolean;
  date: string;
}

export type EnglishSkill = 'listening' | 'reading' | 'grammar' | 'vocabulary' | 'speaking' | 'writing';
export interface EnglishSession extends BaseRow {
  date: string;
  skill: EnglishSkill;
  score?: number; // 0–100
  minutes?: number;
  note?: string;
}
export interface ToeicTest extends BaseRow {
  date: string;
  kind: 'blanc' | 'officiel';
  listening: number; // 5–495
  reading: number; // 5–495
  note?: string;
}
export interface EnglishError extends BaseRow {
  date: string;
  skill: EnglishSkill;
  mistake: string;
  correction: string;
  note?: string;
  cardId?: ID;
}

// ───────── Planning ─────────
export type EventCategory = 'course' | 'tp' | 'homework' | 'exam' | 'revision' | 'appointment' | 'project' | 'personal';
export interface CalendarEvent extends BaseRow {
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  category: EventCategory;
  description?: string;
  color: string;
  /** Rappel en minutes avant le début (facultatif). */
  reminderMinutes?: number;
  recurrence?: 'none' | 'weekly';
  /** Pour une récurrence hebdomadaire : date de fin incluse. */
  until?: string;
  subjectId?: ID;
  location?: string;
}

export type Priority = 1 | 2 | 3; // 1 = haute
export type TaskStatus = 'todo' | 'doing' | 'done';
export interface Task extends BaseRow {
  title: string;
  notes?: string;
  dueDate?: string;
  priority: Priority;
  status: TaskStatus;
  projectId?: ID;
  goalId?: ID;
  milestoneId?: ID;
  subjectId?: ID;
  completedAt?: string;
  reminder?: boolean;
}

// ───────── Vision ─────────
export interface VisionCard extends BaseRow {
  title: string;
  description?: string;
  why?: string;
  targetDate?: string;
  progress: number;
  imageId?: ID;
  goalId?: ID;
  color?: string;
}

export interface GratitudeEntry extends BaseRow {
  date: string;
  text: string;
  photoId?: ID;
}

export interface Aspiration extends BaseRow {
  date: string;
  title: string;
  text: string;
  imageIds?: ID[];
  audioId?: ID;
  favorite?: boolean;
  goalId?: ID;
}

export type RoadmapStatus = 'planned' | 'active' | 'done' | 'dropped';
export interface RoadmapStep extends BaseRow {
  domain: string;
  title: string;
  description?: string;
  targetDate?: string;
  status: RoadmapStatus;
  substeps?: { id: ID; text: string; done: boolean }[];
  why?: string;
  nextAction?: string;
}

export type GoalStatus = 'active' | 'done' | 'paused' | 'dropped';
export interface Goal extends BaseRow {
  name: string;
  description?: string;
  domain: string;
  startDate?: string;
  targetDate?: string;
  priority: Priority;
  why?: string;
  status: GoalStatus;
  /** Si défini, remplace la progression calculée (jalons + tâches). */
  manualProgress?: number;
  visionCardId?: ID;
}
export interface Milestone extends BaseRow {
  goalId: ID;
  title: string;
  date?: string;
  done: boolean;
  doneAt?: string;
}

// ───────── Progrès ─────────
export type HabitFrequency = 'daily' | 'weekdays' | 'days';
export interface Habit extends BaseRow {
  name: string;
  frequency: HabitFrequency;
  /** Jours ISO 1 (lundi) – 7 (dimanche) pour frequency = 'days'. */
  days?: number[];
  time?: string;
  trigger?: string;
  target?: string;
  minimalVersion?: string;
  startDate: string;
  archived?: boolean;
  reminder?: boolean;
}
export interface HabitLog extends BaseRow {
  habitId: ID;
  date: string;
  status: 'done' | 'minimal';
}

export type ReviewKind = 'daily' | 'weekly' | 'monthly' | 'quarterly';
export interface PersonalReview extends BaseRow {
  kind: ReviewKind;
  periodStart: string;
  periodEnd: string;
  /** Champs texte modifiables, clés dépendant du type de revue. */
  fields: Record<string, string>;
  /** Instantané des indicateurs au moment de la génération. */
  stats: Record<string, number | string>;
}

// ───────── Plus ─────────
export interface EntityLink {
  type: 'subject' | 'chapter' | 'book' | 'project' | 'goal' | 'skill' | 'decision';
  id: ID;
}
export interface Note extends BaseRow {
  title: string;
  body: string;
  tags: string[];
  folder?: string;
  favorite?: boolean;
  links?: EntityLink[];
  attachmentIds?: ID[];
}
export interface NoteVersion extends BaseRow {
  noteId: ID;
  title: string;
  body: string;
}

export type ProjectCategory = 'technique' | 'academique' | 'personnel' | 'entrepreneurial';
export type ProjectStatus = 'idea' | 'todo' | 'doing' | 'blocked' | 'done';
export interface Project extends BaseRow {
  name: string;
  description?: string;
  category: ProjectCategory;
  goalId?: ID;
  startDate?: string;
  dueDate?: string;
  status: ProjectStatus;
  steps: { id: ID; text: string; done: boolean }[];
  milestones: { id: ID; text: string; date?: string; done: boolean }[];
  resources: { id: ID; label: string; url?: string }[];
  attachmentIds?: ID[];
  finalReview?: string;
}

export interface Decision extends BaseRow {
  title: string;
  date: string;
  context?: string;
  problem?: string;
  options?: string[];
  reasons?: string;
  expectedResult?: string;
  reviewDate?: string;
  actualResult?: string;
  outcome?: 'better' | 'as-expected' | 'worse';
  lesson?: string;
  projectId?: ID;
  goalId?: ID;
}

export interface FocusSession extends BaseRow {
  taskId?: ID;
  projectId?: ID;
  startedAt: string;
  endedAt?: string;
  status: 'running' | 'finished' | 'interrupted';
  workNotes?: string;
  result?: string;
}

export interface Book extends BaseRow {
  title: string;
  author?: string;
  totalPages: number;
  currentPage: number;
  status: 'reading' | 'finished' | 'wishlist';
  coverId?: ID;
  summary?: string;
  notes?: string;
  startedAt?: string;
  finishedAt?: string;
  /** Prochains rappels de relecture du résumé (YYYY-MM-DD). */
  rereadDue?: string[];
  rereadsDone?: number;
}
export interface ReadingLog extends BaseRow {
  bookId: ID;
  date: string;
  fromPage: number;
  toPage: number;
  note?: string;
}

export interface Skill extends BaseRow {
  name: string;
  level: number; // 0–100
  hours: number; // saisies manuellement
  resources: { id: ID; label: string; url?: string }[];
  projectIds?: ID[];
  description?: string;
}
export interface SkillLog extends BaseRow {
  skillId: ID;
  date: string;
  level: number;
  hoursAdded: number;
  note?: string;
}

export interface WeightEntry extends BaseRow {
  date: string;
  kg: number;
}
export interface MealEntry extends BaseRow {
  date: string;
  label: string;
  kcal: number;
  note?: string;
}
export interface SleepEntry extends BaseRow {
  date: string;
  hours: number;
  feeling: 1 | 2 | 3 | 4 | 5;
  note?: string;
}

export interface Transaction extends BaseRow {
  type: 'income' | 'expense';
  amount: number;
  category: string;
  date: string;
  reason?: string;
}
export interface Budget extends BaseRow {
  category: string;
  monthlyLimit: number;
}
export interface WishItem extends BaseRow {
  name: string;
  price: number;
  priority: Priority;
  bought?: boolean;
  note?: string;
}
export interface SavingsGoal extends BaseRow {
  name: string;
  target: number;
  saved: number;
  deadline?: string;
}
export interface Due extends BaseRow {
  title: string;
  amount: number;
  date: string;
  paid?: boolean;
  recurring?: 'none' | 'monthly';
}

// ───────── Système ─────────
export interface Attachment extends BaseRow {
  name: string;
  mime: string;
  size: number;
}
export interface HistoryEntry extends BaseRow {
  entity: string;
  entityId: ID;
  at: string;
  text: string;
}
export interface KvRow extends BaseRow {
  value: unknown;
}

export interface Settings {
  name: string;
  track: string; // filière
  year: string;
  identityPhrase: string;
  personalGoals: string;
  academicGoals: string;
  photoId?: ID;
  theme: 'system' | 'light' | 'dark';
  weekStart: 1 | 7;
  currency: string;
  targetAverage: number;
  stagnationDays: number;
  /** Santé (estimations) */
  sex: 'm' | 'f' | 'na';
  age?: number;
  heightCm?: number;
  activity: 'low' | 'moderate' | 'high';
  /** Notifications */
  notifEnabled: boolean;
  dailyTime: string; // HH:MM
  notifReviews: boolean;
  notifHomework: boolean;
  notifExams: boolean;
  notifHabits: boolean;
  notifBooks: boolean;
  vacationStart?: string;
  vacationEnd?: string;
  onboarded: boolean;
  lastBackupAt?: string;
}

export interface VisionStatement {
  vision: string;
  reasons: string;
  identity: string;
}

/** Table → type d'enregistrement. */
export interface Tables {
  subjects: Subject;
  chapters: Chapter;
  flashcards: Flashcard;
  revisions: RevisionLog;
  exams: Exam;
  tds: Td;
  grades: Grade;
  englishSessions: EnglishSession;
  toeicTests: ToeicTest;
  englishErrors: EnglishError;
  events: CalendarEvent;
  tasks: Task;
  visionCards: VisionCard;
  gratitude: GratitudeEntry;
  aspirations: Aspiration;
  roadmap: RoadmapStep;
  goals: Goal;
  milestones: Milestone;
  habits: Habit;
  habitLogs: HabitLog;
  personalReviews: PersonalReview;
  notes: Note;
  noteVersions: NoteVersion;
  projects: Project;
  decisions: Decision;
  focusSessions: FocusSession;
  books: Book;
  readingLogs: ReadingLog;
  skills: Skill;
  skillLogs: SkillLog;
  weights: WeightEntry;
  meals: MealEntry;
  sleep: SleepEntry;
  transactions: Transaction;
  budgets: Budget;
  wishes: WishItem;
  savingsGoals: SavingsGoal;
  dues: Due;
  attachments: Attachment;
  history: HistoryEntry;
  kv: KvRow;
}
export type TableName = keyof Tables;
