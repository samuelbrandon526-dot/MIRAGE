import { describe, expect, it } from 'vitest';
import { globalSearch, noteGraph } from '@/services/search';
import { base, snap } from './helpers';

describe('recherche locale', () => {
  const s = snap({
    notes: [
      { ...base, id: 'n1', title: 'Théorème de Pythagore', body: 'a² + b² = c². Voir [[Trigonométrie]]', tags: ['géométrie'] },
      { ...base, id: 'n2', title: 'Trigonométrie', body: 'Sinus, cosinus', tags: [] },
    ],
    chapters: [{ ...base, id: 'c', subjectId: 's', title: 'Géométrie plane', summary: 'Pythagore et Thalès' }],
    goals: [{ ...base, id: 'g', name: 'Devenir ingénieur', domain: 'Carrière', priority: 1, status: 'active' }],
  });
  it('trouve sans tenir compte des accents ni de la casse, dans tous les modules', () => {
    const hits = globalSearch(s, 'pythagore');
    expect(hits.map((h) => h.type).sort()).toEqual(['chapter', 'note']);
    expect(globalSearch(s, 'THEOREME')[0].id).toBe('n1');
    expect(globalSearch(s, 'ingenieur')[0].typeLabel).toBe('Objectif');
  });
  it('exige tous les mots et ne renvoie rien pour une requête vide ou inconnue', () => {
    expect(globalSearch(s, 'pythagore sinus')).toHaveLength(0);
    expect(globalSearch(s, '   ')).toHaveLength(0);
    expect(globalSearch(s, 'zzzz')).toHaveLength(0);
  });
  it('construit le graphe des liens entre notes à partir de [[Titre]]', () => {
    const g = noteGraph(s);
    expect(g.nodes).toHaveLength(2);
    expect(g.edges).toEqual([{ from: 'n1', to: 'n2' }]);
  });
});
