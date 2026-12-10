import { useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import type { RoadmapStatus, RoadmapStep } from '@/types';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, cx, Empty } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { uid } from '@/utils/id';
import { formatShort } from '@/utils/date';

export const DOMAINS = ['Études', 'Carrière', 'Entrepreneuriat', 'Compétences', 'Anglais', 'Finances'];
const STATUS: { value: RoadmapStatus; label: string; tone: 'neutral' | 'brand' | 'ok' | 'bad' }[] = [
  { value: 'planned', label: 'Prévue', tone: 'neutral' }, { value: 'active', label: 'En cours', tone: 'brand' }, { value: 'done', label: 'Réalisée', tone: 'ok' }, { value: 'dropped', label: 'Abandonnée', tone: 'bad' },
];

/** Roadmap : frise chronologique des grandes étapes de vie, par domaine (personnalisable). */
export function RoadmapTab() {
  const steps = useTable('roadmap');
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RoadmapStep | undefined>();
  const [domain, setDomain] = useState('');
  const domains = useMemo(() => Array.from(new Set([...DOMAINS, ...steps.map((s) => s.domain)])), [steps]);
  const list = steps.filter((s) => !domain || s.domain === domain).sort((a, b) => (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999'));

  const fields: FieldDef[] = [
    { name: 'title', label: 'Étape', type: 'text', required: true },
    { name: 'domain', label: 'Domaine', type: 'text', required: true, half: true, hint: `Ex. : ${DOMAINS.slice(0, 3).join(', ')} ou personnalisé` },
    { name: 'status', label: 'Statut', type: 'select', required: true, half: true, options: STATUS.map((s) => ({ value: s.value, label: s.label })) },
    { name: 'targetDate', label: 'Date cible', type: 'date', half: true },
    { name: 'nextAction', label: 'Prochaine action', type: 'text' },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'why', label: 'Pourquoi', type: 'textarea' },
    { name: 'substepsText', label: 'Sous-étapes (une par ligne)', type: 'lines' },
  ];
  const initial = editing ? { ...editing, substepsText: (editing.substeps ?? []).map((s) => s.text) } : { status: 'planned', domain: domain || DOMAINS[0] };

  function toggleSub(step: RoadmapStep, id: string) {
    getDb().update('roadmap', step.id, { substeps: step.substeps?.map((s) => (s.id === id ? { ...s, done: !s.done } : s)) });
  }

  return (
    <div>
      <div className="flex gap-2 mb-3">
        <select aria-label="Filtrer par domaine" className="input" value={domain} onChange={(e) => setDomain(e.target.value)}><option value="">Tous les domaines</option>{domains.map((d) => <option key={d}>{d}</option>)}</select>
        <Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Étape</Button>
      </div>
      {list.length === 0 ? <Empty title="Roadmap vide" hint="Placez les grandes étapes de votre vie dans le temps, par domaine." /> : (
        <ol className="relative border-l-2 border-line ml-3 space-y-5">
          {list.map((s) => {
            const st = STATUS.find((x) => x.value === s.status)!;
            const late = s.targetDate && s.targetDate < today && s.status !== 'done' && s.status !== 'dropped';
            return (
              <li key={s.id} className="pl-5 relative">
                <span className={cx('absolute -left-[9px] top-1 w-4 h-4 rotate-45 border-2 border-bg', s.status === 'done' ? 'bg-ok' : s.status === 'active' ? 'bg-brand' : s.status === 'dropped' ? 'bg-bad' : 'bg-mute')} />
                <div className="card-pad">
                  <div className="flex justify-between gap-2"><div><div className="text-xs text-mute font-semibold">{s.targetDate ? formatShort(s.targetDate) + ' ' + s.targetDate.slice(0, 4) : 'Sans date'} · {s.domain}</div><h3 className="font-bold">{s.title}</h3></div>
                    <button aria-label={`Modifier ${s.title}`} className="text-mute hover:text-ink h-8" onClick={() => { setEditing(s); setOpen(true); }}><Pencil size={16} /></button></div>
                  <div className="flex gap-2 mt-1 flex-wrap"><Badge tone={st.tone}>{st.label}</Badge>{late && <Badge tone="bad">Date dépassée</Badge>}</div>
                  {s.description && <p className="text-sm text-mute mt-2">{s.description}</p>}
                  {s.why && <p className="text-sm mt-1"><b>Pourquoi :</b> {s.why}</p>}
                  {!!s.substeps?.length && <ul className="mt-2 space-y-1">{s.substeps.map((sub) => (
                    <li key={sub.id}><label className="flex items-center gap-2 text-sm min-h-[32px]"><input type="checkbox" className="w-4 h-4 accent-[rgb(var(--brand))]" checked={sub.done} onChange={() => toggleSub(s, sub.id)} /><span className={sub.done ? 'line-through text-mute' : ''}>{sub.text}</span></label></li>))}</ul>}
                  {s.nextAction && s.status !== 'done' && <p className="text-sm mt-2 text-brand font-semibold">→ Prochaine action : {s.nextAction}</p>}
                </div>
              </li>);
          })}
        </ol>
      )}
      <FormModal open={open} title={editing ? 'Modifier l’étape' : 'Nouvelle étape'} fields={fields} initial={initial} onClose={() => setOpen(false)}
        extraActions={editing ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('roadmap', editing.id, editing.title)) setOpen(false); }}>Supprimer</button> : undefined}
        onSubmit={(v) => {
          const lines: string[] = v.substepsText ?? [];
          const prev = editing?.substeps ?? [];
          const substeps = lines.map((t) => prev.find((p) => p.text === t) ?? { id: uid(), text: t, done: false });
          const data = { ...v, substeps }; delete (data as Record<string, unknown>).substepsText;
          if (editing) getDb().update('roadmap', editing.id, data as Partial<RoadmapStep>); else getDb().insert('roadmap', data as never);
          toast('Étape enregistrée'); setOpen(false);
        }} />
    </div>
  );
}
