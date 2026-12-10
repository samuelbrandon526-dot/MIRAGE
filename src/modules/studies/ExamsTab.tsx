import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import type { Exam } from '@/types';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Empty, SectionTitle } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { diffDays, formatLong } from '@/utils/date';

const TYPES = [{ value: 'partiel', label: 'Partiel' }, { value: 'controle', label: 'Contrôle' }, { value: 'oral', label: 'Oral' }, { value: 'tp', label: 'TP noté' }, { value: 'concours', label: 'Concours' }, { value: 'autre', label: 'Autre' }];

export function ExamsTab() {
  const exams = useTable('exams');
  const subjects = useTable('subjects');
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Exam | undefined>();
  const sorted = [...exams].sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = sorted.filter((e) => e.date >= today);
  const past = sorted.filter((e) => e.date < today).reverse();
  const fields: FieldDef[] = [
    { name: 'title', label: 'Intitulé', type: 'text', required: true },
    { name: 'subjectId', label: 'Matière', type: 'select', half: true, options: subjects.map((s) => ({ value: s.id, label: s.name })) },
    { name: 'type', label: 'Type', type: 'select', required: true, half: true, options: TYPES },
    { name: 'date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'time', label: 'Heure', type: 'time', half: true },
    { name: 'room', label: 'Salle', type: 'text', half: true },
    { name: 'description', label: 'Description', type: 'textarea' },
  ];
  const Item = ({ e, past: isPast }: { e: Exam; past?: boolean }) => {
    const d = diffDays(today, e.date);
    return (
      <li className="card-pad flex items-center gap-3">
        <div className={'w-14 h-14 shrink-0 flex flex-col items-center justify-center rounded-[3px] ' + (isPast ? 'bg-surface2 text-mute' : d <= 3 ? 'bg-bad/15 text-bad' : d <= 7 ? 'bg-warn/15 text-warn' : 'bg-brand-soft text-brand')}>
          <span className="text-xl font-extrabold leading-none">{isPast ? '✓' : d === 0 ? '0' : d}</span><span className="text-[10px] font-semibold">{isPast ? 'passé' : d === 0 ? 'auj.' : 'jours'}</span></div>
        <div className="grow min-w-0"><div className="font-semibold truncate">{e.title}</div>
          <div className="text-xs text-mute">{formatLong(e.date)}{e.time ? ` · ${e.time}` : ''}{e.room ? ` · salle ${e.room}` : ''}</div>
          <div className="mt-1 flex gap-1"><Badge>{TYPES.find((t) => t.value === e.type)?.label}</Badge>{subjects.find((s) => s.id === e.subjectId) && <Badge tone="brand">{subjects.find((s) => s.id === e.subjectId)!.name}</Badge>}</div></div>
        <button aria-label={`Modifier ${e.title}`} className="text-mute hover:text-ink p-2" onClick={() => { setEditing(e); setOpen(true); }}><Pencil size={16} /></button>
      </li>
    );
  };
  return (
    <div>
      <div className="flex justify-between items-center mb-3"><p className="text-sm text-mute">Compte à rebours jusqu’à chaque examen.</p><Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Examen</Button></div>
      {exams.length === 0 && <Empty title="Aucun examen enregistré" hint="Les alertes J-7, J-3 et J-1 se déclenchent automatiquement (application Android)." />}
      <ul className="space-y-2">{upcoming.map((e) => <Item key={e.id} e={e} />)}</ul>
      {past.length > 0 && <><SectionTitle>Passés</SectionTitle><ul className="space-y-2">{past.slice(0, 10).map((e) => <Item key={e.id} e={e} past />)}</ul></>}
      <FormModal open={open} title={editing ? 'Modifier l’examen' : 'Nouvel examen'} fields={fields} initial={{ type: 'partiel', ...(editing ?? {}) }} onClose={() => setOpen(false)}
        extraActions={editing ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('exams', editing.id, editing.title)) setOpen(false); }}>Supprimer</button> : undefined}
        onSubmit={(v) => { if (editing) getDb().update('exams', editing.id, v as Partial<Exam>); else getDb().insert('exams', v as never); toast('Examen enregistré'); setOpen(false); }} />
    </div>
  );
}
