import { useMemo, useSyncExternalStore } from 'react';
import type { TableName, Tables, Settings, VisionStatement } from '@/types';
import { getDb } from '@/database/database';
import { settingsRepo, visionRepo } from '@/database/repositories';

/** S'abonne à une table : se met à jour à chaque écriture. */
export function useTable<K extends TableName>(t: K): Tables[K][] {
  const db = getDb();
  const version = useSyncExternalStore(db.subscribe, () => db.version(t));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => db.all(t), [db, t, version]);
}

/** Version globale : pour les écrans qui agrègent plusieurs tables. */
export function useDbVersion(): number {
  const db = getDb();
  return useSyncExternalStore(db.subscribe, () => db.snapshotVersion());
}

export function useSettings(): Settings {
  const v = useTable('kv');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => settingsRepo.get(), [v]);
}
export function useVision(): VisionStatement {
  const v = useTable('kv');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => visionRepo.get(), [v]);
}
