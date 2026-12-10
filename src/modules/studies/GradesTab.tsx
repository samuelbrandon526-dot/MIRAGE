import { useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import type { Grade } from '@/types';
import { getDb } from '@/database/database';
import { settingsRepo } from '@/database/repositories';
import { useSnapshot } from '@/hooks/useSnapshot';
import { Badge, Button, Card, Empty, SectionTitle, Stat } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { LineChart, dateLabel } from '@/components/charts/charts';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { bestGrade, creditsEarned, evolution, neededAverageForTarget, neededScore, on20, overallAverage, overallEvolution, subjectResults, validateGrade, PASS_MARK } from '@/services/analytics/grades';
import { formatShort } from '@/utils/date';

const KINDS = [{ value: 'cc', label: 'Contrôle continu' }, { value: 'td', label: 'TD' }, { value: 'partiel', label: 'Partiel' }, { value: 'blanc', label: 'Examen blanc' }];

export function GradesTab() {
  const s = useSnapshot();
  const toast = useToast();
  const del = useDeleter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Grade | undefined>();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [nextWeight, setNextWeight] = useState(1);
  const target = s.settings.targetAverage;

  const results = useMemo(() => subjectResults(s.subjects, s.grades), [s.subjects, s.grades]);
  const overall = overallAverage(results);
  const credits = creditsEarned(results);
  const needed = neededAverageForTarget(results, target);
  const curve = overallEvolution(s.subjects, s.grades);

  const fields: FieldDef[] = [
    { name: 'subjectId', label: 'Matière', type: 'select', required: true, options: s.subjects.map((x) => ({ value: x.id, label: x.name })) },
    { name: 'kind', label: 'Type', type: 'select', required: true, half: true, options: KINDS },
    { name: 'title', label: 'Intitulé', type: 'text', required: true, half: true },
    { name: 'score', label: 'Note', type: 'number', required: true, min: 0, half: true },
    { name: 'max', label: 'Barème', type: 'number', required: true, min: 1, half: true },
    { name: 'weight', label: 'Poids dans la matière', type: 'number', required: true, min: 0.1, half: true, hint: 'Ex. : 1 pour un contrôle, 2 pour un partiel.' },
    { name: 'date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'counts', label: 'Prise en compte', type: 'checkbox', placeholder: 'Compte dans la moyenne', showIf: (v) => v.kind !== 'blanc' },
  ];

  if (!s.subjects.length) return <Empty title="Créez d’abord une matière" hint="Les notes sont rattachées aux matières." />;
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Moyenne générale" value={overall === null ? '—' : `${overall.toFixed(2)}/20`} tone={overall === null ? undefined : overall >= target ? 'ok' : overall >= PASS_MARK ? 'warn' : 'bad'} hint="Toutes les matières ont le même poids" />
        <Stat label="Crédits acquis" value={`${credits.earned}/${credits.total}`} hint={`Matière validée dès ${PASS_MARK}/20`} />
      </div>
      <Card className="mt-3">
        <label className="label" htmlFor="target">Cible de moyenne générale</label>
        <div className="flex gap-2 items-center"><input id="target" type="number" min={0} max={20} step={0.5} className="input !w-28" value={target} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0 && v <= 20) settingsRepo.save({ targetAverage: v }); }} /><span className="text-sm text-mute">/20</span></div>
        {needed !== null && <p className="text-sm mt-2">Pour atteindre <b>{target}</b>, il faut en moyenne <b className={needed > 20 ? 'text-bad' : ''}>{needed.toFixed(2)}/20</b> dans les {results.filter((r) => r.average === null).length} matière(s) sans note{needed > 20 ? ' — objectif hors d’atteinte sans rattrapage' : needed < 0 ? ' — déjà acquis' : ''}.</p>}
      </Card>

      <SectionTitle action={<Button small icon={<Plus size={16} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Note</Button>}>Moyennes par matière</SectionTitle>
      <ul className="space-y-2">
        {results.map((r) => {
          const gs = s.grades.filter((g) => g.subjectId === r.subject.id).sort((a, b) => b.date.localeCompare(a.date));
          const need = neededScore(gs, target, nextWeight);
          return (
            <li key={r.subject.id}>
              <Card onClick={() => setExpanded(expanded === r.subject.id ? null : r.subject.id)}>
                <div className="flex items-center gap-3">
                  <div className="grow min-w-0"><div className="font-semibold truncate">{r.subject.name}</div><div className="text-xs text-mute">{r.gradesCount} évaluation(s){r.subject.credits ? ` · ${r.subject.credits} crédits` : ''}{r.best ? ` · meilleure : ${on20(r.best).toFixed(1)}/20` : ''}</div></div>
                  <div className="text-right"><div className="text-xl font-extrabold">{r.average === null ? '—' : r.average.toFixed(2)}</div>{r.average !== null && <Badge tone={r.validated ? 'ok' : 'bad'}>{r.validated ? 'Validée' : 'Non validée'}</Badge>}</div>
                </div>
              </Card>
              {expanded === r.subject.id && (
                <div className="card-pad border-t-0 -mt-px space-y-3">
                  {evolution(gs).length > 1 && <LineChart points={evolution(gs).map((p) => ({ label: dateLabel(p.date), value: p.value }))} max={20} refLine={{ value: target, label: `cible ${target}` }} ariaLabel="Évolution de la moyenne" />}
                  <div className="flex items-center gap-2 text-sm flex-wrap"><label htmlFor={`w-${r.subject.id}`}>Prochaine évaluation, poids</label><input id={`w-${r.subject.id}`} type="number" min={0.1} step={0.5} className="input !w-20 !min-h-[36px]" value={nextWeight} onChange={(e) => setNextWeight(Math.max(0.1, Number(e.target.value) || 1))} />
                    <span>→ note nécessaire : <b className={need !== null && need > 20 ? 'text-bad' : 'text-brand'}>{need === null ? '—' : `${need.toFixed(2)}/20`}</b>{need !== null && need > 20 ? ' (impossible)' : ''}</span></div>
                  <ul className="space-y-1">{gs.map((g) => (
                    <li key={g.id} className="flex items-center gap-2 text-sm border-t border-line pt-1"><span className="text-mute w-14 shrink-0">{formatShort(g.date)}</span><span className="grow truncate">{g.title} <span className="text-mute">({KINDS.find((k) => k.value === g.kind)?.label}, ×{g.weight}{g.counts ? '' : ', hors moyenne'})</span></span><b>{g.score}/{g.max}</b>
                      <button aria-label={`Modifier ${g.title}`} className="text-mute hover:text-ink p-1" onClick={() => { setEditing(g); setOpen(true); }}><Pencil size={14} /></button></li>))}</ul>
                  {gs.length === 0 && <p className="text-sm text-mute">Aucune note : ajoutez la première évaluation.</p>}
                </div>)}
            </li>
          );
        })}
      </ul>

      <SectionTitle>Évolution de la moyenne générale</SectionTitle>
      <Card><LineChart points={curve.map((p) => ({ label: dateLabel(p.date), value: p.value }))} max={20} refLine={{ value: target, label: `cible ${target}` }} ariaLabel="Évolution de la moyenne générale" /></Card>
      {bestGrade(s.grades) && <p className="text-sm text-mute mt-2">Meilleure note : <b>{on20(bestGrade(s.grades)!).toFixed(1)}/20</b> — {bestGrade(s.grades)!.title}</p>}

      <FormModal open={open} title={editing ? 'Modifier la note' : 'Nouvelle note'} fields={fields} initial={{ kind: 'cc', max: 20, weight: 1, counts: true, ...(editing ?? {}) }} onClose={() => setOpen(false)}
        validate={(v) => validateGrade(v.score, v.max, v.weight)}
        extraActions={editing ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('grades', editing.id, editing.title)) setOpen(false); }}>Supprimer</button> : undefined}
        onSubmit={(v) => { const data = { ...v, counts: v.kind === 'blanc' ? false : v.counts !== false }; if (editing) getDb().update('grades', editing.id, data as Partial<Grade>); else getDb().insert('grades', data as never); toast('Note enregistrée'); setOpen(false); }} />
    </div>
  );
}
