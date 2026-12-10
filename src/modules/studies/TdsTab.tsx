import { useState } from 'react';
import { Pencil, Plus, Repeat } from 'lucide-react';
import type { Td, TdStatus } from '@/types';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Empty } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { tdHardToCards } from '@/services/actions';
import { formatShort, relativeDay } from '@/utils/date';

const STATUS: { value: TdStatus; label: string }[] = [{ value: 'todo', label: 'À faire' }, { value: 'done', label: 'Fait' }, { value: 'submitted', label: 'Rendu' }, { value: 'corrected', label: 'Corrigé' }];

export function TdsTab() {
  const tds = useTable('tds');
  const subjects = useTable('subjects');
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Td | undefined>();
  const [filter, setFilter] = useState<TdStatus | ''>('');
  const list = tds.filter((t) => !filter || t.status === filter).sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
  const fields: FieldDef[] = [
    { name: 'subjectId', label: 'Matière', type: 'select', required: true, options: subjects.map((s) => ({ value: s.id, label: s.name })) },
    { name: 'topic', label: 'Sujet', type: 'text', required: true },
    { name: 'date', label: 'Date du TD', type: 'date', half: true },
    { name: 'dueDate', label: 'Échéance', type: 'date', half: true },
    { name: 'status', label: 'Statut', type: 'select', required: true, options: STATUS },
    { name: 'score', label: 'Note obtenue', type: 'number', min: 0, half: true },
    { name: 'scoreMax', label: 'Sur', type: 'number', min: 1, half: true },
    { name: 'hardExercises', label: 'Exercices difficiles / ratés', type: 'lines', hint: 'Un par ligne : ils pourront devenir des fiches de révision.' },
  ];
  if (!subjects.length) return <Empty title="Créez d’abord une matière" hint="Chaque TD est rattaché à une matière (onglet Matières)." />;
  return (
    <div>
      <div className="flex gap-2 mb-3">
        <select aria-label="Filtrer par statut" className="input" value={filter} onChange={(e) => setFilter(e.target.value as TdStatus | '')}><option value="">Tous les statuts</option>{STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        <Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>TD</Button>
      </div>
      {list.length === 0 ? <Empty title="Aucun TD" hint="Suivez vos travaux dirigés de « à faire » à « corrigé »." /> : (
        <ul className="space-y-2">{list.map((t) => (
          <li key={t.id} className="card-pad">
            <div className="flex justify-between gap-2"><div className="min-w-0"><div className="font-semibold">{t.topic}</div><div className="text-xs text-mute">{subjects.find((s) => s.id === t.subjectId)?.name}{t.date ? ` · TD du ${formatShort(t.date)}` : ''}</div></div>
              <button aria-label={`Modifier ${t.topic}`} className="text-mute hover:text-ink" onClick={() => { setEditing(t); setOpen(true); }}><Pencil size={16} /></button></div>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <select aria-label="Statut du TD" className="input !min-h-[36px] !py-1 !w-auto" value={t.status} onChange={(e) => getDb().update('tds', t.id, { status: e.target.value as TdStatus })}>{STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
              {t.dueDate && t.status !== 'submitted' && t.status !== 'corrected' && <Badge tone={t.dueDate < today ? 'bad' : 'warn'}>Échéance {relativeDay(t.dueDate, today)}</Badge>}
              {t.score !== undefined && <Badge tone="brand">{t.score}/{t.scoreMax ?? 20}</Badge>}
            </div>
            {!!t.hardExercises?.length && (
              <div className="mt-3 border-t border-line pt-2">
                <div className="text-xs font-semibold text-mute mb-1">Exercices difficiles</div>
                <ul className="list-disc pl-5 text-sm">{t.hardExercises.map((x, i) => <li key={i}>{x}</li>)}</ul>
                <Button small variant="soft" className="mt-2" icon={<Repeat size={14} />} onClick={() => { const n = tdHardToCards(t, today); toast(n ? `${n} fiche(s) de révision créée(s)` : 'Ces exercices sont déjà dans vos fiches', n ? 'ok' : 'info'); }}>Transformer en fiches à réviser</Button>
              </div>)}
          </li>))}</ul>
      )}
      <FormModal open={open} title={editing ? 'Modifier le TD' : 'Nouveau TD'} fields={fields} initial={{ status: 'todo', ...(editing ?? {}) }} onClose={() => setOpen(false)}
        validate={(v) => (v.score !== undefined && v.scoreMax !== undefined && v.score > v.scoreMax ? 'La note ne peut pas dépasser le barème.' : null)}
        extraActions={editing ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('tds', editing.id, editing.topic)) setOpen(false); }}>Supprimer</button> : undefined}
        onSubmit={(v) => { if (editing) getDb().update('tds', editing.id, v as Partial<Td>); else getDb().insert('tds', v as never); toast('TD enregistré'); setOpen(false); }} />
    </div>
  );
}
