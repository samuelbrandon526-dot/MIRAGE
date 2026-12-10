import { useState } from 'react';
import { BookOpen, Pencil, Plus } from 'lucide-react';
import type { Book } from '@/types';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Card, Empty, Modal, PageHeader, ProgressBar, SectionTitle } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { AttachmentImage } from '@/components/common/Attachment';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { markRereadDone, updateBookProgress } from '@/services/actions';
import { formatShort } from '@/utils/date';

const fields: FieldDef[] = [
  { name: 'title', label: 'Titre', type: 'text', required: true },
  { name: 'author', label: 'Auteur', type: 'text' },
  { name: 'totalPages', label: 'Pages (total)', type: 'number', required: true, min: 1, half: true },
  { name: 'currentPage', label: 'Page actuelle', type: 'number', min: 0, half: true },
  { name: 'status', label: 'Statut', type: 'select', required: true, options: [{ value: 'reading', label: 'En cours' }, { value: 'wishlist', label: 'À lire' }, { value: 'finished', label: 'Terminé' }] },
  { name: 'coverId', label: 'Couverture', type: 'image' },
  { name: 'summary', label: 'Résumé', type: 'textarea' },
  { name: 'notes', label: 'Notes personnelles', type: 'textarea' },
];

export function BooksPage() {
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [editing, setEditing] = useState<Book | undefined>();
  const [open, setOpen] = useState(false);
  const [prog, setProg] = useState<Book | null>(null);
  const [page, setPage] = useState('');
  const [note, setNote] = useState('');
  const [detail, setDetail] = useState<Book | null>(null);

  const reading = s.books.filter((b) => b.status === 'reading');
  const wish = s.books.filter((b) => b.status === 'wishlist');
  const done = s.books.filter((b) => b.status === 'finished');
  const due = done.filter((b) => b.rereadDue?.[0] && b.rereadDue[0] <= today);

  const row = (b: Book) => (
    <li key={b.id} className="card-pad flex gap-3">
      <button aria-label={`Détails de ${b.title}`} onClick={() => setDetail(b)} className="shrink-0">{b.coverId ? <AttachmentImage id={b.coverId} className="w-14 h-20 object-cover rounded-[3px]" alt="" /> : <div className="w-14 h-20 bg-brand/10 text-brand flex items-center justify-center rounded-[3px]"><BookOpen /></div>}</button>
      <div className="grow min-w-0">
        <button className="font-semibold text-left" onClick={() => setDetail(b)}>{b.title}</button>
        <div className="text-xs text-mute">{b.author ?? 'Auteur inconnu'} · {b.currentPage}/{b.totalPages} p.</div>
        <div className="mt-2"><ProgressBar value={b.totalPages ? Math.round((b.currentPage / b.totalPages) * 100) : 0} label={`Progression de ${b.title}`} /></div>
        <div className="flex gap-2 mt-2">{b.status !== 'finished' && <Button small variant="soft" onClick={() => { setProg(b); setPage(String(b.currentPage)); setNote(''); }}>Mettre à jour</Button>}
          <button aria-label={`Modifier ${b.title}`} className="p-2 text-mute hover:text-ink" onClick={() => { setEditing(b); setOpen(true); }}><Pencil size={16} /></button></div>
      </div>
    </li>
  );
  const logs = detail ? s.readingLogs.filter((l) => l.bookId === detail.id).sort((a, b) => b.date.localeCompare(a.date)) : [];
  const liveDetail = detail ? s.books.find((b) => b.id === detail.id) : undefined;

  return (
    <div>
      <PageHeader title="Livres" action={<Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Livre</Button>} />
      {due.length > 0 && <Card accent className="mb-4"><div className="font-semibold">Relecture de résumé à faire</div>
        {due.map((b) => <div key={b.id} className="flex items-center justify-between gap-2 mt-2 text-sm"><span>{b.title}</span><Button small onClick={() => { markRereadDone(b); toast('Relecture enregistrée'); }}>C’est relu</Button></div>)}</Card>}
      {s.books.length === 0 && <Empty icon={<BookOpen />} title="Aucun livre" hint="Ajoutez un livre pour suivre votre lecture et programmer la relecture de son résumé." />}
      {reading.length > 0 && <><SectionTitle>En cours</SectionTitle><ul className="space-y-3">{reading.map(row)}</ul></>}
      {wish.length > 0 && <><SectionTitle>À lire</SectionTitle><ul className="space-y-3">{wish.map(row)}</ul></>}
      {done.length > 0 && <><SectionTitle>Terminés</SectionTitle><ul className="space-y-3">{done.map(row)}</ul></>}

      <FormModal open={open} title={editing ? 'Modifier le livre' : 'Nouveau livre'} fields={fields} initial={{ status: 'reading', currentPage: 0, ...(editing ?? {}) }} onClose={() => setOpen(false)}
        validate={(v) => (Number(v.currentPage ?? 0) > Number(v.totalPages) ? 'La page actuelle dépasse le nombre total de pages.' : null)}
        extraActions={editing ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('books', editing.id, editing.title, 'Son historique de lecture est supprimé aussi.')) setOpen(false); }}>Supprimer</button> : undefined}
        onSubmit={(v) => {
          if (editing) {
            const b = getDb().update('books', editing.id, { title: v.title, author: v.author, totalPages: v.totalPages, coverId: v.coverId, summary: v.summary, notes: v.notes, status: v.status } as Partial<Book>);
            if (Number(v.currentPage) !== b.currentPage) updateBookProgress(b, Number(v.currentPage), undefined, today);
          } else {
            const b = getDb().insert('books', { ...v, currentPage: 0, startedAt: v.status === 'reading' ? today : undefined } as never) as Book;
            if (Number(v.currentPage) > 0) updateBookProgress(b, Number(v.currentPage), undefined, today);
          }
          toast('Livre enregistré'); setOpen(false);
        }} />

      <Modal open={!!prog} onClose={() => setProg(null)} title={prog ? `Lecture : ${prog.title}` : ''}
        footer={<><Button variant="outline" onClick={() => setProg(null)}>Annuler</Button><Button onClick={() => { if (!prog) return; const n = Number(page); if (!Number.isFinite(n) || n < 0 || n > prog.totalPages) return toast(`Entrez une page entre 0 et ${prog.totalPages}`, 'error'); const b = updateBookProgress(prog, n, note || undefined, today); toast(b.status === 'finished' ? 'Livre terminé ! Des rappels de relecture du résumé sont programmés.' : 'Progression enregistrée'); setProg(null); }}>Enregistrer</Button></>}>
        <label className="label" htmlFor="bp">Page atteinte (sur {prog?.totalPages})</label><input id="bp" className="input" type="number" inputMode="numeric" value={page} onChange={(e) => setPage(e.target.value)} />
        <label className="label mt-3" htmlFor="bn">Note (facultatif)</label><input id="bn" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>

      <Modal open={!!liveDetail} onClose={() => setDetail(null)} title={liveDetail?.title ?? ''} wide>
        {liveDetail && <div className="space-y-3 text-sm">
          <div className="flex gap-2 flex-wrap"><Badge tone="brand">{liveDetail.currentPage}/{liveDetail.totalPages} pages</Badge>{liveDetail.finishedAt && <Badge tone="ok">Terminé le {formatShort(liveDetail.finishedAt)}</Badge>}
            {liveDetail.rereadDue?.[0] && <Badge tone="warn">Prochaine relecture : {formatShort(liveDetail.rereadDue[0])}</Badge>}</div>
          <div><div className="font-bold">Résumé</div><p className="whitespace-pre-wrap">{liveDetail.summary || 'Aucun résumé. Modifiez le livre pour en écrire un : il sera à relire à intervalles espacés après la fin de lecture.'}</p></div>
          <div><div className="font-bold">Notes personnelles</div><p className="whitespace-pre-wrap">{liveDetail.notes || '—'}</p></div>
          <div><div className="font-bold">Historique de lecture</div>{logs.length === 0 ? <p className="text-mute">Aucune séance enregistrée.</p> : <ul>{logs.map((l) => <li key={l.id}>{formatShort(l.date)} : p. {l.fromPage} → {l.toPage} ({l.toPage - l.fromPage >= 0 ? '+' : ''}{l.toPage - l.fromPage}){l.note ? ` — ${l.note}` : ''}</li>)}</ul>}</div>
        </div>}
      </Modal>
    </div>
  );
}
