import { beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '@/database/database';
import { analyzeConflicts, createBackup, parseBackupText, restoreBackup, validateBackup } from '@/services/backup';
import { attachmentsRepo, settingsRepo } from '@/database/repositories';
import { freshDb } from './helpers';

let db: Database;
beforeEach(async () => {
  db = await freshDb();
});

async function populate() {
  settingsRepo.save({ name: 'Brandon' });
  const s = db.insert('subjects', { name: 'Maths', color: '#000' });
  db.insert('chapters', { subjectId: s.id, title: 'Dérivées' });
  db.insert('transactions', { type: 'expense', amount: 1000, category: 'Transport', date: '2026-01-02' });
  db.insert('notes', { title: 'N', body: 'b', tags: [] });
  const att = db.insert('attachments', { name: 'f.txt', mime: 'text/plain', size: 5 });
  await db.driver.putBlob(att.id, new Blob(['hello'], { type: 'text/plain' }));
  return { s, att };
}

describe('sauvegarde et restauration', () => {
  it('exporte toutes les tables et les pièces jointes', async () => {
    const { att } = await populate();
    const b = await createBackup();
    expect(b.app).toBe('MIRAGE');
    expect(b.tables.subjects).toHaveLength(1);
    expect(b.tables.chapters).toHaveLength(1);
    expect(b.tables.transactions).toHaveLength(1);
    expect(b.blobs[att.id].data).toBe(btoa('hello'));
    const v = validateBackup(JSON.parse(JSON.stringify(b)));
    expect(v.ok).toBe(true);
    expect(v.totalRows).toBeGreaterThan(4);
    expect(v.attachments).toBe(1);
  });

  it('refuse les fichiers invalides avec un message clair', () => {
    expect(parseBackupText('pas du json').errors[0]).toMatch(/JSON/);
    expect(validateBackup(null).ok).toBe(false);
    expect(validateBackup({ app: 'AUTRE', format: 1, schemaVersion: 1, tables: {} }).errors.join()).toMatch(/pas été créé par MIRAGE/);
    expect(validateBackup({ app: 'MIRAGE', format: 99, schemaVersion: 1, tables: {} }).ok).toBe(false);
    expect(validateBackup({ app: 'MIRAGE', format: 1, schemaVersion: 999, tables: {} }).errors.join()).toMatch(/plus récente/);
    const bad = validateBackup({ app: 'MIRAGE', format: 1, schemaVersion: 1, tables: { subjects: [{ nom: 'sans id' }] } });
    expect(bad.ok).toBe(false);
    expect(bad.errors.join()).toMatch(/invalide/);
  });

  it('restaure en remplaçant toutes les données (après sauvegarde, sur une base vide)', async () => {
    const { s, att } = await populate();
    const file = validateBackup(JSON.parse(JSON.stringify(await createBackup()))).file!;

    // Nouvelle base vide + une donnée parasite qui doit disparaître au remplacement
    db = await freshDb();
    db.insert('subjects', { name: 'Parasite', color: '#fff' });
    const r = await restoreBackup(file, 'replace');
    expect(r.replaced).toBe(1);
    expect(db.get('subjects', s.id)?.name).toBe('Maths');
    expect(db.all('subjects')).toHaveLength(1);
    expect(db.count('chapters')).toBe(1);
    expect(settingsRepo.get().name).toBe('Brandon');
    const blob = await attachmentsRepo.getBlob(att.id);
    expect(blob).toBeDefined();
    expect(await blob!.text()).toBe('hello');
  });

  it('détecte les conflits avant fusion', async () => {
    const { s } = await populate();
    const file = (await createBackup()) as Awaited<ReturnType<typeof createBackup>>;
    expect(analyzeConflicts(file).conflicts).toBe(0);
    db.update('subjects', s.id, { name: 'Modifié localement' });
    db.insert('subjects', { name: 'Nouveau local', color: '#000' });
    const rep = analyzeConflicts(file);
    expect(rep.conflicts).toBe(1);
  });

  it('fusionne en gardant la version la plus récente et sans rien perdre', async () => {
    const { s } = await populate();
    const file = JSON.parse(JSON.stringify(await createBackup()));
    // Sauvegarde plus ancienne pour Maths ; une matière ajoutée seulement dans la sauvegarde
    await new Promise((r) => setTimeout(r, 5));
    db.update('subjects', s.id, { name: 'Version locale récente' });
    file.tables.subjects.push({ id: 'externe', name: 'Venue de la sauvegarde', color: '#000', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' });
    const v = validateBackup(file);
    expect(v.ok).toBe(true);
    const r = await restoreBackup(v.file!, 'merge');
    expect(r.added).toBe(1);
    expect(db.get('subjects', s.id)?.name).toBe('Version locale récente'); // local plus récent conservé
    expect(db.get('subjects', 'externe')?.name).toBe('Venue de la sauvegarde');
    expect(db.count('chapters')).toBe(1);
  });

  it('fusion : la sauvegarde l’emporte si elle est plus récente', async () => {
    const { s } = await populate();
    const file = JSON.parse(JSON.stringify(await createBackup()));
    file.tables.subjects[0].name = 'Version sauvegarde';
    file.tables.subjects[0].updatedAt = '2999-01-01T00:00:00.000Z';
    const r = await restoreBackup(validateBackup(file).file!, 'merge');
    expect(r.updated).toBe(1);
    expect(db.get('subjects', s.id)?.name).toBe('Version sauvegarde');
  });
});
