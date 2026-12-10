import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Pencil, Plus, Trash2, ArrowLeft } from 'lucide-react';
import type { Chapter, Subject } from '@/types';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Card, ColorDot, Empty, IconButton, ProgressBar, SectionTitle } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { AttachmentList } from '@/components/common/Attachment';
import { LineChart, dateLabel } from '@/components/charts/charts';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { createChapter, createFlashcard } from '@/services/actions';
import { dueStatus, masteryOf, RATING_LABELS } from '@/services/analytics/srs';
import { chapterCurve } from '@/services/analytics/stats';
import { useSnapshot } from '@/hooks/useSnapshot';
import { formatShort } from '@/utils/date';
import { mean } from '@/utils/text';
import { ReviewSession } from './ReviewSession';

const subjectFields: FieldDef[] = [
  { name: 'name', label: 'Nom de la matière', type: 'text', required: true },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'credits', label: 'Crédits (indicatif, jamais un coefficient)', type: 'number', min: 0, half: true },
  { name: 'semester', label: 'Semestre', type: 'text', half: true, placeholder: 'S1' },
  { name: 'color', label: 'Couleur', type: 'color' },
];

export const subjectProgress = (chapters: Chapter[]) => (chapters.length ? Math.round(mean(chapters.map((c) => masteryOf(c)))) : 0);

export function SubjectsTab() {
  const subjects = useTable('subjects');
  const chapters = useTable('chapters');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | undefined>();
  const toast = useToast();
  return (
    <div>
      <div className="flex justify-between items-center mb-3"><p className="text-sm text-mute">{subjects.length} matière(s)</p><Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Matière</Button></div>
      {subjects.length === 0 ? <Empty title="Aucune matière" hint="Créez vos matières, puis ajoutez-y des chapitres à réviser." action={<Button icon={<Plus size={18} />} onClick={() => setOpen(true)}>Créer une matière</Button>} /> : (
        <ul className="space-y-3">
          {subjects.map((s) => {
            const ch = chapters.filter((c) => c.subjectId === s.id);
            const p = subjectProgress(ch);
            return (
              <li key={s.id}><Link to={`/etudier/matieres/${s.id}`} className="card-pad flex items-center gap-3 hover:border-brand transition">
                <ColorDot color={s.color} size={14} />
                <div className="grow min-w-0"><div className="font-semibold truncate">{s.name}</div><div className="text-xs text-mute mb-1">{ch.length} chapitre(s){s.credits ? ` · ${s.credits} crédits` : ''}</div><ProgressBar value={p} color={s.color} label={`Progression ${s.name}`} /></div>
                <span className="text-sm font-bold w-10 text-right">{p}%</span><ChevronRight size={18} className="text-mute" /></Link></li>
            );
          })}
        </ul>
      )}
      <FormModal open={open} title={editing ? 'Modifier la matière' : 'Nouvelle matière'} fields={subjectFields} initial={{ color: '#2563EB', ...(editing ?? {}) }} onClose={() => setOpen(false)}
        onSubmit={(v) => { if (editing) getDb().update('subjects', editing.id, v as Partial<Subject>); else getDb().insert('subjects', v as never); toast('Matière enregistrée'); setOpen(false); }} />
    </div>
  );
}

const chapterFields: FieldDef[] = [
  { name: 'title', label: 'Titre', type: 'text', required: true },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'summary', label: 'Résumé', type: 'textarea' },
  { name: 'keyPoints', label: 'Points essentiels', type: 'lines' },
  { name: 'formulas', label: 'Formules', type: 'lines' },
  { name: 'recallQuestions', label: 'Questions de rappel', type: 'lines' },
  { name: 'attachmentIds', label: 'Documents et images', type: 'files' },
];

export function SubjectDetail() {
  const { subjectId } = useParams();
  const subject = useTable('subjects').find((s) => s.id === subjectId);
  const chapters = useTable('chapters').filter((c) => c.subjectId === subjectId);
  const today = useToday();
  const nav = useNavigate();
  const del = useDeleter();
  const toast = useToast();
  const [editSubject, setEditSubject] = useState(false);
  const [newChapter, setNewChapter] = useState(false);
  if (!subject) return <Empty title="Matière introuvable" action={<Button onClick={() => nav('/etudier/matieres')}>Retour</Button>} />;
  const p = subjectProgress(chapters);
  return (
    <div>
      <button onClick={() => nav('/etudier/matieres')} className="flex items-center gap-1 text-sm text-mute mb-3"><ArrowLeft size={16} />Matières</button>
      <Card accent>
        <div className="flex items-center gap-2"><ColorDot color={subject.color} size={14} /><h2 className="text-xl font-extrabold grow">{subject.name}</h2>
          <IconButton label="Modifier la matière" onClick={() => setEditSubject(true)}><Pencil size={18} /></IconButton>
          <IconButton label="Supprimer la matière" onClick={async () => { if (await del('subjects', subject.id, subject.name)) nav('/etudier/matieres'); }}><Trash2 size={18} /></IconButton></div>
        {subject.description && <p className="text-sm text-mute mt-1">{subject.description}</p>}
        <div className="mt-3"><div className="flex justify-between text-sm mb-1"><span>Progression (maîtrise moyenne)</span><b>{p} %</b></div><ProgressBar value={p} color={subject.color} label="Progression" /></div>
      </Card>
      <SectionTitle action={<Button small icon={<Plus size={16} />} onClick={() => setNewChapter(true)}>Chapitre</Button>}>Chapitres ({chapters.length})</SectionTitle>
      {chapters.length === 0 ? <Empty title="Aucun chapitre" hint="Chaque chapitre entre dans le cycle de révision J+1, J+3, J+7…" /> : (
        <ul className="space-y-2">{chapters.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt)).map((c) => {
          const st = dueStatus(c, today);
          return <li key={c.id}><Link to={`/etudier/chapitre/${c.id}`} className="card-pad flex items-center gap-3 hover:border-brand"><div className="grow min-w-0"><div className="font-medium truncate">{c.title}</div><div className="text-xs text-mute">Maîtrise {masteryOf(c)} %{c.due ? ` · prochaine révision ${formatShort(c.due)}` : ''}</div></div>
            {st === 'overdue' && <Badge tone="bad">En retard</Badge>}{st === 'today' && <Badge tone="warn">Aujourd’hui</Badge>}<ChevronRight size={18} className="text-mute" /></Link></li>;
        })}</ul>
      )}
      <FormModal open={editSubject} title="Modifier la matière" fields={subjectFields} initial={subject} onClose={() => setEditSubject(false)} onSubmit={(v) => { getDb().update('subjects', subject.id, v as Partial<Subject>); toast('Matière modifiée'); setEditSubject(false); }} />
      <FormModal open={newChapter} title="Nouveau chapitre" fields={chapterFields} onClose={() => setNewChapter(false)}
        onSubmit={(v) => { createChapter({ ...v, subjectId: subject.id } as never, today); toast('Chapitre créé : première révision demain'); setNewChapter(false); }} />
    </div>
  );
}

export function ChapterDetail() {
  const { chapterId } = useParams();
  const s = useSnapshot();
  const today = useToday();
  const nav = useNavigate();
  const del = useDeleter();
  const toast = useToast();
  const [edit, setEdit] = useState(false);
  const [review, setReview] = useState(false);
  const [card, setCard] = useState(false);
  const c = s.chapters.find((x) => x.id === chapterId);
  if (!c) return <Empty title="Chapitre introuvable" action={<Button onClick={() => nav('/etudier/matieres')}>Retour</Button>} />;
  const subject = s.subjects.find((x) => x.id === c.subjectId);
  const cards = s.flashcards.filter((f) => f.chapterId === c.id);
  const history = s.revisions.filter((r) => r.targetType === 'chapter' && r.targetId === c.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const curve = chapterCurve(s, c.id);
  const st = dueStatus(c, today);
  return (
    <div>
      <button onClick={() => nav(`/etudier/matieres/${c.subjectId}`)} className="flex items-center gap-1 text-sm text-mute mb-3"><ArrowLeft size={16} />{subject?.name ?? 'Matière'}</button>
      <Card accent>
        <h2 className="text-xl font-extrabold">{c.title}</h2>
        {c.description && <p className="text-sm text-mute mt-1">{c.description}</p>}
        <div className="flex flex-wrap gap-2 mt-3 items-center">
          <Badge tone="brand">Maîtrise {masteryOf(c)} %</Badge>
          {c.due && <Badge tone={st === 'overdue' ? 'bad' : st === 'today' ? 'warn' : 'neutral'}>Prochaine révision : {formatShort(c.due)}</Badge>}
          <Badge>{c.reps ?? 0} révision(s)</Badge>{!!c.lapses && <Badge tone="warn">{c.lapses} oubli(s)</Badge>}
        </div>
        <div className="flex gap-2 mt-4 flex-wrap">
          <Button onClick={() => setReview(true)}>Réviser maintenant</Button>
          <Button variant="outline" icon={<Pencil size={16} />} onClick={() => setEdit(true)}>Modifier</Button>
          <Button variant="ghost" icon={<Trash2 size={16} />} onClick={async () => { if (await del('chapters', c.id, c.title)) nav(`/etudier/matieres/${c.subjectId}`); }}>Supprimer</Button>
        </div>
      </Card>

      {c.summary && <><SectionTitle>Résumé</SectionTitle><Card><p className="whitespace-pre-wrap text-sm">{c.summary}</p></Card></>}
      {!!c.keyPoints?.length && <><SectionTitle>Points essentiels</SectionTitle><Card><ul className="list-disc pl-5 text-sm space-y-1">{c.keyPoints.map((p, i) => <li key={i}>{p}</li>)}</ul></Card></>}
      {!!c.formulas?.length && <><SectionTitle>Formules</SectionTitle><Card><ul className="font-mono text-sm space-y-1">{c.formulas.map((p, i) => <li key={i}>{p}</li>)}</ul></Card></>}
      {!!c.recallQuestions?.length && <><SectionTitle>Questions de rappel</SectionTitle><Card><ul className="list-disc pl-5 text-sm space-y-1">{c.recallQuestions.map((p, i) => <li key={i}>{p}</li>)}</ul></Card></>}
      {!!c.attachmentIds?.length && <><SectionTitle>Documents et images</SectionTitle><AttachmentList ids={c.attachmentIds} /></>}

      <SectionTitle action={<Button small icon={<Plus size={16} />} onClick={() => setCard(true)}>Fiche</Button>}>Fiches de mémorisation ({cards.length})</SectionTitle>
      {cards.length === 0 ? <p className="text-sm text-mute">Aucune fiche pour ce chapitre.</p> : <ul className="space-y-2">{cards.map((f) => <li key={f.id} className="card-pad"><div className="font-medium">{f.question}</div><div className="text-sm text-mute">{f.answer}</div></li>)}</ul>}

      <SectionTitle>Courbe de progression</SectionTitle>
      <Card><LineChart points={curve.map((p) => ({ label: dateLabel(p.date), value: p.value }))} max={100} unit=" %" ariaLabel="Maîtrise du chapitre après chaque révision" /></Card>

      <SectionTitle>Historique des révisions</SectionTitle>
      {history.length === 0 ? <p className="text-sm text-mute">Aucune révision enregistrée.</p> : (
        <ul className="space-y-1">{history.map((r) => <li key={r.id} className="card-pad !py-2 flex justify-between text-sm"><span>{formatShort(r.date)}</span><span className="font-semibold">{RATING_LABELS[r.rating]}</span><span className="text-mute">→ J+{r.intervalDays}</span></li>)}</ul>
      )}

      <FormModal open={edit} title="Modifier le chapitre" fields={chapterFields} initial={c} onClose={() => setEdit(false)} onSubmit={(v) => { getDb().update('chapters', c.id, v as Partial<Chapter>); toast('Chapitre enregistré'); setEdit(false); }} />
      <FormModal open={card} title="Nouvelle fiche" fields={[{ name: 'question', label: 'Question', type: 'textarea', required: true }, { name: 'answer', label: 'Réponse', type: 'textarea', required: true }]} onClose={() => setCard(false)}
        onSubmit={(v) => { createFlashcard({ question: v.question, answer: v.answer, subjectId: c.subjectId, chapterId: c.id }, today); toast('Fiche créée'); setCard(false); }} />
      <ReviewSession open={review} items={[{ type: 'chapter', id: c.id }]} onClose={() => setReview(false)} title={c.title} />
    </div>
  );
}
