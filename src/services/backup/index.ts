import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { TableName } from '@/types';
import { getDb } from '@/database/database';
import { TABLES } from '@/database/schema/tables';
import { SCHEMA_VERSION } from '@/database/migrations';
import { isoNow } from '@/utils/date';
import { metaRepo } from '@/database/repositories';
import type { Row } from '@/database/driver';

export const BACKUP_APP = 'MIRAGE';
export const BACKUP_FORMAT = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  schemaVersion: number;
  exportedAt: string;
  tables: Partial<Record<TableName, Row[]>>;
  /** Pièces jointes : binaires encodés en base64 (clé = id de la ligne `attachments`). */
  blobs: Record<string, { mime: string; data: string }>;
}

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

/** Produit l'objet de sauvegarde complet (données + pièces jointes). */
export async function createBackup(): Promise<BackupFile> {
  const db = getDb();
  await db.flush();
  const tables: BackupFile['tables'] = {};
  for (const t of TABLES) tables[t] = db.all(t) as unknown as Row[];
  const blobs: BackupFile['blobs'] = {};
  for (const att of db.all('attachments')) {
    const b = await db.driver.getBlob(att.id);
    if (b) blobs[att.id] = { mime: b.type || att.mime, data: await blobToBase64(b) };
  }
  return { app: BACKUP_APP, format: BACKUP_FORMAT, schemaVersion: SCHEMA_VERSION, exportedAt: isoNow(), tables, blobs };
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  counts: Partial<Record<TableName, number>>;
  totalRows: number;
  attachments: number;
  file?: BackupFile;
}

/** Valide le contenu d'un fichier de sauvegarde sans rien modifier. */
export function validateBackup(raw: unknown): ValidationResult {
  const res: ValidationResult = { ok: false, errors: [], warnings: [], counts: {}, totalRows: 0, attachments: 0 };
  if (!raw || typeof raw !== 'object') {
    res.errors.push('Le fichier n’est pas une sauvegarde MIRAGE valide.');
    return res;
  }
  const f = raw as Partial<BackupFile>;
  if (f.app !== BACKUP_APP) res.errors.push('Ce fichier n’a pas été créé par MIRAGE.');
  if (typeof f.format !== 'number' || f.format > BACKUP_FORMAT) res.errors.push('Format de sauvegarde inconnu ou plus récent que cette version de MIRAGE.');
  if (typeof f.schemaVersion !== 'number') res.errors.push('Version de schéma manquante.');
  else if (f.schemaVersion > SCHEMA_VERSION) res.errors.push('Cette sauvegarde provient d’une version plus récente de MIRAGE : mettez l’application à jour.');
  if (!f.tables || typeof f.tables !== 'object') res.errors.push('Aucune table de données dans le fichier.');
  if (res.errors.length) return res;

  for (const [name, rows] of Object.entries(f.tables!)) {
    if (!(TABLES as string[]).includes(name)) {
      res.warnings.push(`Table inconnue ignorée : ${name}`);
      continue;
    }
    if (!Array.isArray(rows)) {
      res.errors.push(`Table « ${name} » invalide.`);
      continue;
    }
    let bad = 0;
    for (const r of rows) {
      if (!r || typeof r !== 'object' || typeof (r as Row).id !== 'string' || typeof (r as Row).createdAt !== 'string') bad++;
    }
    if (bad) res.errors.push(`Table « ${name} » : ${bad} enregistrement(s) invalide(s) (identifiant ou date manquants).`);
    res.counts[name as TableName] = rows.length;
    res.totalRows += rows.length;
  }
  const blobs = f.blobs && typeof f.blobs === 'object' ? f.blobs : {};
  for (const [id, b] of Object.entries(blobs)) {
    if (!b || typeof b.data !== 'string') res.errors.push(`Pièce jointe ${id} corrompue.`);
  }
  res.attachments = Object.keys(blobs).length;
  res.ok = res.errors.length === 0;
  if (res.ok) res.file = { ...(f as BackupFile), blobs: blobs as BackupFile['blobs'] };
  return res;
}

export function parseBackupText(text: string): ValidationResult {
  try {
    return validateBackup(JSON.parse(text));
  } catch {
    return { ok: false, errors: ['Fichier illisible : ce n’est pas du JSON valide.'], warnings: [], counts: {}, totalRows: 0, attachments: 0 };
  }
}

export interface ConflictReport {
  /** Enregistrements présents des deux côtés avec des contenus différents. */
  conflicts: number;
  /** Enregistrements de la sauvegarde absents de l'appareil. */
  added: number;
  /** Enregistrements identiques. */
  same: number;
}

/** Compare la sauvegarde aux données actuelles (détection de conflits par identifiant). */
export function analyzeConflicts(file: BackupFile): ConflictReport {
  const db = getDb();
  const rep: ConflictReport = { conflicts: 0, added: 0, same: 0 };
  for (const t of TABLES) {
    for (const r of file.tables[t] ?? []) {
      const cur = db.get(t, r.id) as unknown as Row | undefined;
      if (!cur) rep.added++;
      else if (JSON.stringify(cur) === JSON.stringify(r)) rep.same++;
      else rep.conflicts++;
    }
  }
  return rep;
}

export type RestoreMode = 'replace' | 'merge';

export interface RestoreResult {
  mode: RestoreMode;
  added: number;
  updated: number;
  keptLocal: number;
  replaced: number;
}

/**
 * Restaure une sauvegarde déjà validée.
 * - replace : remplace TOUTES les données (l'appelant doit avoir obtenu la confirmation de l'utilisateur).
 * - merge   : conserve les deux jeux ; en cas de conflit, la version la plus récente (updatedAt) l'emporte.
 */
export async function restoreBackup(file: BackupFile, mode: RestoreMode): Promise<RestoreResult> {
  const db = getDb();
  const res: RestoreResult = { mode, added: 0, updated: 0, keptLocal: 0, replaced: 0 };
  db.batch(() => {
    if (mode === 'replace') {
      for (const t of TABLES) {
        res.replaced += db.count(t);
        db.replaceTable(t, (file.tables[t] ?? []) as never);
      }
    } else {
      for (const t of TABLES) {
        for (const r of file.tables[t] ?? []) {
          const cur = db.get(t, r.id) as unknown as Row | undefined;
          if (!cur) {
            db.putRaw(t, r as never);
            res.added++;
          } else if (JSON.stringify(cur) === JSON.stringify(r)) {
            res.keptLocal++;
          } else if ((r.updatedAt ?? '') > (cur.updatedAt ?? '')) {
            db.putRaw(t, r as never);
            res.updated++;
          } else res.keptLocal++;
        }
      }
    }
  });
  await db.flush();
  // Pièces jointes
  if (mode === 'replace') await db.driver.clearBlobs();
  for (const [id, b] of Object.entries(file.blobs)) {
    if (mode === 'merge' && (await db.driver.getBlob(id))) continue;
    await db.driver.putBlob(id, base64ToBlob(b.data, b.mime));
  }
  await db.flush();
  return res;
}

// ───── Export / import de fichiers ─────
export function backupFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `mirage-sauvegarde-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

/** Exporte la sauvegarde : partage Android (Filesystem + Share) ou téléchargement navigateur. */
export async function exportBackup(): Promise<{ method: 'share' | 'download'; fileName: string; size: number }> {
  const backup = await createBackup();
  const json = JSON.stringify(backup);
  const fileName = backupFileName();
  if (Capacitor.isNativePlatform()) {
    const w = await Filesystem.writeFile({ path: fileName, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: 'Sauvegarde MIRAGE', text: 'Sauvegarde MIRAGE', url: w.uri, dialogTitle: 'Enregistrer la sauvegarde MIRAGE' });
    metaRepo.set('lastBackupAt', isoNow());
    return { method: 'share', fileName, size: json.length };
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  metaRepo.set('lastBackupAt', isoNow());
  return { method: 'download', fileName, size: json.length };
}
