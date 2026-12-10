import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Folder, Network, Plus, Search, Star } from 'lucide-react';
import type { Note } from '@/types';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { Button, Card, Empty, PageHeader, SubNav } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { NetworkGraph } from '@/components/charts/charts';
import { useToast } from '@/app/providers/feedback';
import { noteGraph } from '@/services/search';
import { normalize } from '@/utils/text';
import { formatShort, dayOfIso } from '@/utils/date';

export const noteFields: FieldDef[] = [
  { name: 'title', label: 'Titre', type: 'text', required: true },
  { name: 'body', label: 'Contenu', type: 'textarea', hint: 'Reliez d’autres notes avec [[Titre de la note]].' },
  { name: 'tags', label: 'Tags', type: 'tags', half: true },
  { name: 'folder', label: 'Dossier', type: 'text', half: true, placeholder: 'Ex. : Cybersécurité' },
  { name: 'favorite', label: 'Favori', type: 'checkbox', placeholder: 'Marquer comme favori' },
  { name: 'attachmentIds', label: 'Pièces jointes (PDF, images…)', type: 'files' },
];

type Tab = 'notes' | 'graphe';

export function NotesPage() {
  const s = useSnapshot();
  const nav = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('notes');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [folder, setFolder] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [open, setOpen] = useState(false);

  const tags = useMemo(() => [...new Set(s.notes.flatMap((n) => n.tags))].sort(), [s.notes]);
  const folders = useMemo(() => [...new Set(s.notes.map((n) => n.folder).filter(Boolean) as string[])].sort(), [s.notes]);
  const list = useMemo(() => {
    const nq = normalize(q);
    return s.notes
      .filter((n) => (!favOnly || n.favorite) && (!tag || n.tags.includes(tag)) && (!folder || n.folder === folder)
        && (!nq || normalize(`${n.title} ${n.body} ${n.tags.join(' ')}`).includes(nq)))
      .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.updatedAt.localeCompare(a.updatedAt));
  }, [s.notes, q, tag, folder, favOnly]);
  const graph = useMemo(() => noteGraph(s), [s]);

  return (
    <div>
      <PageHeader title="Knowledge Hub" subtitle="Votre deuxième cerveau" action={<Button icon={<Plus size={18} />} onClick={() => setOpen(true)}>Note</Button>} />
      <SubNav items={[{ id: 'notes' as Tab, label: `Notes (${s.notes.length})` }, { id: 'graphe' as Tab, label: 'Relations' }]} value={tab} onChange={setTab} />
      {tab === 'notes' && <>
        <div className="relative mb-3"><Search size={16} className="absolute left-3 top-3.5 text-mute" />
          <input className="input pl-9" type="search" aria-label="Rechercher dans les notes" placeholder="Rechercher une note…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="flex gap-2 flex-wrap mb-3">
          <button className={'chip ' + (favOnly ? 'bg-brand text-white' : '')} aria-pressed={favOnly} onClick={() => setFavOnly(!favOnly)}><Star size={12} /> Favoris</button>
          {folders.map((f) => <button key={f} className={'chip ' + (folder === f ? 'bg-brand text-white' : '')} aria-pressed={folder === f} onClick={() => setFolder(folder === f ? '' : f)}><Folder size={12} /> {f}</button>)}
          {tags.map((t) => <button key={t} className={'chip ' + (tag === t ? 'bg-brand text-white' : '')} aria-pressed={tag === t} onClick={() => setTag(tag === t ? '' : t)}>#{t}</button>)}
        </div>
        {list.length === 0 ? <Empty title={s.notes.length ? 'Aucune note ne correspond' : 'Aucune note'} hint="Créez des notes, taguez-les, reliez-les entre elles avec [[Titre]]." /> : (
          <ul className="space-y-2">{list.map((n) => (
            <li key={n.id}><Link to={`/plus/notes/${n.id}`} className="card-pad block hover:border-brand transition">
              <div className="flex items-center gap-2 font-semibold">{n.favorite && <Star size={14} className="text-warn fill-current" />}<span className="truncate">{n.title}</span></div>
              <p className="text-sm text-mute line-clamp-2">{n.body || 'Note vide'}</p>
              <div className="flex gap-2 flex-wrap mt-1 text-xs text-mute">{n.folder && <span><Folder size={11} className="inline" /> {n.folder}</span>}{n.tags.map((t) => <span key={t}>#{t}</span>)}<span className="ml-auto">{formatShort(dayOfIso(n.updatedAt))}</span></div>
            </Link></li>))}</ul>)}
      </>}
      {tab === 'graphe' && (s.notes.length === 0 ? <Empty icon={<Network />} title="Pas encore de relations" hint="Écrivez [[Titre d’une autre note]] dans une note pour créer un lien." /> : <Card>
        <NetworkGraph nodes={graph.nodes} edges={graph.edges} onSelect={(id) => nav(`/plus/notes/${id}`)} />
        <p className="text-xs text-mute mt-2">{graph.edges.length} lien(s) entre {graph.nodes.length} note(s). Touchez une note pour l’ouvrir.</p></Card>)}

      <FormModal open={open} title="Nouvelle note" fields={noteFields} initial={{ tags: [], attachmentIds: [] }} onClose={() => setOpen(false)}
        onSubmit={(v) => { const n = getDb().insert('notes', { ...v, tags: v.tags ?? [] } as never) as Note; toast('Note créée'); setOpen(false); nav(`/plus/notes/${n.id}`); }} />
    </div>
  );
}
