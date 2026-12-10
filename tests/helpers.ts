import { Database, setDb } from '@/database/database';
import { MemoryDriver } from '@/database/memory-driver';
import { DEFAULT_SETTINGS } from '@/database/repositories';
import { emptySnapshot, type Snapshot } from '@/services/analytics/snapshot';

export async function freshDb(): Promise<Database> {
  const db = new Database(new MemoryDriver());
  await db.init();
  setDb(db);
  return db;
}

export function snap(overrides: Partial<Snapshot> = {}): Snapshot {
  return { ...emptySnapshot({ ...DEFAULT_SETTINGS }), ...overrides };
}

export const ts = '2026-01-01T00:00:00.000Z';
export const base = { createdAt: ts, updatedAt: ts };
