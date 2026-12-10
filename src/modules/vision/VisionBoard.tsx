import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Link2 } from 'lucide-react';
import type { VisionCard } from '@/types';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Empty, ProgressBar } from '@/components/common/ui';
import { AttachmentImage } from '@/components/common/Attachment';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { diffDays, formatLong } from '@/utils/date';
import { goalProgress } from '@/services/analytics/goals';
import { useSnapshot } from '@/hooks/useSnapshot';

export function countdown(target: string | undefined, today: string): string | null {
  if (!target) return null;
  const d = diffDays(today, target);
  if (d === 0) return 'C’est aujourd’hui';
  if (d < 0) return `Date dépassée de ${-d} j`;
  if (d < 60) return `Dans ${d} jours`;
  if (d < 730) return `Dans ${Math.round(d / 30)} mois`;
  return `Dans ${(d / 365).toFixed(1)} ans`;
}

export function VisionBoard() {
  const s = useSnapshot();
  const cards = useTable('visionCards');
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<VisionCard | undefined>();

  const fields: FieldDef[] = [
    { name: 'title', label: 'Ambition', type: 'text', required: true },
    { name: 'imageId', label: 'Image', type: 'image' },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'why', label: 'Pourquoi c’est important', type: 'textarea' },
    { name: 'targetDate', label: 'Date cible', type: 'date', half: true },
    { name: 'progress', label: 'Avancement (%)', type: 'number', min: 0, max: 100, half: true, hint: 'Ignoré si un objectif est lié.' },
    { name: 'goalId', label: 'Objectif lié', type: 'select', options: s.goals.map((g) => ({ value: g.id, label: g.name })), hint: 'L’avancement suit alors celui de l’objectif.' },
  ];
  return (
    <div>
      <div className="flex justify-between items-center mb-3"><p className="text-sm text-mute">Vos ambitions à long terme, visibles d’un coup d’œil.</p><Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Carte</Button></div>
      {cards.length === 0 ? <Empty title="Votre Vision Board est vide" hint="Ajoutez une carte par grande ambition, avec une image, un pourquoi et une date cible." action={<Button icon={<Plus size={18} />} onClick={() => setOpen(true)}>Créer une carte</Button>} /> : (
        <ul className="grid sm:grid-cols-2 gap-3">
          {cards.map((c) => {
            const goal = s.goals.find((g) => g.id === c.goalId);
            const progress = goal ? goalProgress(goal, s.milestones, s.tasks, s.projects) : c.progress;
            const cd = countdown(c.targetDate, today);
            return (
              <li key={c.id} className="card overflow-hidden">
                {c.imageId ? <AttachmentImage id={c.imageId} className="w-full h-36 object-cover" alt={c.title} />
                  : <div className="h-20 bg-brand-soft relative overflow-hidden"><span className="absolute -right-4 -bottom-6 w-24 h-24 bg-brand/20 rotate-45" /><span className="absolute left-4 top-4 w-8 h-8 bg-brand/30" /></div>}
                <div className="p-4">
                  <div className="flex justify-between gap-2"><h3 className="font-bold text-lg">{c.title}</h3><button aria-label={`Modifier ${c.title}`} className="text-mute hover:text-ink" onClick={() => { setEditing(c); setOpen(true); }}><Pencil size={16} /></button></div>
                  {c.description && <p className="text-sm text-mute mt-1">{c.description}</p>}
                  {c.why && <p className="text-sm mt-2"><b>Pourquoi :</b> {c.why}</p>}
                  <div className="mt-3 flex items-center gap-2 text-xs flex-wrap">{c.targetDate && <Badge tone="brand">{formatLong(c.targetDate)}</Badge>}{cd && <Badge tone={diffDays(today, c.targetDate!) < 0 ? 'bad' : 'neutral'}>{cd}</Badge>}</div>
                  <div className="mt-3"><div className="flex justify-between text-xs mb-1"><span>Avancement</span><b>{progress} %</b></div><ProgressBar value={progress} label={`Avancement ${c.title}`} /></div>
                  {goal && <Link to={`/vision/objectifs/${goal.id}`} className="mt-2 text-xs text-brand font-semibold flex items-center gap-1"><Link2 size={12} />Objectif : {goal.name}</Link>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <FormModal open={open} title={editing ? 'Modifier la carte' : 'Nouvelle carte de vision'} fields={fields} initial={{ progress: 0, ...(editing ?? {}) }} onClose={() => setOpen(false)}
        extraActions={editing ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('visionCards', editing.id, editing.title)) setOpen(false); }}>Supprimer</button> : undefined}
        onSubmit={(v) => {
          const data = { ...v, progress: v.progress ?? 0 };
          if (editing) getDb().update('visionCards', editing.id, data as Partial<VisionCard>); else getDb().insert('visionCards', data as never);
          if (v.goalId) getDb().update('goals', v.goalId, { visionCardId: (editing ?? getDb().all('visionCards').find((x) => x.title === v.title))?.id });
          toast('Carte enregistrée'); setOpen(false);
        }} />
    </div>
  );
}
