import { TABLES } from '../schema/tables';
import type { Database } from '../database';

export interface Migration {
  /** Numéro strictement croissant. La version de schéma = numéro de la dernière migration. */
  version: number;
  name: string;
  /** Tables créées par cette migration (les pilotes créent les tables manquantes de façon idempotente). */
  tables: string[];
  /** Transformation de données facultative, exécutée une seule fois. */
  up?: (db: Database) => Promise<void>;
}

/**
 * Historique des migrations. Pour faire évoluer MIRAGE : ajouter une entrée avec un nouveau numéro,
 * ses nouvelles tables et, si nécessaire, une fonction `up` qui transforme les données existantes.
 */
export const MIGRATIONS: Migration[] = [
  { version: 1, name: 'schéma initial', tables: TABLES },
];

export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;
export const ALL_TABLES: string[] = Array.from(new Set(MIGRATIONS.flatMap((m) => m.tables)));

/** Exécute les migrations de données en attente et enregistre la version atteinte. */
export async function runMigrations(db: Database): Promise<{ from: number; to: number }> {
  const stored = Number((await db.driver.getMeta('schemaVersion')) ?? 0);
  for (const m of MIGRATIONS) {
    if (m.version > stored && m.up) await m.up(db);
  }
  if (stored !== SCHEMA_VERSION) await db.driver.setMeta('schemaVersion', String(SCHEMA_VERSION));
  return { from: stored, to: SCHEMA_VERSION };
}
