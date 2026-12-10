import type { Settings, VisionStatement } from '@/types';
import { getDb } from '../database';

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  track: '',
  year: '',
  identityPhrase: '',
  personalGoals: '',
  academicGoals: '',
  theme: 'system',
  weekStart: 1,
  currency: 'FCFA',
  targetAverage: 12,
  stagnationDays: 21,
  sex: 'na',
  activity: 'moderate',
  notifEnabled: false,
  dailyTime: '07:30',
  notifReviews: true,
  notifHomework: true,
  notifExams: true,
  notifHabits: true,
  notifBooks: true,
  onboarded: false,
};

export const DEFAULT_VISION: VisionStatement = { vision: '', reasons: '', identity: '' };

function readKv<T>(key: string, fallback: T): T {
  const row = getDb().get('kv', key);
  return row ? { ...fallback, ...(row.value as T) } : fallback;
}
function writeKv(key: string, value: unknown) {
  const db = getDb();
  if (db.get('kv', key)) db.update('kv', key, { value });
  else db.insert('kv', { id: key, value });
}

export const settingsRepo = {
  get: (): Settings => readKv('settings', DEFAULT_SETTINGS),
  save: (patch: Partial<Settings>): Settings => {
    const next = { ...settingsRepo.get(), ...patch };
    writeKv('settings', next);
    return next;
  },
};

export const visionRepo = {
  get: (): VisionStatement => readKv('vision', DEFAULT_VISION),
  save: (patch: Partial<VisionStatement>) => writeKv('vision', { ...visionRepo.get(), ...patch }),
};

export const metaRepo = {
  get: <T>(key: string, fallback: T): T => {
    const row = getDb().get('kv', key);
    return row ? (row.value as T) : fallback;
  },
  set: (key: string, value: unknown) => writeKv(key, value),
};
