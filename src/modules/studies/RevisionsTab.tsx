import { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Card, Empty, SectionTitle, Stat } from '@/components/common/ui';
import { dueStatus, INTERVALS, overdueDays, RATING_LABELS } from '@/services/analytics/srs';
import { addDays, formatShort, weekdayName } from '@/utils/date';
import { ReviewSession, type ReviewRef } from './ReviewSession';
import { Link } from 'react-router-dom';

export function RevisionsTab() {
  const s = useSnapshot();
  const today = useToday();
  const [session, setSession] = useState<ReviewRef[] | null>(null);

  const items = useMemo(() => [
    ...s.chapters.map((c) => ({ type: 'chapter' as const, id: c.id, label: c.title, subjectId: c.subjectId, due: c.due, st: c })),
    ...s.flashcards.map((f) => ({ type: 'flashcard' as const, id: f.id, label: f.question, subjectId: f.subjectId, due: f.due, st: f })),
  ].filter((x) => x.due), [s.chapters, s.flashcards]);

  const overdue = items.filter((x) => dueStatus(x.st, today) === 'overdue').sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''));
  const dueToday = items.filter((x) => dueStatus(x.st, today) === 'today');
  const subjectName = (id?: string) => s.subjects.find((x) => x.id === id)?.name;
  const upcoming = Array.from({ length: 14 }, (_, i) => addDays(today, i + 1)).map((d) => ({ d, list: items.filter((x) => x.due === d) })).filter((x) => x.list.length);
  const history = [...s.revisions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 15);
  const queue: ReviewRef[] = [...overdue, ...dueToday].map(({ type, id }) => ({ type, id }));

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 mb-4">
        <Stat label="En retard" value={overdue.length} tone={overdue.length ? 'bad' : undefined} />
        <Stat label="Aujourd’hui" value={dueToday.length} />
        <Stat label="À venir (14 j)" value={upcoming.reduce((n, x) => n + x.list.length, 0)} />
      </div>
      <Button className="w-full" icon={<Play size={18} />} disabled={!queue.length} onClick={() => setSession(queue)}>{queue.length ? `Démarrer la session (${queue.length})` : 'Aucune révision à faire'}</Button>
      <p className="text-xs text-mute mt-2">Cycle : {INTERVALS.map((n) => `J+${n}`).join(' · ')}. Une révision réussie avance le cycle ; « {RATING_LABELS.forgot} » reprogramme dès demain.</p>

      {overdue.length > 0 && <><SectionTitle>En retard</SectionTitle><ul className="space-y-2">{overdue.map((x) => (
        <li key={x.type + x.id} className="card-pad flex items-center justify-between gap-2"><div className="min-w-0"><div className="truncate font-medium">{x.label}</div><div className="text-xs text-mute">{subjectName(x.subjectId) ?? '—'} · {x.type === 'chapter' ? 'Chapitre' : 'Fiche'}</div></div><Badge tone="bad">{overdueDays(x.st, today)} j</Badge></li>))}</ul></>}

      {dueToday.length > 0 && <><SectionTitle>Prévues aujourd’hui</SectionTitle><ul className="space-y-2">{dueToday.map((x) => (
        <li key={x.type + x.id} className="card-pad"><div className="truncate font-medium">{x.label}</div><div className="text-xs text-mute">{subjectName(x.subjectId) ?? '—'} · {x.type === 'chapter' ? 'Chapitre' : 'Fiche'}</div></li>))}</ul></>}

      <SectionTitle>Calendrier de révision</SectionTitle>
      {upcoming.length === 0 ? <Empty title="Rien de prévu dans les 14 prochains jours" hint="Créez des chapitres ou des fiches : ils entrent automatiquement dans le cycle." action={<Link to="/etudier/matieres" className="btn bg-brand text-white">Aller aux matières</Link>} /> : (
        <ul className="space-y-2">{upcoming.map(({ d, list }) => <li key={d}><Card><div className="flex justify-between mb-1"><b className="capitalize">{weekdayName(d)} {formatShort(d)}</b><Badge tone="brand">{list.length}</Badge></div><div className="text-sm text-mute truncate">{list.slice(0, 3).map((x) => x.label).join(' · ')}{list.length > 3 ? '…' : ''}</div></Card></li>)}</ul>
      )}

      <SectionTitle>Historique récent</SectionTitle>
      {history.length === 0 ? <p className="text-sm text-mute">Aucune révision enregistrée.</p> : (
        <ul className="space-y-1">{history.map((r) => <li key={r.id} className="card-pad !py-2 flex justify-between gap-2 text-sm"><span>{formatShort(r.date)}</span><span className="text-mute truncate grow">{r.targetType === 'chapter' ? s.chapters.find((c) => c.id === r.targetId)?.title : s.flashcards.find((c) => c.id === r.targetId)?.question}</span><b>{RATING_LABELS[r.rating]}</b></li>)}</ul>
      )}
      <ReviewSession open={!!session} items={session ?? []} onClose={() => setSession(null)} />
    </div>
  );
}
