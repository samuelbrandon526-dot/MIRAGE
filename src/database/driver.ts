import type { BaseRow } from '@/types';

export type Row = BaseRow & Record<string, unknown>;

export interface OpenOptions {
  /** Version de schéma (nombre de migrations). */
  version: number;
  tables: string[];
  indexes?: Record<string, string[]>;
}

/** Interface commune aux pilotes de stockage (IndexedDB, SQLite, mémoire pour les tests). */
export interface StorageDriver {
  readonly kind: 'indexeddb' | 'sqlite' | 'memory';
  open(opts: OpenOptions): Promise<void>;
  close(): Promise<void>;
  getAll(table: string): Promise<Row[]>;
  put(table: string, row: Row): Promise<void>;
  putMany(table: string, rows: Row[]): Promise<void>;
  delete(table: string, id: string): Promise<void>;
  clear(table: string): Promise<void>;
  // Pièces jointes (binaires) — jamais dans localStorage
  putBlob(id: string, blob: Blob): Promise<void>;
  getBlob(id: string): Promise<Blob | undefined>;
  deleteBlob(id: string): Promise<void>;
  listBlobIds(): Promise<string[]>;
  clearBlobs(): Promise<void>;
  getMeta(key: string): Promise<string | undefined>;
  setMeta(key: string, value: string): Promise<void>;
}
