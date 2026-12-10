import { useMemo } from 'react';
import { getDb } from '@/database/database';
import { takeSnapshot, type Snapshot } from '@/services/analytics/snapshot';
import { useDbVersion } from './useDb';

/** Instantané de toutes les données pour les écrans qui agrègent plusieurs tables. */
export function useSnapshot(): Snapshot {
  const v = useDbVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => takeSnapshot(getDb()), [v]);
}
