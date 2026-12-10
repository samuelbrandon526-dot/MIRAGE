import type { OpenOptions, Row, StorageDriver } from './driver';

/** Pilote en mémoire (tests unitaires, mode de secours si le stockage navigateur est indisponible). */
export class MemoryDriver implements StorageDriver {
  readonly kind = 'memory' as const;
  private tables = new Map<string, Map<string, Row>>();
  private blobs = new Map<string, Blob>();
  private meta = new Map<string, string>();

  async open(opts: OpenOptions) {
    for (const t of opts.tables) if (!this.tables.has(t)) this.tables.set(t, new Map());
  }
  async close() {}
  private t(name: string) {
    let m = this.tables.get(name);
    if (!m) this.tables.set(name, (m = new Map()));
    return m;
  }
  async getAll(table: string) {
    return [...this.t(table).values()].map((r) => structuredClone(r));
  }
  async put(table: string, row: Row) {
    this.t(table).set(row.id, structuredClone(row));
  }
  async putMany(table: string, rows: Row[]) {
    for (const r of rows) this.t(table).set(r.id, structuredClone(r));
  }
  async delete(table: string, id: string) {
    this.t(table).delete(id);
  }
  async clear(table: string) {
    this.t(table).clear();
  }
  async putBlob(id: string, blob: Blob) {
    this.blobs.set(id, blob);
  }
  async getBlob(id: string) {
    return this.blobs.get(id);
  }
  async deleteBlob(id: string) {
    this.blobs.delete(id);
  }
  async listBlobIds() {
    return [...this.blobs.keys()];
  }
  async clearBlobs() {
    this.blobs.clear();
  }
  async getMeta(key: string) {
    return this.meta.get(key);
  }
  async setMeta(key: string, value: string) {
    this.meta.set(key, value);
  }
}
