import { useState } from 'react';
import { Pencil, Plus, Scale } from 'lucide-react';
import type { Decision } from '@/types';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Card, Empty, PageHeader, Stat } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { formatShort } from '@/utils/date';

const OUTCOMES = [{ value: '', label: '— Pas encore évalué —' }, { value: 'better', label: 'Mieux que prévu' }, { value: 'as-expected', label: 'Conforme aux attentes' }, { value: 'worse', label: 'Moins bien que prévu' }];
const OUT_LABEL: Record<string, { t: string; tone: 'ok' | 'neutral' | 'bad' }> = { better: { t: 'Mieux que prévu', tone: 'ok' }, 'as-expected': { t: 'Conforme', tone: 'neutral' }, worse: { t: 'Moins bien', tone: 'bad' } };

export function DecisionsPage() {
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [editing, setEditing] = useState<Decision | undefined>();
  const [open, setOpen] = useState(false);

  const fields: FieldDef[] = [
    { name: 'title', label: 'Décision', type: 'text', required: true, placeholder: 'Ex. : Choisir Python avant Java' },
    { name: 'date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'reviewDate', label: 'Date de réévaluation', type: 'date', half: true },
    { name: 'context', label: 'Contexte', type: 'textarea' },
    { name: 'problem', label: 'Problème à résoudre', type: 'textarea' },
    { name: 'options', label: 'Options envisagées', type: 'lines', hint: 'Une option par ligne.' },
    { name: 'reasons', label: 'Raisons du choix', type: 'textarea' },
    { name: 'expectedResult', label: 'Résultat attendu', type: 'textarea' },
    { name: 'projectId', label: 'Projet lié', type: 'select', half: true, options: [{ value: '', label: '— Aucun —' }, ...s.projects.map((p) => ({ value: p.id, label: p.name }))] },
    { name: 'goalId', label: 'Objectif lié', type: 'select', half: true, options: [{ value: '', label: '— Aucun —' }, ...s.goals.map((g) => ({ value: g.id, label: g.name }))] },
    { name: 'actualResult', label: 'Résultat réel', type: 'textarea', hint: 'À remplir à la réévaluation.' },
    { name: 'outcome', label: 'Comparaison attentes / réalité', type: 'select', options: OUTCOMES },
    { name: 'lesson', label: 'Leçon retenue', type: 'textarea' },
  ];
  const list = [...s.decisions].sort((a, b) => b.date.localeCompare(a.date));
  const evaluated = s.decisions.filter((d) => d.outcome);
  const due = s.decisions.filter((d) => d.reviewDate && d.reviewDate <= today && !d.outcome);

  return (
    <div>
      <PageHeader title="Journal de décision" subtitle="Comparez ce que vous attendiez à ce qui s’est passé." action={<Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Décision</Button>} />
      {s.decisions.length > 0 && <div className="grid grid-cols-3 gap-2 mb-4">
        <Stat label="Décisions" value={s.decisions.length} /><Stat label="À réévaluer" value={due.length} tone={due.length ? 'warn' : undefined} />
        <Stat label="Conformes ou mieux" value={evaluated.length ? `${evaluated.filter((d) => d.outcome !== 'worse').length}/${evaluated.length}` : '—'} /></div>}
      {due.length > 0 && <Card accent className="mb-4"><div className="font-semibold">{due.length} décision(s) à réévaluer</div><p className="text-sm text-mute">{due.map((d) => d.title).join(' · ')}</p></Card>}
      {list.length === 0 ? <Empty icon={<Scale />} title="Aucune décision enregistrée" hint="Notez le contexte, les options et ce que vous attendez : vous pourrez comparer plus tard." /> : (
        <ul className="space-y-3">{list.map((d) => (
          <li key={d.id} className="card-pad">
            <div className="flex items-start gap-2"><div className="grow"><div className="font-semibold">{d.title}</div><div className="text-xs text-mute">{formatShort(d.date)}{d.reviewDate ? ` · réévaluation ${formatShort(d.reviewDate)}` : ''}</div></div>
              {d.outcome && <Badge tone={OUT_LABEL[d.outcome].tone}>{OUT_LABEL[d.outcome].t}</Badge>}
              <button aria-label={`Modifier ${d.title}`} className="p-2 text-mute hover:text-ink" onClick={() => { setEditing(d); setOpen(true); }}><Pencil size={16} /></button></div>
            {(d.expectedResult || d.actualResult) && <div className="grid sm:grid-cols-2 gap-2 mt-2 text-sm">
              <div className="border border-line rounded-geo p-2"><div className="text-xs font-bold text-mute">ATTENDU</div>{d.expectedResult || '—'}</div>
              <div className="border border-line rounded-geo p-2"><div className="text-xs font-bold text-mute">RÉEL</div>{d.actualResult || '—'}</div></div>}
            {d.reasons && <p className="text-sm mt-2"><b>Raisons :</b> {d.reasons}</p>}
            {d.lesson && <p className="text-sm mt-1 text-brand"><b>Leçon :</b> {d.lesson}</p>}
          </li>))}</ul>)}
      <FormModal open={open} title={editing ? 'Modifier la décision' : 'Nouvelle décision'} fields={fields} initial={{ date: today, options: [], ...(editing ?? {}) }} onClose={() => setOpen(false)}
        extraActions={editing ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('decisions', editing.id, editing.title)) setOpen(false); }}>Supprimer</button> : undefined}
        onSubmit={(v) => {
          const data = { ...v, projectId: v.projectId || undefined, goalId: v.goalId || undefined, outcome: v.outcome || undefined };
          if (editing) getDb().update('decisions', editing.id, data as Partial<Decision>); else getDb().insert('decisions', data as never);
          toast('Décision enregistrée'); setOpen(false);
        }} />
    </div>
  );
}
