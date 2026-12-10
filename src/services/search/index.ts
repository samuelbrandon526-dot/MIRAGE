import type { Snapshot } from '../analytics/snapshot';
import { normalize } from '@/utils/text';

export interface SearchHit {
  type: string;
  typeLabel: string;
  id: string;
  title: string;
  snippet: string;
  route: string;
  score: number;
}

interface Doc {
  type: string;
  typeLabel: string;
  id: string;
  title: string;
  body: string;
  route: string;
}

/** Construit l'index texte local à partir de toutes les données indexables. */
export function buildIndex(s: Snapshot): Doc[] {
  const d: Doc[] = [];
  const add = (type: string, typeLabel: string, id: string, title: string, body: (string | undefined)[], route: string) =>
    d.push({ type, typeLabel, id, title, body: body.filter(Boolean).join(' · '), route });

  s.notes.forEach((n) => add('note', 'Note', n.id, n.title, [n.body, n.tags.join(' '), n.folder], '/plus/notes'));
  s.subjects.forEach((x) => add('subject', 'Matière', x.id, x.name, [x.description], '/etudier/matieres'));
  s.chapters.forEach((c) =>
    add('chapter', 'Chapitre', c.id, c.title, [c.description, c.summary, c.keyPoints?.join(' '), c.formulas?.join(' '), c.recallQuestions?.join(' ')], '/etudier/matieres'),
  );
  s.flashcards.forEach((f) => add('card', 'Fiche', f.id, f.question, [f.answer], '/etudier/fiches'));
  s.tasks.forEach((t) => add('task', 'Tâche', t.id, t.title, [t.notes], '/planning/taches'));
  s.events.forEach((e) => add('event', 'Événement', e.id, e.title, [e.description, e.location], '/planning'));
  s.goals.forEach((g) => add('goal', 'Objectif', g.id, g.name, [g.description, g.why, g.domain], '/vision/objectifs'));
  s.visionCards.forEach((v) => add('vision', 'Vision', v.id, v.title, [v.description, v.why], '/vision'));
  s.aspirations.forEach((a) => add('aspiration', 'Aspiration', a.id, a.title, [a.text], '/vision/aspirations'));
  s.gratitude.forEach((g) => add('gratitude', 'Gratitude', g.id, g.date, [g.text], '/vision/gratitude'));
  s.roadmap.forEach((r) => add('roadmap', 'Roadmap', r.id, r.title, [r.description, r.why, r.nextAction, r.domain], '/vision/roadmap'));
  s.projects.forEach((p) => add('project', 'Projet', p.id, p.name, [p.description, p.finalReview, p.steps.map((x) => x.text).join(' '), p.resources.map((r) => r.label).join(' ')], '/plus/projets'));
  s.decisions.forEach((x) => add('decision', 'Décision', x.id, x.title, [x.context, x.problem, x.reasons, x.lesson, x.options?.join(' ')], '/plus/decisions'));
  s.books.forEach((b) => add('book', 'Livre', b.id, b.title, [b.author, b.summary, b.notes], '/plus/livres'));
  s.skills.forEach((k) => add('skill', 'Compétence', k.id, k.name, [k.description, k.resources.map((r) => r.label).join(' ')], '/plus/competences'));
  s.habits.forEach((h) => add('habit', 'Habitude', h.id, h.name, [h.trigger, h.target, h.minimalVersion], '/progres/habitudes'));
  s.exams.forEach((e) => add('exam', 'Examen', e.id, e.title, [e.description, e.room], '/etudier/examens'));
  s.tds.forEach((t) => add('td', 'TD', t.id, t.topic, [t.hardExercises?.join(' ')], '/etudier/tds'));
  s.englishErrors.forEach((e) => add('english', 'Anglais', e.id, e.mistake, [e.correction, e.note], '/etudier/anglais'));
  s.personalReviews.forEach((r) => add('review', 'Revue', r.id, `Revue ${r.periodStart}`, Object.values(r.fields), '/progres/revues'));
  s.transactions.forEach((t) => add('transaction', 'Transaction', t.id, t.reason || t.category, [t.category, String(t.amount)], '/plus/finances'));
  return d;
}

function snippet(body: string, tokens: string[]): string {
  const nb = normalize(body);
  let idx = -1;
  for (const t of tokens) {
    idx = nb.indexOf(t);
    if (idx >= 0) break;
  }
  if (idx < 0) return body.slice(0, 90);
  // L'index correspond au texte normalisé ; on approxime la position sur le texte d'origine.
  const start = Math.max(0, Math.min(idx, body.length) - 30);
  return (start > 0 ? '…' : '') + body.slice(start, start + 110) + (body.length > start + 110 ? '…' : '');
}

/** Recherche plein texte locale : tous les mots doivent être présents (insensible à la casse et aux accents). */
export function search(index: Doc[], query: string, limit = 60): SearchHit[] {
  const tokens = normalize(query).split(' ').filter(Boolean);
  if (!tokens.length) return [];
  const hits: SearchHit[] = [];
  for (const doc of index) {
    const nt = normalize(doc.title);
    const nb = normalize(doc.body);
    if (!tokens.every((t) => nt.includes(t) || nb.includes(t))) continue;
    let score = 0;
    for (const t of tokens) {
      if (nt === t) score += 10;
      else if (nt.startsWith(t)) score += 6;
      else if (nt.includes(t)) score += 4;
      if (nb.includes(t)) score += 1;
    }
    hits.push({ type: doc.type, typeLabel: doc.typeLabel, id: doc.id, title: doc.title, snippet: snippet(doc.body, tokens), route: doc.route, score });
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}

export function globalSearch(s: Snapshot, query: string): SearchHit[] {
  return search(buildIndex(s), query);
}

/** Liens entre notes : [[Titre d'une note]] dans le corps crée une relation. Utilisé pour le graphe. */
export function noteGraph(s: Snapshot): { nodes: { id: string; title: string; favorite?: boolean }[]; edges: { from: string; to: string }[] } {
  const byTitle = new Map(s.notes.map((n) => [normalize(n.title), n.id]));
  const edges: { from: string; to: string }[] = [];
  const seen = new Set<string>();
  for (const n of s.notes) {
    for (const m of n.body.matchAll(/\[\[([^\]]+)\]\]/g)) {
      const to = byTitle.get(normalize(m[1]));
      const key = `${n.id}>${to}`;
      if (to && to !== n.id && !seen.has(key)) {
        seen.add(key);
        edges.push({ from: n.id, to });
      }
    }
  }
  return { nodes: s.notes.map((n) => ({ id: n.id, title: n.title, favorite: n.favorite })), edges };
}
