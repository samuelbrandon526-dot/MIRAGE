import type { Settings, TableName, Tables } from '@/types';
import type { Database } from '@/database/database';
import { settingsRepo } from '@/database/repositories/settings';
import { TABLES } from '@/database/schema/tables';

/** Vue complète et immuable des données, passée aux fonctions d'analyse (pures et testables). */
export type Snapshot = { [K in TableName]: Tables[K][] } & { settings: Settings };

export function takeSnapshot(db: Database): Snapshot {
  const s = {} as Record<string, unknown>;
  for (const t of TABLES) s[t] = db.all(t);
  s.settings = settingsRepo.get();
  return s as unknown as Snapshot;
}

export function emptySnapshot(settings: Settings): Snapshot {
  const s = {} as Record<string, unknown>;
  for (const t of TABLES) s[t] = [];
  s.settings = settings;
  return s as unknown as Snapshot;
}
