import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '@/app/router';
import { FeedbackProvider } from '@/app/providers/feedback';
import { getDb } from '@/database/database';
import { seedDemo } from '@/services/demo';
import { settingsRepo } from '@/database/repositories';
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

const ROUTES = [
  '/', '/briefing', '/planning', '/planning/semaine', '/planning/jour', '/planning/taches',
  '/etudier', '/etudier/matieres', '/etudier/revisions', '/etudier/fiches', '/etudier/examens', '/etudier/tds', '/etudier/notes', '/etudier/anglais',
  '/vision', '/vision/pourquoi', '/vision/gratitude', '/vision/aspirations', '/vision/roadmap', '/vision/objectifs',
  '/progres', '/progres/statistiques', '/progres/revues', '/progres/equilibre',
  '/plus', '/plus/notes', '/plus/projets', '/plus/decisions', '/plus/focus', '/plus/livres', '/plus/competences', '/plus/sante', '/plus/finances',
  '/recherche', '/profil', '/apropos',
];

describe('navigation : chaque écran s’affiche sans erreur (base vide)', () => {
  for (const r of ROUTES) {
    it(`route ${r}`, async () => {
      renderAt(r);
      await waitFor(() => expect(document.querySelector('main')).toBeInTheDocument());
      expect(document.querySelector('main')?.textContent?.length).toBeGreaterThan(0);
    });
  }
});

describe('navigation : avec le jeu de démonstration', () => {
  it('affiche les écrans de détail et toutes les routes sans planter', async () => {
    seedDemo();
    const db = getDb();
    const paths = [
      ...ROUTES,
      ...db.all('subjects').map((s) => `/etudier/matieres/${s.id}`),
      ...db.all('chapters').map((c) => `/etudier/chapitre/${c.id}`),
      ...db.all('goals').map((g) => `/vision/objectifs/${g.id}`),
      ...db.all('notes').map((n) => `/plus/notes/${n.id}`),
      ...db.all('projects').map((p) => `/plus/projets/${p.id}`),
    ];
    for (const p of paths) {
      cleanup();
      renderAt(p);
      expect(document.querySelector('main'), p).toBeInTheDocument();
    }
  });

  it('les 7 espaces sont dans la navigation principale', () => {
    renderAt('/');
    const nav = screen.getAllByRole('navigation', { name: 'Navigation principale' })[0];
    for (const label of ['Aujourd’hui', 'Planning', 'Étudier', 'Vision', 'Progrès', 'Plus', 'Profil']) {
      expect(document.body.textContent).toContain(label);
    }
    expect(nav).toBeInTheDocument();
  });
});

describe('profil et À propos', () => {
  it('affiche l’identité du créateur', async () => {
    renderAt('/apropos');
    expect(await screen.findByText('Personal Operating System')).toBeInTheDocument();
    expect(screen.getAllByText(/Brandon Samuel/).length).toBeGreaterThan(0);
  });

  it('enregistre l’identité du profil à la sortie du champ', async () => {
    renderAt('/profil');
    const input = await screen.findByLabelText('Nom ou prénom');
    await userEvent.type(input, 'Brandon');
    await userEvent.tab();
    await waitFor(() => expect(settingsRepo.get().name).toBe('Brandon'));
  });
});
