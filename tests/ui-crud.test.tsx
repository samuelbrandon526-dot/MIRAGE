import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '@/app/router';
import { FeedbackProvider } from '@/app/providers/feedback';
import { getDb } from '@/database/database';
import { freshDb } from './helpers';

function renderAt(path: string) {
  return render(
    <FeedbackProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </FeedbackProvider>,
  );
}

beforeEach(async () => {
  cleanup();
  await freshDb();
});

describe('création par formulaire', () => {
  it('crée une décision et l’enregistre réellement dans la base', async () => {
    renderAt('/plus/decisions');
    await userEvent.click(await screen.findByRole('button', { name: /Décision/ }));
    await userEvent.type(await screen.findByLabelText(/^Décision/), 'Choisir Python');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(getDb().all('decisions')).toHaveLength(1));
    expect(getDb().all('decisions')[0].title).toBe('Choisir Python');
    expect(await screen.findByText('Choisir Python')).toBeInTheDocument();
  });

  it('refuse un formulaire invalide (champ obligatoire vide)', async () => {
    renderAt('/plus/decisions');
    await userEvent.click(await screen.findByRole('button', { name: /Décision/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer' }));
    expect(getDb().all('decisions')).toHaveLength(0);
  });

  it('crée une note puis la modifie en conservant l’ancienne version', async () => {
    const db = getDb();
    const n = db.insert('notes', { title: 'Réseaux', body: 'v1', tags: [] } as never);
    renderAt(`/plus/notes/${n.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier la note' }));
    const body = await screen.findByLabelText(/Contenu/);
    await userEvent.clear(body);
    await userEvent.type(body, 'v2');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(db.get('notes', n.id)?.body).toBe('v2'));
    const versions = db.all('noteVersions').filter((v) => v.noteId === n.id);
    expect(versions).toHaveLength(1);
    expect(versions[0].body).toBe('v1');
  });
});

describe('suppression avec confirmation', () => {
  it('ne supprime rien si l’utilisateur annule, supprime s’il confirme', async () => {
    const db = getDb();
    const n = db.insert('notes', { title: 'À supprimer', body: '', tags: [] } as never);
    renderAt(`/plus/notes/${n.id}`);

    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer la note' }));
    const dlg = await screen.findByText('Supprimer définitivement ?');
    expect(dlg).toBeInTheDocument();
    expect(db.get('notes', n.id)).toBeDefined(); // pas encore supprimée
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await waitFor(() => expect(screen.queryByText('Supprimer définitivement ?')).not.toBeInTheDocument());
    expect(db.get('notes', n.id)).toBeDefined(); // annulation : toujours là

    await userEvent.click(screen.getByRole('button', { name: 'Supprimer la note' }));
    await screen.findByText('Supprimer définitivement ?');
    const confirmBtn = within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' });
    await userEvent.click(confirmBtn);
    await waitFor(() => expect(db.get('notes', n.id)).toBeUndefined());
  });

  it('affiche l’impact avant de supprimer un projet lié à des tâches', async () => {
    const db = getDb();
    const p = db.insert('projects', { name: 'Robot', category: 'technique', status: 'doing', steps: [], milestones: [], resources: [] } as never);
    db.insert('tasks', { title: 'Souder', priority: 1, status: 'todo', projectId: p.id } as never);
    renderAt(`/plus/projets/${p.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer le projet' }));
    expect(await screen.findByText(/détachés/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(db.get('projects', p.id)).toBeDefined();
  });
});
