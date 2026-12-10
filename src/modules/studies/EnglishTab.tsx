import { useState } from 'react';
import { Plus, Repeat } from 'lucide-react';
import type { EnglishSkill } from '@/types';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Card, Empty, SectionTitle, Stat } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { BarChart, LineChart, dateLabel } from '@/components/charts/charts';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { createFlashcard } from '@/services/actions';
import { TOEIC_MAX, cefrLevel, progression, totalScore, validateSection } from '@/services/analytics/toeic';
import { formatShort } from '@/utils/date';
import { mean } from '@/utils/text';

export const SKILLS: { value: EnglishSkill; label: string }[] = [
  { value: 'listening', label: 'Compréhension orale' }, { value: 'reading', label: 'Compréhension écrite' }, { value: 'grammar', label: 'Grammaire' },
  { value: 'vocabulary', label: 'Vocabulaire' }, { value: 'speaking', label: 'Expression orale' }, { value: 'writing', label: 'Expression écrite' },
];

export function EnglishTab() {
  const sessions = useTable('englishSessions');
  const tests = useTable('toeicTests');
  const errors = useTable('englishErrors');
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [dlg, setDlg] = useState<'session' | 'toeic' | 'error' | null>(null);

  const perSkill = SKILLS.map((k) => {
    const sc = sessions.filter((s) => s.skill === k.value && s.score !== undefined).map((s) => s.score as number);
    return { label: k.label.split(' ').slice(-1)[0].slice(0, 6), full: k.label, value: sc.length ? Math.round(mean(sc)) : 0, n: sc.length };
  });
  const prog = progression(tests);
  const last = [...tests].sort((a, b) => b.date.localeCompare(a.date))[0];

  const sessionFields: FieldDef[] = [
    { name: 'skill', label: 'Compétence', type: 'select', required: true, options: SKILLS.map((s) => ({ value: s.value, label: s.label })) },
    { name: 'date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'minutes', label: 'Durée (min)', type: 'number', min: 0, half: true },
    { name: 'score', label: 'Résultat (0–100 %)', type: 'number', min: 0, max: 100 },
    { name: 'note', label: 'Note', type: 'textarea' },
  ];
  const toeicFields: FieldDef[] = [
    { name: 'date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'kind', label: 'Type', type: 'select', required: true, half: true, options: [{ value: 'blanc', label: 'Test blanc' }, { value: 'officiel', label: 'Test officiel' }] },
    { name: 'listening', label: 'Listening (5–495)', type: 'number', required: true, min: 5, max: 495, step: 5, half: true },
    { name: 'reading', label: 'Reading (5–495)', type: 'number', required: true, min: 5, max: 495, step: 5, half: true },
    { name: 'note', label: 'Note', type: 'textarea' },
  ];
  const errorFields: FieldDef[] = [
    { name: 'skill', label: 'Compétence', type: 'select', required: true, options: SKILLS.map((s) => ({ value: s.value, label: s.label })) },
    { name: 'mistake', label: 'Mon erreur', type: 'textarea', required: true },
    { name: 'correction', label: 'Correction', type: 'textarea', required: true },
    { name: 'note', label: 'Règle / explication', type: 'textarea' },
    { name: 'date', label: 'Date', type: 'date', required: true },
  ];

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Dernier TOEIC" value={last ? `${totalScore(last)}/${TOEIC_MAX}` : '—'} hint={last ? `${last.kind === 'blanc' ? 'Test blanc' : 'Officiel'} · niveau indicatif ${cefrLevel(totalScore(last))}` : 'Aucun test'} />
        <Stat label="Sessions" value={sessions.length} hint={`${sessions.reduce((n, s) => n + (s.minutes ?? 0), 0)} min cumulées`} />
      </div>

      <SectionTitle action={<Button small icon={<Plus size={16} />} onClick={() => setDlg('session')}>Session</Button>}>Compétences (score moyen)</SectionTitle>
      {sessions.length === 0 ? <Empty title="Aucune session" hint="Enregistrez vos entraînements par compétence pour suivre votre progression." /> : (
        <Card><BarChart bars={perSkill.map((p) => ({ label: p.label, value: p.value }))} unit=" %" ariaLabel="Score moyen par compétence" />
          <ul className="text-xs text-mute mt-2 grid grid-cols-2 gap-x-3">{perSkill.map((p) => <li key={p.full}>{p.full} : {p.n ? `${p.value} %` : '—'}</li>)}</ul></Card>
      )}

      <SectionTitle action={<Button small icon={<Plus size={16} />} onClick={() => setDlg('toeic')}>Test</Button>}>TOEIC Listening &amp; Reading (/990)</SectionTitle>
      <Card><LineChart points={prog.map((p) => ({ label: dateLabel(p.date), value: p.value }))} max={TOEIC_MAX} ariaLabel="Courbe de progression TOEIC" /></Card>
      {tests.length > 0 && <ul className="space-y-1 mt-2">{[...tests].sort((a, b) => b.date.localeCompare(a.date)).map((t) => (
        <li key={t.id} className="card-pad !py-2 flex items-center gap-2 text-sm"><span className="text-mute w-16">{formatShort(t.date)}</span><Badge>{t.kind === 'blanc' ? 'Blanc' : 'Officiel'}</Badge><span className="grow text-mute">L {t.listening} · R {t.reading}</span><b>{totalScore(t)}</b>
          <button aria-label="Supprimer ce test" className="text-mute hover:text-bad px-2" onClick={() => del('toeicTests', t.id, `Test du ${t.date}`)}>×</button></li>))}</ul>}
      <p className="text-xs text-mute mt-2">Les niveaux CECRL sont des repères indicatifs, pas une équivalence officielle.</p>

      <SectionTitle action={<Button small icon={<Plus size={16} />} onClick={() => setDlg('error')}>Erreur</Button>}>Cahier d’erreurs ({errors.length})</SectionTitle>
      {errors.length === 0 ? <p className="text-sm text-mute">Notez vos erreurs et leur correction pour ne plus les refaire.</p> : (
        <ul className="space-y-2">{[...errors].sort((a, b) => b.date.localeCompare(a.date)).map((e) => (
          <li key={e.id} className="card-pad"><div className="text-sm text-bad line-through">{e.mistake}</div><div className="font-semibold">{e.correction}</div>{e.note && <div className="text-xs text-mute mt-1">{e.note}</div>}
            <div className="flex gap-2 mt-2 items-center"><Badge>{SKILLS.find((s) => s.value === e.skill)?.label}</Badge>
              {!e.cardId && <Button small variant="soft" icon={<Repeat size={14} />} onClick={() => { const c = createFlashcard({ question: `Corriger : ${e.mistake}`, answer: e.correction }, today); getDb().update('englishErrors', e.id, { cardId: c.id }); toast('Fiche de révision créée'); }}>En fiche</Button>}
              <button className="ml-auto text-xs text-mute hover:text-bad" onClick={() => del('englishErrors', e.id, e.mistake)}>Supprimer</button></div></li>))}</ul>
      )}

      <FormModal open={dlg === 'session'} title="Nouvelle session d’anglais" fields={sessionFields} initial={{ date: today, skill: 'listening' }} onClose={() => setDlg(null)} onSubmit={(v) => { getDb().insert('englishSessions', v as never); toast('Session enregistrée'); setDlg(null); }} />
      <FormModal open={dlg === 'toeic'} title="Nouveau test TOEIC" fields={toeicFields} initial={{ date: today, kind: 'blanc' }} onClose={() => setDlg(null)}
        validate={(v) => validateSection(v.listening) ?? validateSection(v.reading)}
        onSubmit={(v) => { getDb().insert('toeicTests', v as never); toast(`Score total : ${v.listening + v.reading}/990`); setDlg(null); }} />
      <FormModal open={dlg === 'error'} title="Nouvelle erreur" fields={errorFields} initial={{ date: today, skill: 'grammar' }} onClose={() => setDlg(null)} onSubmit={(v) => { getDb().insert('englishErrors', v as never); toast('Erreur ajoutée au cahier'); setDlg(null); }} />
    </div>
  );
}
