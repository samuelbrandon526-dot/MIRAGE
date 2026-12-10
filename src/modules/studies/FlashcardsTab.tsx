import { useState } from 'react';
import { Pencil, Play, Plus } from 'lucide-react';
import type { Flashcard } from '@/types';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Empty, ProgressBar } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { createFlashcard } from '@/services/actions';
import { dueStatus, masteryOf } from '@/services/analytics/srs';
import { formatShort } from '@/utils/date';
import { ReviewSession, type ReviewRef } from './ReviewSession';

export function FlashcardsTab() {
  const cards = useTable('flashcards');
  const subjects = useTable('subjects');
  const chapters = useTable('chapters');
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Flashcard | undefined>();
  const [session, setSession] = useState<ReviewRef[] | null>(null);
  const list = cards.filter((c) => !filter || c.subjectId === filter).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const dueList = list.filter((c) => ['overdue', 'today'].includes(dueStatus(c, today)));

  const fields: FieldDef[] = [
    { name: 'question', label: 'Question', type: 'textarea', required: true },
    { name: 'answer', label: 'Réponse', type: 'textarea', required: true },
    { name: 'subjectId', label: 'Matière', type: 'select', half: true, options: subjects.map((s) => ({ value: s.id, label: s.name })) },
    { name: 'chapterId', label: 'Chapitre', type: 'select', half: true, options: chapters.map((c) => ({ value: c.id, label: c.title })) },
  ];
  return (
    <div>
      <div className="flex gap-2 mb-3">
        <select aria-label="Filtrer par matière" className="input" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">Toutes les matières</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Fiche</Button>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        <Button variant="soft" icon={<Play size={16} />} disabled={!dueList.length} onClick={() => setSession(dueList.map((c) => ({ type: 'flashcard', id: c.id })))}>À réviser ({dueList.length})</Button>
        <Button variant="outline" icon={<Play size={16} />} disabled={!list.length} onClick={() => setSession([...list].sort(() => Math.random() - 0.5).slice(0, 20).map((c) => ({ type: 'flashcard', id: c.id })))}>Test aléatoire</Button>
      </div>
      {list.length === 0 ? <Empty title="Aucune fiche" hint="Créez des fiches question/réponse : testez votre mémoire avant de révéler la réponse." /> : (
        <ul className="space-y-2">{list.map((c) => (
          <li key={c.id} className="card-pad">
            <div className="flex justify-between gap-2"><div className="font-semibold">{c.question}</div>
              <button aria-label="Modifier la fiche" className="text-mute hover:text-ink shrink-0" onClick={() => { setEditing(c); setOpen(true); }}><Pencil size={16} /></button></div>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-mute">
              <span>{subjects.find((s) => s.id === c.subjectId)?.name ?? 'Sans matière'}</span>
              <span>Créée le {formatShort(c.createdAt.slice(0, 10))}</span>
              {c.due && <Badge tone={dueStatus(c, today) === 'overdue' ? 'bad' : dueStatus(c, today) === 'today' ? 'warn' : 'neutral'}>{formatShort(c.due)}</Badge>}
            </div>
            <div className="mt-2 flex items-center gap-2"><div className="grow"><ProgressBar value={masteryOf(c)} label="Niveau de maîtrise" /></div><span className="text-xs font-semibold">{masteryOf(c)} %</span></div>
          </li>))}</ul>
      )}
      <FormModal open={open} title={editing ? 'Modifier la fiche' : 'Nouvelle fiche'} fields={fields} initial={editing ?? {}} onClose={() => setOpen(false)}
        extraActions={editing ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('flashcards', editing.id, editing.question)) setOpen(false); }}>Supprimer</button> : undefined}
        onSubmit={(v) => { if (editing) getDb().update('flashcards', editing.id, v as Partial<Flashcard>); else createFlashcard(v as never, today); toast('Fiche enregistrée'); setOpen(false); }} />
      <ReviewSession open={!!session} items={session ?? []} onClose={() => setSession(null)} title="Test de mémoire" />
    </div>
  );
}
