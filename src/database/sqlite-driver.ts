import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';
import type { OpenOptions, Row, StorageDriver } from './driver';

const DB_NAME = 'mirage';
const tname = (t: string) => `t_${t}`;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] ?? '');
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}
function base64ToBlob(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/**
 * Pilote SQLite natif (Android) via @capacitor-community/sqlite.
 * Chaque table est stockée en documents JSON (id, data, updated_at) avec des index json_extract
 * sur les clés étrangères ; l'intégrité référentielle est appliquée par la couche d'accès.
 */
export class SqliteDriver implements StorageDriver {
  readonly kind = 'sqlite' as const;
  private sqlite = new SQLiteConnection(CapacitorSQLite);
  private conn!: SQLiteDBConnection;

  async open(opts: OpenOptions): Promise<void> {
    const consistency = (await this.sqlite.checkConnectionsConsistency()).result;
    const exists = (await this.sqlite.isConnection(DB_NAME, false)).result;
    this.conn =
      consistency && exists
        ? await this.sqlite.retrieveConnection(DB_NAME, false)
        : await this.sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
    await this.conn.open();

    const ddl: string[] = [
      'CREATE TABLE IF NOT EXISTS blobs (id TEXT PRIMARY KEY NOT NULL, mime TEXT, data TEXT NOT NULL);',
      'CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY NOT NULL, v TEXT);',
    ];
    for (const t of opts.tables) {
      ddl.push(`CREATE TABLE IF NOT EXISTS ${tname(t)} (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL, updated_at TEXT);`);
    }
    await this.conn.execute(ddl.join('\n'));

    // Index facultatifs : une erreur (JSON1 absent) ne doit jamais empêcher le démarrage.
    for (const [t, fields] of Object.entries(opts.indexes ?? {})) {
      for (const f of fields) {
        try {
          await this.conn.execute(
            `CREATE INDEX IF NOT EXISTS idx_${t}_${f} ON ${tname(t)} (json_extract(data, '$.${f}'));`,
          );
        } catch (e) {
          console.warn('[MIRAGE] index SQLite ignoré', t, f, e);
        }
      }
    }
  }
  async close() {
    await this.sqlite.closeConnection(DB_NAME, false);
  }
  async getAll(table: string): Promise<Row[]> {
    const res = await this.conn.query(`SELECT data FROM ${tname(table)};`);
    return (res.values ?? []).map((v) => JSON.parse(v.data as string) as Row);
  }
  async put(table: string, row: Row) {
    await this.conn.run(
      `INSERT OR REPLACE INTO ${tname(table)} (id, data, updated_at) VALUES (?, ?, ?);`,
      [row.id, JSON.stringify(row), row.updatedAt],
    );
  }
  async putMany(table: string, rows: Row[]) {
    if (!rows.length) return;
    const CHUNK = 200;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const set = rows.slice(i, i + CHUNK).map((r) => ({
        statement: `INSERT OR REPLACE INTO ${tname(table)} (id, data, updated_at) VALUES (?, ?, ?);`,
        values: [r.id, JSON.stringify(r), r.updatedAt],
      }));
      await this.conn.executeSet(set, true);
    }
  }
  async delete(table: string, id: string) {
    await this.conn.run(`DELETE FROM ${tname(table)} WHERE id = ?;`, [id]);
  }
  async clear(table: string) {
    await this.conn.run(`DELETE FROM ${tname(table)};`);
  }
  async putBlob(id: string, blob: Blob) {
    const data = await blobToBase64(blob);
    await this.conn.run('INSERT OR REPLACE INTO blobs (id, mime, data) VALUES (?, ?, ?);', [id, blob.type, data]);
  }
  async getBlob(id: string): Promise<Blob | undefined> {
    const res = await this.conn.query('SELECT mime, data FROM blobs WHERE id = ?;', [id]);
    const r = res.values?.[0];
    return r ? base64ToBlob(r.data as string, (r.mime as string) || 'application/octet-stream') : undefined;
  }
  async deleteBlob(id: string) {
    await this.conn.run('DELETE FROM blobs WHERE id = ?;', [id]);
  }
  async listBlobIds(): Promise<string[]> {
    const res = await this.conn.query('SELECT id FROM blobs;');
    return (res.values ?? []).map((v) => v.id as string);
  }
  async clearBlobs() {
    await this.conn.run('DELETE FROM blobs;');
  }
  async getMeta(key: string) {
    const res = await this.conn.query('SELECT v FROM meta WHERE k = ?;', [key]);
    return res.values?.[0]?.v as string | undefined;
  }
  async setMeta(key: string, value: string) {
    await this.conn.run('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?);', [key, value]);
  }
}
