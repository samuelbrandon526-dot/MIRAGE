import type { Attachment } from '@/types';
import { getDb } from '../database';
import { fileToStorableBlob } from '@/utils/image';

const urlCache = new Map<string, string>();

export const attachmentsRepo = {
  /** Enregistre un fichier (les images sont réduites) et retourne l'enregistrement. */
  async add(file: Blob, name: string): Promise<Attachment> {
    const db = getDb();
    const blob = await fileToStorableBlob(file);
    const att = db.insert('attachments', { name, mime: blob.type || 'application/octet-stream', size: blob.size });
    await db.driver.putBlob(att.id, blob);
    return att;
  },
  async getBlob(id: string): Promise<Blob | undefined> {
    return getDb().driver.getBlob(id);
  },
  /** URL objet pour afficher une image / lire un audio ; mise en cache. */
  async url(id: string): Promise<string | undefined> {
    const cached = urlCache.get(id);
    if (cached) return cached;
    const blob = await getDb().driver.getBlob(id);
    if (!blob) return undefined;
    const u = URL.createObjectURL(blob);
    urlCache.set(id, u);
    return u;
  },
  remove(id: string) {
    const u = urlCache.get(id);
    if (u) {
      URL.revokeObjectURL(u);
      urlCache.delete(id);
    }
    getDb().removeAttachment(id);
  },
  /** Supprime les binaires orphelins (sans ligne `attachments`). */
  async purgeOrphans(): Promise<number> {
    const db = getDb();
    const ids = await db.driver.listBlobIds();
    let n = 0;
    for (const id of ids) {
      if (!db.get('attachments', id)) {
        await db.driver.deleteBlob(id);
        n++;
      }
    }
    return n;
  },
};
