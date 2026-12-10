import type { EntityLink } from '@/types';
import type { Snapshot } from '@/services/analytics/snapshot';

export const LINK_TYPES: { value: EntityLink['type']; label: string }[] = [
  { value: 'subject', label: 'Matière' }, { value: 'chapter', label: 'Chapitre' }, { value: 'book', label: 'Livre' },
  { value: 'project', label: 'Projet' }, { value: 'goal', label: 'Objectif' }, { value: 'skill', label: 'Compétence' }, { value: 'decision', label: 'Décision' },
];

export function linkOptions(s: Snapshot, type: EntityLink['type']): { id: string; label: string }[] {
  switch (type) {
    case 'subject': return s.subjects.map((x) => ({ id: x.id, label: x.name }));
    case 'chapter': return s.chapters.map((x) => ({ id: x.id, label: x.title }));
    case 'book': return s.books.map((x) => ({ id: x.id, label: x.title }));
    case 'project': return s.projects.map((x) => ({ id: x.id, label: x.name }));
    case 'goal': return s.goals.map((x) => ({ id: x.id, label: x.name }));
    case 'skill': return s.skills.map((x) => ({ id: x.id, label: x.name }));
    case 'decision': return s.decisions.map((x) => ({ id: x.id, label: x.title }));
  }
}

export function linkLabel(s: Snapshot, l: EntityLink): string | undefined {
  return linkOptions(s, l.type).find((o) => o.id === l.id)?.label;
}

export function linkRoute(l: EntityLink): string {
  switch (l.type) {
    case 'subject': return `/etudier/matieres/${l.id}`;
    case 'chapter': return `/etudier/chapitre/${l.id}`;
    case 'book': return '/plus/livres';
    case 'project': return `/plus/projets/${l.id}`;
    case 'goal': return `/vision/objectifs/${l.id}`;
    case 'skill': return '/plus/competences';
    case 'decision': return '/plus/decisions';
  }
}
