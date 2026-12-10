import { useState } from 'react';
import { Flame, Pencil, Plus, Trophy } from 'lucide-react';
import type { Habit } from '@/types';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, cx, Empty } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { Heatmap } from '@/components/charts/charts';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { habitStats, isScheduled } from '@/services/analytics/habits';
import { toggleHabit } from '@/services/actions';
import { addDays, DAY_SHORT } from '@/utils/date';
import { lastNDays } from '@/services/analytics/stats';

const FREQ = [{ value: 'daily', label: 'Tous les jours' }, { value: 'weekdays', label: 'Jours ouvrés (lun–ven)' }, { value: 'days', label: 'Jours choisis' }];

export function HabitsTab() {
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | undefined>();
  const [daysSel, setDaysSel] = useState<number[]>([]);
  const habits = s.habits.filter((h) => !h.archived);

  const fields: FieldDef[] = [
    { name: 'name', label: 'Habitude', type: 'text', required: true, placeholder: 'Ex. : Réviser 30 minutes' },
    { name: 'target', label: 'Objectif', type: 'text', placeholder: 'Ex. : 5 fois par semaine' },
    { name: 'frequency', label: 'Fréquence', type: 'select', required: true, options: FREQ },
    { name: 'daysText', label: 'Jours (1 = lundi … 7 = dimanche)', type: 'tags', showIf: (v) => v.frequency === 'days', placeholder: '1, 3, 5' },
    { name: 'time', label: 'Heure', type: 'time', half: true },
    { name: 'trigger', label: 'Déclencheur', type: 'text', half: true, placeholder: 'Après le petit-déjeuner' },
    { name: 'minimalVersion', label: 'Version minimale', type: 'text', hint: 'La plus petite version possible, pour ne jamais rater deux fois. Ex. : lire 1 page.' },
    { name: 'startDate', label: 'Date de début', type: 'date', required: true },
    { name: 'reminder', label: 'Rappel', type: 'checkbox', placeholder: 'Me notifier à l’heure choisie (nécessite une heure)' },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-3"><p className="text-sm text-mute">Ne jamais rater deux fois.</p><Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setDaysSel([]); setOpen(true); }}>Habitude</Button></div>
      {habits.length === 0 ? <Empty title="Aucune habitude" hint="Créez de petites habitudes quotidiennes et suivez votre chaîne de jours." /> : (
        <ul className="space-y-3">
          {habits.map((h) => {
            const st = habitStats(h, s.habitLogs, today);
            const week = lastNDays(today, 7);
            const logs = new Set(s.habitLogs.filter((l) => l.habitId === h.id).map((l) => l.date));
            const heat: Record<string, number> = {};
            lastNDays(today, 35).forEach((d) => logs.has(d) && (heat[d] = 1));
            return (
              <li key={h.id} className="card-pad">
                <div className="flex items-start gap-3">
                  <button role="checkbox" aria-checked={st.doneToday} aria-label={`${h.name} aujourd’hui`} disabled={!st.scheduledToday && !st.doneToday} onClick={() => toggleHabit(h, today)}
                    className={cx('w-11 h-11 shrink-0 rounded-[4px] border-2 flex items-center justify-center text-lg disabled:opacity-40', st.doneToday ? 'bg-brand border-brand text-white' : 'border-mute')}>{st.doneToday ? '✓' : ''}</button>
                  <div className="grow min-w-0"><div className="font-semibold">{h.name}</div>
                    <div className="text-xs text-mute">{FREQ.find((f) => f.value === h.frequency)?.label}{h.frequency === 'days' ? ` (${(h.days ?? []).map((d) => DAY_SHORT[d - 1]).join(', ')})` : ''}{h.time ? ` · ${h.time}` : ''}{h.trigger ? ` · ${h.trigger}` : ''}</div>
                    {h.target && <div className="text-xs text-mute">Objectif : {h.target}</div>}</div>
                  <button aria-label={`Modifier ${h.name}`} className="text-mute hover:text-ink p-2" onClick={() => { setEditing(h); setDaysSel(h.days ?? []); setOpen(true); }}><Pencil size={16} /></button>
                </div>
                <div className="flex items-center gap-3 mt-3 flex-wrap text-sm">
                  <span className="flex items-center gap-1 font-bold text-brand"><Flame size={16} />{st.current} j</span>
                  <span className="flex items-center gap-1 text-mute"><Trophy size={14} />Record {st.best}</span>
                  <span className="text-mute">30 j : {st.rate30} %</span>
                </div>
                {st.atRisk && !st.doneToday && <div className="mt-2 text-sm text-warn font-semibold">⚠ Hier manqué : ne ratez pas deux fois.{h.minimalVersion && <> Version minimale : <b>{h.minimalVersion}</b></>}
                  {h.minimalVersion && <Button small variant="soft" className="ml-2" onClick={() => toggleHabit(h, today, 'minimal')}>J’ai fait le minimum</Button>}</div>}
                {st.broken && !st.doneToday && <div className="mt-2"><Badge tone="bad">Chaîne brisée — repartez aujourd’hui</Badge></div>}
                <div className="mt-3 flex gap-1" aria-label="7 derniers jours">{week.map((d) => <span key={d} title={d} className={cx('w-6 h-6 rounded-[2px] border text-[10px] flex items-center justify-center', logs.has(d) ? 'bg-brand text-white border-brand' : isScheduled(h, d) ? 'border-line' : 'border-transparent bg-surface2 opacity-50')}>{DAY_SHORT[(new Date(d + 'T12:00:00').getDay() + 6) % 7][0]}</span>)}</div>
                <details className="mt-2"><summary className="text-xs text-mute cursor-pointer">Historique (35 jours)</summary><div className="mt-2"><Heatmap days={lastNDays(today, 35)} values={heat} /></div></details>
              </li>
            );
          })}
        </ul>
      )}
      <FormModal open={open} title={editing ? 'Modifier l’habitude' : 'Nouvelle habitude'} fields={fields}
        initial={{ frequency: 'daily', startDate: addDays(today, 0), ...(editing ?? {}), daysText: daysSel.map(String) }} onClose={() => setOpen(false)}
        validate={(v) => (v.frequency === 'days' && !(v.daysText ?? []).some((d: string) => Number(d) >= 1 && Number(d) <= 7) ? 'Indiquez au moins un jour (1 à 7).' : v.reminder && !v.time ? 'Choisissez une heure pour activer le rappel.' : null)}
        extraActions={editing ? <>
          <button type="button" className="btn text-bad" onClick={async () => { if (await del('habits', editing.id, editing.name, 'Son historique est supprimé aussi.')) setOpen(false); }}>Supprimer</button>
          <button type="button" className="btn mr-auto" onClick={() => { getDb().update('habits', editing.id, { archived: true }); toast('Habitude archivée'); setOpen(false); }}>Archiver</button></> : undefined}
        onSubmit={(v) => {
          const days = (v.daysText ?? []).map(Number).filter((d: number) => d >= 1 && d <= 7);
          const data = { ...v, days: v.frequency === 'days' ? days : undefined }; delete (data as Record<string, unknown>).daysText;
          if (editing) getDb().update('habits', editing.id, data as Partial<Habit>); else getDb().insert('habits', data as never);
          toast('Habitude enregistrée'); setOpen(false);
        }} />
    </div>
  );
}
