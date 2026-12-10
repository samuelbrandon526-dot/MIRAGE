import { Capacitor } from '@capacitor/core';
import type { BaseRow, HistoryEntry, TableName, Tables } from '@/types';
import { uid } from '@/utils/id';
import { isoNow } from '@/utils/date';
import type { Row, StorageDriver } from './driver';
import { IdbDriver } from './idb-driver';
import { MemoryDriver } from './memory-driver';
import { ALL_TABLES, SCHEMA_VERSION, runMigrations } from './migrations';
import { INDEXES, RELATIONS, TABLES } from './schema/tables';

type Listener = () => void;

/** Entités dont les modifications sont tracées dans la table d'historique. */
const HISTORY_LABELS: Partial<Record<TableName, string>> = {
  goals: 'Objectif',
  projects: 'Projet',
  notes: 'Note',
  decisions: 'Décision',
  skills: 'Compétence',
  chapters: 'Chapitre',
  milestones: 'Jalon',
};

export type NewRow<T extends BaseRow> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & Partial<Pick<T, 'id'>>;

/**
 * Couche d'accès commune. Les données sont chargées en mémoire au démarrage (volumes personnels,
 * quelques milliers de lignes) puis écrites au fil de l'eau dans le pilote (SQLite ou IndexedDB).
 * Cela rend les calculs et les écrans synchrones, tout en gardant le stockage durable.
 */
export class Database {
  private cache = new Map<TableName, Map<string, Row>>();
  private versions = new Map<TableName, number>();
  private listeners = new Set<Listener>();
  private globalVersion = 0;
  private batchDepth = 0;
  private pendingEmit = false;
  ready = false;
  /** File d'écriture : garantit l'ordre des écritures et permet d'attendre leur fin (flush). */
  private writeChain: Promise<void> = Promise.resolve();
  lastWriteError: Error | null = null;

  constructor(public driver: StorageDriver) {}

  async init(): Promise<void> {
    await this.driver.open({ version: SCHEMA_VERSION, tables: ALL_TABLES, indexes: INDEXES as Record<string, string[]> });
    for (const t of TABLES) {
      const rows = await this.driver.getAll(t);
      this.cache.set(t, new Map(rows.map((r) => [r.id, r])));
      this.versions.set(t, 0);
    }
    await runMigrations(this);
    this.ready = true;
    this.emit();
  }

  // ───── lecture ─────
  all<K extends TableName>(t: K): Tables[K][] {
    return [...(this.cache.get(t)?.values() ?? [])] as unknown as Tables[K][];
  }
  get<K extends TableName>(t: K, id: string | undefined): Tables[K] | undefined {
    return id ? (this.cache.get(t)?.get(id) as unknown as Tables[K] | undefined) : undefined;
  }
  count(t: TableName): number {
    return this.cache.get(t)?.size ?? 0;
  }
  where<K extends TableName>(t: K, pred: (r: Tables[K]) => boolean): Tables[K][] {
    return this.all(t).filter(pred);
  }
  version(t: TableName): number {
    return this.versions.get(t) ?? 0;
  }
  snapshotVersion(): number {
    return this.globalVersion;
  }

  // ───── écriture ─────
  insert<K extends TableName>(t: K, data: NewRow<Tables[K]>): Tables[K] {
    const now = isoNow();
    const row = { ...(data as object), id: (data as { id?: string }).id ?? uid(), createdAt: now, updatedAt: now } as unknown as Tables[K];
    this.store(t, row as unknown as Row);
    this.log(t, row.id, `${HISTORY_LABELS[t]} créé(e)`, row);
    this.touch(t);
    return row;
  }

  update<K extends TableName>(t: K, id: string, patch: Partial<Tables[K]>): Tables[K] {
    const cur = this.cache.get(t)?.get(id);
    if (!cur) throw new Error(`Enregistrement introuvable : ${t}/${id}`);
    const next = { ...cur, ...(patch as object), id, createdAt: cur.createdAt, updatedAt: isoNow() } as Row;
    // Un champ explicitement mis à undefined est retiré
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    this.store(t, next);
    this.log(t, id, `${HISTORY_LABELS[t]} modifié(e)`, next, cur, patch as Record<string, unknown>);
    this.touch(t);
    return next as unknown as Tables[K];
  }

  /** Insère ou met à jour (selon la présence de l'id). */
  upsert<K extends TableName>(t: K, data: NewRow<Tables[K]> & { id: string }): Tables[K] {
    return this.cache.get(t)?.has(data.id) ? this.update(t, data.id, data as Partial<Tables[K]>) : this.insert(t, data);
  }

  /**
   * Supprime un enregistrement en appliquant l'intégrité référentielle :
   * les enfants « cascade » sont supprimés, les références « unlink » sont retirées.
   * La confirmation utilisateur est exigée par l'interface (composant ConfirmDialog) ; ici on retourne
   * l'impact pour permettre de l'afficher avant suppression.
   */
  remove(t: TableName, id: string): void {
    this.batch(() => this.removeInner(t, id, new Set()));
  }

  /** Nombre d'enregistrements qui seraient supprimés ou détachés si on supprimait `id`. */
  impact(t: TableName, id: string): { deleted: number; unlinked: number } {
    const seen = new Set<string>();
    let deleted = 0;
    let unlinked = 0;
    const walk = (table: TableName, rid: string) => {
      const key = `${table}/${rid}`;
      if (seen.has(key)) return;
      seen.add(key);
      deleted++;
      for (const [child, rels] of Object.entries(RELATIONS) as [TableName, NonNullable<(typeof RELATIONS)[TableName]>][]) {
        for (const rel of rels) {
          if (rel.parent !== table) continue;
          for (const row of this.cache.get(child)?.values() ?? []) {
            if (!refersTo(row, rel.field, rid, rel.array)) continue;
            if (rel.onDelete === 'cascade') walk(child, row.id);
            else unlinked++;
          }
        }
      }
    };
    walk(t, id);
    return { deleted: deleted - 1, unlinked };
  }

  private removeInner(t: TableName, id: string, seen: Set<string>) {
    const key = `${t}/${id}`;
    if (seen.has(key)) return;
    seen.add(key);
    const row = this.cache.get(t)?.get(id);
    if (!row) return;
    for (const [child, rels] of Object.entries(RELATIONS) as [TableName, NonNullable<(typeof RELATIONS)[TableName]>][]) {
      for (const rel of rels) {
        if (rel.parent !== t) continue;
        for (const crow of [...(this.cache.get(child)?.values() ?? [])]) {
          if (!refersTo(crow, rel.field, id, rel.array)) continue;
          if (rel.onDelete === 'cascade') this.removeInner(child, crow.id, seen);
          else {
            const next = { ...crow, updatedAt: isoNow() } as Row;
            if (rel.array) next[rel.field] = (crow[rel.field] as string[]).filter((x) => x !== id);
            else delete next[rel.field];
            this.store(child, next);
            this.touch(child);
          }
        }
      }
    }
    // Pièces jointes liées : supprimées avec l'enregistrement
    for (const attId of collectAttachmentIds(row)) this.removeAttachment(attId);
    this.cache.get(t)!.delete(id);
    this.enqueue(() => this.driver.delete(t, id));
    this.log(t, id, `${HISTORY_LABELS[t]} supprimé(e)`, row);
    this.touch(t);
  }

  removeAttachment(id: string) {
    if (!this.cache.get('attachments')?.has(id)) return;
    this.cache.get('attachments')!.delete(id);
    this.enqueue(async () => {
      await this.driver.delete('attachments', id);
      await this.driver.deleteBlob(id);
    });
    this.touch('attachments');
  }

  /** Remplace toute une table (restauration). */
  replaceTable<K extends TableName>(t: K, rows: Tables[K][]): void {
    this.cache.set(t, new Map((rows as unknown as Row[]).map((r) => [r.id, r])));
    this.enqueue(async () => {
      await this.driver.clear(t);
      await this.driver.putMany(t, rows as unknown as Row[]);
    });
    this.touch(t);
  }
  /** Insère des lignes déjà complètes (restauration / fusion) sans toucher aux dates. */
  putRaw<K extends TableName>(t: K, row: Tables[K]): void {
    this.store(t, row as unknown as Row);
    this.touch(t);
  }

  // ───── abonnements (React useSyncExternalStore) ─────
  subscribe = (fn: Listener): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  batch<T>(fn: () => T): T {
    this.batchDepth++;
    try {
      return fn();
    } finally {
      this.batchDepth--;
      if (this.batchDepth === 0 && this.pendingEmit) this.emit();
    }
  }
  private touch(t: TableName) {
    this.versions.set(t, (this.versions.get(t) ?? 0) + 1);
    this.globalVersion++;
    if (this.batchDepth > 0) this.pendingEmit = true;
    else this.emit();
  }
  private emit() {
    this.pendingEmit = false;
    this.listeners.forEach((l) => l());
  }

  /** Attend que toutes les écritures soient persistées. */
  async flush(): Promise<void> {
    await this.writeChain;
  }

  private store(t: TableName, row: Row) {
    let m = this.cache.get(t);
    if (!m) this.cache.set(t, (m = new Map()));
    m.set(row.id, row);
    this.enqueue(() => this.driver.put(t, row));
  }
  private enqueue(job: () => Promise<void>) {
    this.writeChain = this.writeChain.then(job).catch((e: unknown) => {
      // Jamais d'erreur silencieuse : mémorisée et affichée par l'interface
      this.lastWriteError = e instanceof Error ? e : new Error(String(e));
      console.error('[MIRAGE] échec d’écriture', e);
      window.dispatchEvent(new CustomEvent('mirage:write-error', { detail: this.lastWriteError.message }));
    });
  }

  private log(t: TableName, id: string, text: string, row: Row | object, prev?: Row, patch?: Record<string, unknown>) {
    if (!HISTORY_LABELS[t]) return;
    const r = row as Record<string, unknown>;
    const name = String(r.name ?? r.title ?? '');
    let detail = text;
    if (prev && patch) {
      const changed = Object.keys(patch).filter((k) => k !== 'updatedAt' && JSON.stringify(patch[k]) !== JSON.stringify(prev[k]));
      if (!changed.length) return;
      detail = `${text} (${changed.slice(0, 4).join(', ')})`;
    }
    const now = isoNow();
    const entry: HistoryEntry = { id: uid(), createdAt: now, updatedAt: now, entity: t, entityId: id, at: now, text: `${name} — ${detail}` };
    this.store('history', entry as unknown as Row);
    this.touch('history');
  }
}

function refersTo(row: Row, field: string, id: string, array?: boolean): boolean {
  const v = row[field];
  return array ? Array.isArray(v) && v.includes(id) : v === id;
}

function collectAttachmentIds(row: Row): string[] {
  const out: string[] = [];
  for (const k of ['attachmentIds', 'imageIds']) {
    const v = row[k];
    if (Array.isArray(v)) out.push(...(v as string[]));
  }
  for (const k of ['imageId', 'photoId', 'audioId', 'coverId']) {
    if (typeof row[k] === 'string') out.push(row[k] as string);
  }
  return out;
}

// ───── Singleton ─────
let instance: Database | null = null;

export function getDb(): Database {
  if (!instance) throw new Error('Base de données non initialisée');
  return instance;
}
export const hasDb = () => instance !== null;

/** Choisit le pilote : SQLite sur Android, IndexedDB sur le Web, mémoire en dernier recours. */
export async function createDefaultDriver(): Promise<StorageDriver> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { SqliteDriver } = await import('./sqlite-driver');
      return new SqliteDriver();
    } catch (e) {
      console.error('[MIRAGE] SQLite indisponible, repli IndexedDB', e);
    }
  }
  if (typeof indexedDB !== 'undefined') return new IdbDriver();
  return new MemoryDriver();
}

export async function initDatabase(driver?: StorageDriver): Promise<Database> {
  const drv = driver ?? (await createDefaultDriver());
  const db = new Database(drv);
  try {
    await db.init();
  } catch (e) {
    // SQLite natif a échoué à l'ouverture : on tente IndexedDB plutôt que de bloquer l'application.
    if (drv.kind === 'sqlite' && typeof indexedDB !== 'undefined') {
      console.error('[MIRAGE] ouverture SQLite échouée, repli IndexedDB', e);
      const fallback = new Database(new IdbDriver());
      await fallback.init();
      instance = fallback;
      return fallback;
    }
    throw e;
  }
  instance = db;
  return db;
}

/** Utilisé par les tests : remplace l'instance globale. */
export function setDb(db: Database | null) {
  instance = db;
}
