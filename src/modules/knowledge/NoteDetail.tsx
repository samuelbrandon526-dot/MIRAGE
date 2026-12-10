import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, History, Link2, Pencil, Star, Trash2, X } from 'lucide-react';
import type { EntityLink, Note } from '@/types';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { Button, Card, Empty, IconButton, SectionTitle } from '@/components/common/ui';
import { FormModal } from '@/components/forms/FormModal';
import { AttachmentList } from '@/components/common/Attachment';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { LINK_TYPES, linkLabel, linkOptions, linkRoute } from './links';
import { noteFields } from './NotesPage';
import { normalize } from '@/utils/text';
import { formatShort, dayOfIso } from '@/utils/date';

/** Enregistre une note et conserve l'ancienne version dans l'historique si le texte a changé. */
export function saveNote(note: Note, patch: Partial<Note>) {
  const db = getDb();
  db.batch(() => {
    if ((patch.title !== undefined && patch.title !== note.title) || (patch.body !== undefined && patch.body !== note.body)) {
      db.insert('noteVersions', { noteId: note.id, title: note.title, body: note.body });
    }
    db.update('notes', note.id, patch);
  });
}

function Body({ note, titles }: { note: Note; titles: Map<string, string> }) {
  const parts = note.body.split(/(\[\[[^\]]+\]\])/g);
  return (
    <p className="whitespace-pre-wrap break-words leading-relaxed">
      {parts.map((p, i) => {
        const m = /^\[\[([^\]]+)\]\]$/.exec(p);
        if (!m) return <Fragment key={i}>{p}</Fragment>;
        const id = titles.get(normalize(m[1]));
        return id ? <Link key={i} to={`/plus/notes/${id}`} className="text-brand font-semibold underline">{m[1]}</Link> : <span key={i} className="text-mute" title="Aucune note de ce titre">{p}</span>;
      })}
    </p>
  );
}

export function NoteDetail() {
  const { noteId } = useParams();
  const nav = useNavigate();
  const s = useSnapshot();
  const toast = useToast();
  const del = useDeleter();
  const [edit, setEdit] = useState(false);
  const [lt, setLt] = useState<EntityLink['type']>('subject');
  const [lid, setLid] = useState('');
  const note = s.notes.find((n) => n.id === noteId);
  if (!note) return <div><Link to="/plus/notes" className="text-brand">← Retour aux notes</Link><Empty title="Note introuvable" /></div>;

  const titles = new Map(s.notes.map((n) => [normalize(n.title), n.id]));
  const backlinks = s.notes.filter((n) => n.id !== note.id && n.body.toLowerCase().includes(`[[${note.title.toLowerCase()}]]`));
  const versions = s.noteVersions.filter((v) => v.noteId === note.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const opts = linkOptions(s, lt);
  const links = note.links ?? [];

  return (
    <div>
      <Link to="/plus/notes" className="inline-flex items-center gap-1 text-sm text-mute mb-3"><ArrowLeft size={16} />Notes</Link>
      <div className="flex items-start gap-2">
        <h1 className="text-xl font-bold grow break-words">{note.title}</h1>
        <IconButton label={note.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => getDb().update('notes', note.id, { favorite: !note.favorite })}><Star size={20} className={note.favorite ? 'text-warn fill-current' : ''} /></IconButton>
        <IconButton label="Modifier la note" onClick={() => setEdit(true)}><Pencil size={20} /></IconButton>
        <IconButton label="Supprimer la note" onClick={async () => { if (await del('notes', note.id, note.title)) nav('/plus/notes'); }}><Trash2 size={20} /></IconButton>
      </div>
      <div className="text-xs text-mute mb-3">{note.folder && <>Dossier : {note.folder} · </>}{note.tags.map((t) => `#${t}`).join(' ')} · modifiée le {formatShort(dayOfIso(note.updatedAt))}</div>
      <Card>{note.body ? <Body note={note} titles={titles} /> : <p className="text-mute">Note vide. Touchez le crayon pour écrire.</p>}</Card>

      {(note.attachmentIds?.length ?? 0) > 0 && <><SectionTitle>Pièces jointes</SectionTitle><AttachmentList ids={note.attachmentIds ?? []} /></>}

      <SectionTitle>Liée à</SectionTitle>
      {links.length === 0 ? <p className="text-sm text-mute mb-2">Aucun lien. Reliez cette note à une matière, un chapitre, un livre, un projet, un objectif, une compétence ou une décision.</p> : (
        <ul className="space-y-1 mb-2">{links.map((l) => { const lab = linkLabel(s, l); return (
          <li key={`${l.type}${l.id}`} className="flex items-center gap-2 border border-line rounded-geo px-3 h-11">
            <Link2 size={14} className="text-brand" />
            {lab ? <Link className="grow truncate hover:text-brand" to={linkRoute(l)}>{LINK_TYPES.find((t) => t.value === l.type)?.label} : {lab}</Link> : <span className="grow text-mute">Élément supprimé</span>}
            <button aria-label="Retirer le lien" className="text-mute hover:text-bad" onClick={() => getDb().update('notes', note.id, { links: links.filter((x) => !(x.type === l.type && x.id === l.id)) })}><X size={16} /></button></li>); })}</ul>)}
      <div className="flex gap-2 flex-wrap">
        <select aria-label="Type d’élément" className="input w-auto" value={lt} onChange={(e) => { setLt(e.target.value as EntityLink['type']); setLid(''); }}>{LINK_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
        <select aria-label="Élément à relier" className="input w-auto grow min-w-0" value={lid} onChange={(e) => setLid(e.target.value)}><option value="">{opts.length ? 'Choisir…' : 'Aucun élément disponible'}</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <Button variant="soft" disabled={!lid} onClick={() => { if (links.some((l) => l.type === lt && l.id === lid)) return toast('Déjà relié', 'error'); getDb().update('notes', note.id, { links: [...links, { type: lt, id: lid }] }); setLid(''); }}>Relier</Button>
      </div>

      {backlinks.length > 0 && <><SectionTitle>Mentionnée par</SectionTitle><ul className="space-y-1">{backlinks.map((b) => <li key={b.id}><Link className="text-brand" to={`/plus/notes/${b.id}`}>{b.title}</Link></li>)}</ul></>}

      <SectionTitle>Historique des versions</SectionTitle>
      {versions.length === 0 ? <p className="text-sm text-mute">Aucune version antérieure : elles sont enregistrées à chaque modification du texte.</p> : (
        <ul className="space-y-2">{versions.map((v) => (
          <li key={v.id}><details className="border border-line rounded-geo p-3"><summary className="cursor-pointer text-sm flex items-center gap-2"><History size={14} />{formatShort(dayOfIso(v.createdAt))} — {v.title}</summary>
            <p className="whitespace-pre-wrap text-sm mt-2 text-mute">{v.body || '(vide)'}</p>
            <Button small variant="outline" className="mt-2" onClick={() => { saveNote(note, { title: v.title, body: v.body }); toast('Version restaurée (l’actuelle est conservée dans l’historique)'); }}>Restaurer cette version</Button></details></li>))}</ul>)}

      <FormModal open={edit} title="Modifier la note" fields={noteFields} initial={{ ...note }} onClose={() => setEdit(false)}
        onSubmit={(v) => { saveNote(note, { ...v, tags: v.tags ?? [] } as Partial<Note>); toast('Note enregistrée'); setEdit(false); }} />
    </div>
  );
}
