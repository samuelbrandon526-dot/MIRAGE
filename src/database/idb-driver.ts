import type { OpenOptions, Row, StorageDriver } from './driver';

const BLOBS = '__blobs';
const META = '__meta';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('Erreur IndexedDB'));
  });
}
function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transaction IndexedDB échouée'));
    tx.onabort = () => reject(tx.error ?? new Error('Transaction IndexedDB annulée'));
  });
}

/** Pilote IndexedDB : stockage de la version Web (et de repli). */
export class IdbDriver implements StorageDriver {
  readonly kind = 'indexeddb' as const;
  private db!: IDBDatabase;
  constructor(private name = 'mirage') {}

  open(opts: OpenOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open(this.name, opts.version);
      r.onupgradeneeded = () => {
        const db = r.result;
        // Idempotent : crée uniquement les magasins manquants, ne touche jamais aux données existantes.
        for (const t of [...opts.tables, BLOBS, META]) {
          if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, t === META ? undefined : { keyPath: 'id' });
        }
      };
      r.onsuccess = () => {
        this.db = r.result;
        this.db.onversionchange = () => this.db.close();
        resolve();
      };
      r.onerror = () => reject(r.error ?? new Error('Ouverture IndexedDB impossible'));
      r.onblocked = () => reject(new Error('Base bloquée par un autre onglet MIRAGE'));
    });
  }
  async close() {
    this.db?.close();
  }
  async getAll(table: string): Promise<Row[]> {
    return req(this.db.transaction(table).objectStore(table).getAll()) as Promise<Row[]>;
  }
  async put(table: string, row: Row) {
    const tx = this.db.transaction(table, 'readwrite');
    tx.objectStore(table).put(row);
    await txDone(tx);
  }
  async putMany(table: string, rows: Row[]) {
    if (!rows.length) return;
    const tx = this.db.transaction(table, 'readwrite');
    const s = tx.objectStore(table);
    for (const r of rows) s.put(r);
    await txDone(tx);
  }
  async delete(table: string, id: string) {
    const tx = this.db.transaction(table, 'readwrite');
    tx.objectStore(table).delete(id);
    await txDone(tx);
  }
  async clear(table: string) {
    const tx = this.db.transaction(table, 'readwrite');
    tx.objectStore(table).clear();
    await txDone(tx);
  }
  async putBlob(id: string, blob: Blob) {
    const tx = this.db.transaction(BLOBS, 'readwrite');
    tx.objectStore(BLOBS).put({ id, blob, mime: blob.type });
    await txDone(tx);
  }
  async getBlob(id: string): Promise<Blob | undefined> {
    const rec = (await req(this.db.transaction(BLOBS).objectStore(BLOBS).get(id))) as { blob: Blob } | undefined;
    return rec?.blob;
  }
  async deleteBlob(id: string) {
    const tx = this.db.transaction(BLOBS, 'readwrite');
    tx.objectStore(BLOBS).delete(id);
    await txDone(tx);
  }
  async listBlobIds(): Promise<string[]> {
    return (await req(this.db.transaction(BLOBS).objectStore(BLOBS).getAllKeys())) as string[];
  }
  async clearBlobs() {
    const tx = this.db.transaction(BLOBS, 'readwrite');
    tx.objectStore(BLOBS).clear();
    await txDone(tx);
  }
  async getMeta(key: string) {
    return (await req(this.db.transaction(META).objectStore(META).get(key))) as string | undefined;
  }
  async setMeta(key: string, value: string) {
    const tx = this.db.transaction(META, 'readwrite');
    tx.objectStore(META).put(value, key);
    await txDone(tx);
  }
}
