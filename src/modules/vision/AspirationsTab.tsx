import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Pencil, Plus, Target } from 'lucide-react';
import type { Aspiration } from '@/types';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Empty } from '@/components/common/ui';
import { AttachmentImage } from '@/components/common/Attachment';
import { AudioRecorder } from '@/components/forms/AudioRecorder';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { useDeleter, useToast, useConfirm } from '@/app/providers/feedback';
import { aspirationToGoal } from '@/services/actions';
import { attachmentsRepo } from '@/database/repositories';
import { formatLong } from '@/utils/date';
import { useEffect } from 'react';

function AudioPlayer({ id }: { id: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => { let live = true; attachmentsRepo.url(id).then((u) => live && setUrl(u)); return () => { live = false; }; }, [id]);
  return url ? <audio controls src={url} className="w-full mt-2" /> : null;
}

/** Journal daté d'aspirations et d'inspirations : texte, images, audio, favoris, conversion en objectif. */
export function AspirationsTab() {
  const items = useTable('aspirations');
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Aspiration | undefined>();
  const [onlyFav, setOnlyFav] = useState(false);
  const list = items.filter((a) => !onlyFav || a.favorite).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const fields: FieldDef[] = [
    { name: 'title', label: 'Titre', type: 'text', required: true },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'text', label: 'Texte', type: 'textarea', required: true },
    { name: 'imageIds', label: 'Images / inspirations', type: 'files', hint: 'Images ou documents inspirants.' },
    { name: 'favorite', label: 'Favori', type: 'checkbox', placeholder: 'Marquer comme favori' },
  ];

  return (
    <div>
      <div className="flex justify-between items-center gap-2 mb-3">
        <button className={'chip !text-sm !py-1.5 ' + (onlyFav ? '!bg-brand !text-white' : '')} onClick={() => setOnlyFav(!onlyFav)} aria-pressed={onlyFav}><Heart size={14} />Favoris</button>
        <Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Entrée</Button>
      </div>
      {list.length === 0 ? <Empty title="Journal vide" hint="Notez ce qui vous inspire et ce que vous aspirez à devenir ; transformez-le ensuite en objectif." /> : (
        <ul className="space-y-3">{list.map((a) => {
          const goal = a.goalId ? getDb().get('goals', a.goalId) : undefined;
          return (
            <li key={a.id} className="card-pad">
              <div className="flex justify-between gap-2"><div><div className="text-xs text-mute">{formatLong(a.date)}</div><h3 className="font-bold">{a.title}</h3></div>
                <div className="flex shrink-0"><button aria-label={a.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={!!a.favorite} className={'p-2 ' + (a.favorite ? 'text-bad' : 'text-mute')} onClick={() => getDb().update('aspirations', a.id, { favorite: !a.favorite })}><Heart size={18} fill={a.favorite ? 'currentColor' : 'none'} /></button>
                  <button aria-label={`Modifier ${a.title}`} className="p-2 text-mute hover:text-ink" onClick={() => { setEditing(a); setOpen(true); }}><Pencil size={16} /></button></div></div>
              <p className="whitespace-pre-wrap text-sm mt-1">{a.text}</p>
              {!!a.imageIds?.length && <div className="flex gap-2 mt-2 overflow-x-auto">{a.imageIds.map((id) => <AttachmentImage key={id} id={id} className="h-24 w-24 object-cover rounded-geo shrink-0" />)}</div>}
              {a.audioId && <AudioPlayer id={a.audioId} />}
              <div className="mt-3">{goal ? <Link to={`/vision/objectifs/${goal.id}`} className="text-sm"><Badge tone="ok">Objectif créé : {goal.name}</Badge></Link>
                : <Button small variant="soft" icon={<Target size={14} />} onClick={async () => { if (await confirm({ title: 'Convertir en objectif ?', message: `Un objectif « ${a.title} » sera créé. L’aspiration est conservée.`, confirmLabel: 'Créer l’objectif' })) { aspirationToGoal(a); toast('Objectif créé'); } }}>Convertir en objectif</Button>}</div>
            </li>);
        })}</ul>
      )}
      <AspirationForm open={open} editing={editing} fields={fields} today={today} onClose={() => setOpen(false)} onDelete={async (a) => { if (await del('aspirations', a.id, a.title)) setOpen(false); }} />
    </div>
  );
}

/** Formulaire avec enregistreur audio intégré (champ audio géré hors du générateur de formulaire). */
function AspirationForm({ open, editing, fields, today, onClose, onDelete }: { open: boolean; editing?: Aspiration; fields: FieldDef[]; today: string; onClose: () => void; onDelete: (a: Aspiration) => void }) {
  const toast = useToast();
  const [audioId, setAudioId] = useState<string | undefined>(editing?.audioId);
  useEffect(() => { if (open) setAudioId(editing?.audioId); }, [open, editing]);
  return (
    <FormModal open={open} title={editing ? 'Modifier l’entrée' : 'Nouvelle entrée'} fields={fields}
      initial={{ date: today, ...(editing ?? {}) }} onClose={onClose}
      extraActions={<>{editing && <button type="button" className="btn text-bad" onClick={() => onDelete(editing)}>Supprimer</button>}<div className="mr-auto"><AudioRecorder value={audioId} onChange={setAudioId} /></div></>}
      onSubmit={(v) => { const data = { ...v, audioId }; if (editing) getDb().update('aspirations', editing.id, data as Partial<Aspiration>); else getDb().insert('aspirations', data as never); toast('Entrée enregistrée'); onClose(); }} />
  );
}
