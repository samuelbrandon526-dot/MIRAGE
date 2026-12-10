import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Button, Card, Empty, PageHeader, SectionTitle, Stat, SubNav } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { LineChart, BarChart } from '@/components/charts/charts';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { HEALTH_DISCLAIMER, dailyIntake, energyBalance, latestWeight, sleepSummary, weightChange, SLEEP_MIN_HOURS } from '@/services/analytics/health';
import { formatShort } from '@/utils/date';
import { lastNDays } from '@/services/analytics/stats';

type Tab = 'poids' | 'repas' | 'sommeil';
const FEEL = [{ value: '1', label: '1 — Très fatigué' }, { value: '2', label: '2 — Fatigué' }, { value: '3', label: '3 — Moyen' }, { value: '4', label: '4 — Bien' }, { value: '5', label: '5 — Très bien' }];

export function HealthPage() {
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [tab, setTab] = useState<Tab>('poids');
  const [form, setForm] = useState<Tab | null>(null);

  const fields: Record<Tab, FieldDef[]> = {
    poids: [{ name: 'date', label: 'Date', type: 'date', required: true, half: true }, { name: 'kg', label: 'Poids (kg)', type: 'number', required: true, min: 20, max: 300, step: 0.1, half: true }],
    repas: [{ name: 'date', label: 'Date', type: 'date', required: true }, { name: 'label', label: 'Repas / aliment', type: 'text', required: true }, { name: 'kcal', label: 'Calories estimées (kcal)', type: 'number', required: true, min: 0, max: 10000, hint: 'Estimation saisie par vous.' }, { name: 'note', label: 'Note', type: 'text' }],
    sommeil: [{ name: 'date', label: 'Nuit se terminant le', type: 'date', required: true, half: true }, { name: 'hours', label: 'Durée (heures)', type: 'number', required: true, min: 0, max: 24, step: 0.25, half: true }, { name: 'feeling', label: 'État ressenti au réveil', type: 'select', required: true, options: FEEL }, { name: 'note', label: 'Note', type: 'text' }],
  };
  const table = { poids: 'weights', repas: 'meals', sommeil: 'sleep' } as const;

  const w = [...s.weights].sort((a, b) => a.date.localeCompare(b.date));
  const lw = latestWeight(s.weights);
  const wc = weightChange(s.weights, 30, today);
  const eb = energyBalance(s.meals, s.settings, s.weights, today);
  const needProfile = !s.settings.age || !s.settings.heightCm;
  const sl = sleepSummary(s.sleep, today, 7);
  const days7 = lastNDays(today, 7);

  return (
    <div>
      <PageHeader title="Santé" subtitle="Suivi personnel, sans diagnostic." />
      <p role="note" className="text-xs bg-warn/10 border border-warn/40 rounded-geo p-2 mb-4">⚠ {HEALTH_DISCLAIMER}</p>
      <SubNav items={[{ id: 'poids' as Tab, label: 'Poids' }, { id: 'repas' as Tab, label: 'Alimentation' }, { id: 'sommeil' as Tab, label: 'Sommeil' }]} value={tab} onChange={setTab} />

      {tab === 'poids' && <>
        <div className="grid grid-cols-2 gap-3"><Stat label="Dernier poids" value={lw ? `${lw.kg} kg` : '—'} hint={lw ? formatShort(lw.date) : 'Aucune mesure'} /><Stat label="Variation (30 j)" value={wc ? `${wc.delta > 0 ? '+' : ''}${wc.delta} kg` : '—'} hint={wc ? undefined : 'Au moins 2 mesures'} /></div>
        {w.length >= 2 && <Card className="mt-3"><LineChart points={w.slice(-30).map((e) => ({ label: formatShort(e.date), value: e.kg }))} min={Math.floor(Math.min(...w.map((e) => e.kg)) - 2)} max={Math.ceil(Math.max(...w.map((e) => e.kg)) + 2)} unit=" kg" ariaLabel="Évolution du poids" /></Card>}
        <SectionTitle action={<Button small icon={<Plus size={14} />} onClick={() => setForm('poids')}>Mesure</Button>}>Historique</SectionTitle>
        {w.length === 0 ? <Empty title="Aucune mesure" /> : <ul className="space-y-1">{[...w].reverse().slice(0, 30).map((e) => <li key={e.id} className="flex items-center border border-line rounded-geo px-3 min-h-11"><span className="grow">{formatShort(e.date)} — <b>{e.kg} kg</b></span><button aria-label="Supprimer la mesure" className="p-2 text-mute hover:text-bad" onClick={() => del('weights', e.id, `${e.kg} kg (${formatShort(e.date)})`)}><Trash2 size={16} /></button></li>)}</ul>}
      </>}

      {tab === 'repas' && <>
        <Card>
          <div className="text-xs font-bold text-mute">AUJOURD’HUI — ESTIMATIONS</div>
          <div className="grid grid-cols-3 gap-2 mt-2 text-center">
            <div><div className="text-xl font-bold">{eb.intake}</div><div className="text-xs text-mute">kcal consommées</div></div>
            <div><div className="text-xl font-bold">{eb.expenditure ?? '—'}</div><div className="text-xs text-mute">kcal dépensées (est.)</div></div>
            <div><div className="text-xl font-bold">{eb.delta === null ? '—' : `${eb.delta > 0 ? '+' : ''}${eb.delta}`}</div><div className="text-xs text-mute">écart (est.)</div></div></div>
          {eb.expenditure === null && <p className="text-xs text-mute mt-2">{!lw && 'Ajoutez une mesure de poids. '}{needProfile && <>Renseignez votre âge et votre taille dans le <Link className="text-brand" to="/profil">Profil</Link>. </>}Ces données servent à estimer la dépense énergétique.</p>}
        </Card>
        <Card className="mt-3"><BarChart bars={days7.map((d) => ({ label: formatShort(d).slice(0, 2), value: dailyIntake(s.meals, d) }))} ariaLabel="Calories des 7 derniers jours" unit=" kcal" /></Card>
        <SectionTitle action={<Button small icon={<Plus size={14} />} onClick={() => setForm('repas')}>Repas</Button>}>Journal du jour et récent</SectionTitle>
        {s.meals.length === 0 ? <Empty title="Aucun repas enregistré" /> : <ul className="space-y-1">{[...s.meals].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 30).map((m) => <li key={m.id} className="flex items-center border border-line rounded-geo px-3 min-h-11"><span className="grow min-w-0 truncate">{formatShort(m.date)} — {m.label} <span className="text-mute">· {m.kcal} kcal (est.)</span></span><button aria-label={`Supprimer ${m.label}`} className="p-2 text-mute hover:text-bad" onClick={() => del('meals', m.id, m.label)}><Trash2 size={16} /></button></li>)}</ul>}
      </>}

      {tab === 'sommeil' && <>
        <div className="grid grid-cols-2 gap-3"><Stat label="Moyenne (7 j)" value={sl.average === null ? '—' : `${sl.average} h`} hint={`${sl.count} nuit(s) renseignée(s)`} /><Stat label={`Nuits < ${SLEEP_MIN_HOURS} h`} value={sl.short} tone={sl.short >= 3 ? 'warn' : undefined} /></div>
        <Card className="mt-3"><BarChart bars={days7.map((d) => ({ label: formatShort(d).slice(0, 2), value: s.sleep.find((e) => e.date === d)?.hours ?? 0 }))} ariaLabel="Heures de sommeil sur 7 jours" unit=" h" /></Card>
        <SectionTitle action={<Button small icon={<Plus size={14} />} onClick={() => setForm('sommeil')}>Nuit</Button>}>Historique</SectionTitle>
        {s.sleep.length === 0 ? <Empty title="Aucune nuit enregistrée" /> : <ul className="space-y-1">{[...s.sleep].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map((e) => <li key={e.id} className="flex items-center border border-line rounded-geo px-3 min-h-11"><span className="grow">{formatShort(e.date)} — <b>{e.hours} h</b> · ressenti {e.feeling}/5{e.note ? ` · ${e.note}` : ''}</span><button aria-label="Supprimer la nuit" className="p-2 text-mute hover:text-bad" onClick={() => del('sleep', e.id, `${e.hours} h (${formatShort(e.date)})`)}><Trash2 size={16} /></button></li>)}</ul>}
      </>}

      <FormModal open={form !== null} title={form === 'poids' ? 'Nouvelle mesure' : form === 'repas' ? 'Nouveau repas' : 'Nouvelle nuit'} fields={form ? fields[form] : []}
        initial={{ date: form === 'sommeil' ? today : today, feeling: '3', hours: 7 }} onClose={() => setForm(null)}
        onSubmit={(v) => {
          if (!form) return;
          const data = form === 'sommeil' ? { ...v, feeling: Number(v.feeling) } : v;
          getDb().insert(table[form], data as never); toast('Enregistré'); setForm(null);
        }} />
    </div>
  );
}
