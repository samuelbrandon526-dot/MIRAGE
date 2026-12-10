import { beforeEach, describe, expect, it } from 'vitest';
import { Database, setDb } from '@/database/database';
import { IdbDriver } from '@/database/idb-driver';
import { MemoryDriver } from '@/database/memory-driver';
import { SCHEMA_VERSION } from '@/database/migrations';
import { settingsRepo } from '@/database/repositories';
import { TABLES } from '@/database/schema/tables';
import { freshDb } from './helpers';

let db: Database;
beforeEach(async () => {
  db = await freshDb();
});

const subject = () => db.insert('subjects', { name: 'Maths', color: '#2563EB' });

describe('base de données — création et modification', () => {
  it('crée un enregistrement avec id et dates', () => {
    const s = subject();
    expect(s.id).toBeTruthy();
    expect(s.createdAt).toBeTruthy();
    expect(db.get('subjects', s.id)?.name).toBe('Maths');
    expect(db.count('subjects')).toBe(1);
  });

  it('modifie un enregistrement et conserve la date de création', async () => {
    const s = subject();
    await new Promise((r) => setTimeout(r, 5));
    const u = db.update('subjects', s.id, { name: 'Mathématiques' });
    expect(u.name).toBe('Mathématiques');
    expect(u.createdAt).toBe(s.createdAt);
    expect(u.updatedAt >= s.updatedAt).toBe(true);
  });

  it('retire un champ mis à undefined', () => {
    const s = db.insert('subjects', { name: 'A', color: '#000', description: 'x' });
    expect(db.update('subjects', s.id, { description: undefined }).description).toBeUndefined();
  });

  it('refuse de modifier un enregistrement inexistant (pas d’erreur silencieuse)', () => {
    expect(() => db.update('subjects', 'inconnu', { name: 'x' })).toThrow(/introuvable/);
  });

  it('notifie les abonnés à chaque écriture (une seule fois par lot)', () => {
    let n = 0;
    const off = db.subscribe(() => n++);
    subject();
    expect(n).toBe(1);
    db.batch(() => {
      subject();
      subject();
    });
    expect(n).toBe(2);
    off();
  });

  it('trace l’historique des objectifs', () => {
    const g = db.insert('goals', { name: 'Objectif', domain: 'Études', priority: 1, status: 'active' });
    db.update('goals', g.id, { priority: 2 });
    const h = db.all('history').filter((x) => x.entityId === g.id);
    expect(h.length).toBe(2);
    expect(h[1].text).toContain('priority');
  });
});

describe('base de données — suppression et relations', () => {
  it('supprime en cascade les enfants (matière → chapitres → fiches, notes, TD)', () => {
    const s = subject();
    const c = db.insert('chapters', { subjectId: s.id, title: 'Ch1' });
    db.insert('flashcards', { subjectId: s.id, chapterId: c.id, question: 'q', answer: 'a' });
    db.insert('grades', { subjectId: s.id, kind: 'cc', title: 't', score: 10, max: 20, weight: 1, counts: true, date: '2026-01-01' });
    db.insert('tds', { subjectId: s.id, topic: 'TD', status: 'todo' });
    const other = db.insert('chapters', { subjectId: subject().id, title: 'Autre' });
    db.remove('subjects', s.id);
    expect(db.count('subjects')).toBe(1);
    expect(db.count('chapters')).toBe(1);
    expect(db.get('chapters', other.id)).toBeDefined();
    expect(db.count('flashcards')).toBe(0);
    expect(db.count('grades')).toBe(0);
    expect(db.count('tds')).toBe(0);
  });

  it('détache (sans supprimer) les tâches liées à un projet supprimé', () => {
    const p = db.insert('projects', { name: 'P', category: 'technique', status: 'doing', steps: [], milestones: [], resources: [] });
    const t = db.insert('tasks', { title: 'T', priority: 1, status: 'todo', projectId: p.id });
    db.remove('projects', p.id);
    const after = db.get('tasks', t.id)!;
    expect(after).toBeDefined();
    expect(after.projectId).toBeUndefined();
  });

  it('supprime les jalons d’un objectif mais conserve ses projets et tâches', () => {
    const g = db.insert('goals', { name: 'G', domain: 'x', priority: 1, status: 'active' });
    db.insert('milestones', { goalId: g.id, title: 'J', done: false });
    const p = db.insert('projects', { name: 'P', category: 'technique', status: 'doing', goalId: g.id, steps: [], milestones: [], resources: [] });
    const t = db.insert('tasks', { title: 'T', priority: 1, status: 'todo', goalId: g.id });
    db.remove('goals', g.id);
    expect(db.count('milestones')).toBe(0);
    expect(db.get('projects', p.id)?.goalId).toBeUndefined();
    expect(db.get('tasks', t.id)?.goalId).toBeUndefined();
  });

  it('retire un projet des compétences qui le référencent (champ tableau)', () => {
    const p = db.insert('projects', { name: 'P', category: 'technique', status: 'doing', steps: [], milestones: [], resources: [] });
    const k = db.insert('skills', { name: 'Python', level: 10, hours: 2, resources: [], projectIds: [p.id, 'autre'] });
    db.remove('projects', p.id);
    expect(db.get('skills', k.id)?.projectIds).toEqual(['autre']);
  });

  it('calcule l’impact AVANT suppression pour la boîte de confirmation', () => {
    const s = subject();
    const c = db.insert('chapters', { subjectId: s.id, title: 'Ch1' });
    db.insert('flashcards', { chapterId: c.id, subjectId: s.id, question: 'q', answer: 'a' });
    db.insert('tasks', { title: 't', priority: 1, status: 'todo', subjectId: s.id });
    expect(db.impact('subjects', s.id)).toEqual({ deleted: 2, unlinked: 1 });
    expect(db.count('chapters')).toBe(1); // rien n'a été supprimé
  });

  it('supprime les pièces jointes avec l’enregistrement', async () => {
    const att = db.insert('attachments', { name: 'a.png', mime: 'image/png', size: 1 });
    await db.driver.putBlob(att.id, new Blob(['x'], { type: 'image/png' }));
    const note = db.insert('notes', { title: 'n', body: '', tags: [], attachmentIds: [att.id] });
    db.remove('notes', note.id);
    await db.flush();
    expect(db.get('attachments', att.id)).toBeUndefined();
    expect(await db.driver.getBlob(att.id)).toBeUndefined();
  });
});

describe('persistance et migrations', () => {
  it('persiste les données dans IndexedDB entre deux ouvertures (hors ligne)', async () => {
    const name = 'mirage-test-' + Math.random();
    const a = new Database(new IdbDriver(name));
    await a.init();
    const s = a.insert('subjects', { name: 'Persistant', color: '#000' });
    a.insert('kv', { id: 'settings', value: { name: 'Test' } });
    await a.flush();
    await a.driver.close();

    const b = new Database(new IdbDriver(name));
    await b.init();
    expect(b.get('subjects', s.id)?.name).toBe('Persistant');
    expect((b.get('kv', 'settings')?.value as { name: string }).name).toBe('Test');
    expect(await b.driver.getMeta('schemaVersion')).toBe(String(SCHEMA_VERSION));
  });

  it('initialise proprement au premier lancement (toutes les tables vides)', async () => {
    const d = new Database(new MemoryDriver());
    await d.init();
    for (const t of TABLES) expect(d.count(t)).toBe(0);
    setDb(d);
    expect(settingsRepo.get().currency).toBe('FCFA');
    expect(settingsRepo.get().onboarded).toBe(false);
  });

  it('enregistre et relit les réglages sans écraser les valeurs par défaut', () => {
    settingsRepo.save({ name: 'Brandon', targetAverage: 14 });
    const s = settingsRepo.get();
    expect(s.name).toBe('Brandon');
    expect(s.targetAverage).toBe(14);
    expect(s.weekStart).toBe(1);
  });

  it('remonte les échecs d’écriture au lieu de les taire', async () => {
    const drv = new MemoryDriver();
    drv.put = async () => {
      throw new Error('disque plein');
    };
    const d = new Database(drv);
    await d.init();
    let msg = '';
    window.addEventListener('mirage:write-error', (e) => (msg = (e as CustomEvent<string>).detail), { once: true });
    d.insert('subjects', { name: 'x', color: '#000' });
    await d.flush();
    expect(d.lastWriteError?.message).toBe('disque plein');
    expect(msg).toBe('disque plein');
  });
});
