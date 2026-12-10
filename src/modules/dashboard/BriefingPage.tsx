import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock } from 'lucide-react';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { buildBriefing } from '@/services/analytics/briefing';
import { Badge, Card, Empty, PageHeader, SectionTitle } from '@/components/common/ui';
import { formatShort, relativeDay } from '@/utils/date';
import { SeverityIcon } from './SeverityIcon';
import { Ring } from '@/components/charts/charts';

/** Briefing quotidien généré localement à partir des règles de MIRAGE (aucune IA, aucun réseau). */
export function BriefingPage() {
  const s = useSnapshot();
  const today = useToday();
  const b = buildBriefing(s, today, new Date().getHours());
  const name = (id?: string) => s.subjects.find((x) => x.id === id)?.name;
  const overdue = [...b.overdueChapters.map((c) => ({ id: c.id, t: c.title, sub: name(c.subjectId), due: c.due })), ...b.overdueCards.map((c) => ({ id: c.id, t: c.question, sub: name(c.subjectId), due: c.due }))];

  return (
    <div>
      <PageHeader title="Briefing du jour" subtitle={b.summary} action={b.dailyProgress !== null ? <Ring value={b.dailyProgress} size={64} stroke={8} label="Progression" /> : undefined} />

      <Card accent className="mb-2">
        <div className="section-title mb-1">Suggestion de première action</div>
        <Link to={b.firstActionRoute} className="flex items-center gap-2 text-lg font-bold text-brand"><ArrowRight size={20} className="shrink-0" />{b.firstAction}</Link>
      </Card>

      <SectionTitle>Priorités</SectionTitle>
      {b.priorities.length ? <ol className="space-y-2">{b.priorities.map((p, i) => (
        <li key={p.id}><Link to={p.route} className="card-pad flex items-center gap-3 hover:border-brand"><span className="w-7 h-7 bg-brand text-white font-bold text-sm flex items-center justify-center rounded-[3px]">{i + 1}</span><div><div className="font-medium">{p.label}</div>{p.detail && <div className="text-xs text-mute">{p.detail}</div>}</div></Link></li>))}</ol>
        : <p className="text-sm text-mute">Aucune priorité urgente détectée.</p>}

      <SectionTitle>Retards</SectionTitle>
      {b.tasksOverdue.length + overdue.length === 0 ? <p className="text-sm text-mute">Aucun retard. 👍</p> : (
        <ul className="space-y-2">
          {b.tasksOverdue.map((t) => <li key={t.id} className="card-pad flex justify-between gap-2"><span>{t.title}</span><Badge tone="bad">{relativeDay(t.dueDate!, today)}</Badge></li>)}
          {overdue.slice(0, 8).map((r) => <li key={r.id} className="card-pad flex justify-between gap-2"><span className="truncate">Révision : {r.t}{r.sub ? ` (${r.sub})` : ''}</span><Badge tone="bad">{relativeDay(r.due!, today)}</Badge></li>)}
          {overdue.length > 8 && <li className="text-sm text-mute">… et {overdue.length - 8} autres révisions en retard.</li>}
        </ul>
      )}

      <SectionTitle>Cours et rendez-vous</SectionTitle>
      {b.courses.length === 0 ? <p className="text-sm text-mute">Rien au planning aujourd’hui.</p> : (
        <ul className="space-y-2">{b.courses.map((e) => <li key={e.id} className="card-pad flex items-center gap-3"><CalendarClock size={18} className="text-brand shrink-0" /><div className="grow"><div className="font-medium">{e.title}</div><div className="text-xs text-mute">{e.startTime ?? 'Toute la journée'}{e.endTime ? ` – ${e.endTime}` : ''}{e.location ? ` · ${e.location}` : ''}</div></div></li>)}</ul>
      )}

      <SectionTitle>Révisions du jour</SectionTitle>
      {b.dueChapters.length + b.dueCards.length === 0 ? <p className="text-sm text-mute">Aucune révision prévue aujourd’hui.</p> : (
        <Link to="/etudier/revisions" className="card-pad block hover:border-brand">
          <div className="font-semibold">{b.dueChapters.length} chapitre(s) · {b.dueCards.length} fiche(s)</div>
          <div className="text-sm text-mute truncate">{[...b.dueChapters.map((c) => c.title), ...b.dueCards.map((c) => c.question)].slice(0, 3).join(' · ')}</div>
        </Link>
      )}

      <SectionTitle>Échéances</SectionTitle>
      {b.homework.length + b.exams.length === 0 ? <p className="text-sm text-mute">Aucune échéance proche.</p> : (
        <ul className="space-y-2">
          {b.exams.map(({ exam, days }) => <li key={exam.id} className="card-pad flex justify-between gap-2"><span>{exam.title} <span className="text-mute text-sm">({formatShort(exam.date)})</span></span><Badge tone={days <= 3 ? 'bad' : 'warn'}>{days === 0 ? 'Aujourd’hui' : `J-${days}`}</Badge></li>)}
          {b.homework.map((t) => <li key={t.id} className="card-pad flex justify-between gap-2"><span>Rendre : {t.topic}</span><Badge tone="warn">{relativeDay(t.dueDate!, today)}</Badge></li>)}
        </ul>
      )}

      <SectionTitle>Tâches du jour</SectionTitle>
      {b.tasksToday.length ? <ul className="space-y-2">{b.tasksToday.map((t) => <li key={t.id} className="card-pad">{t.title}</li>)}</ul> : <p className="text-sm text-mute">Aucune tâche prévue aujourd’hui.</p>}

      <SectionTitle>Habitudes</SectionTitle>
      {b.habitsToday.length ? <ul className="space-y-2">{b.habitsToday.map(({ habit, done, atRisk, streak }) => (
        <li key={habit.id} className="card-pad flex justify-between gap-2"><span>{habit.name}{atRisk && !done ? ' — ne pas rater deux fois' : ''}</span><Badge tone={done ? 'ok' : atRisk ? 'warn' : 'neutral'}>{done ? 'Faite' : streak ? `Série ${streak}` : 'À faire'}</Badge></li>))}</ul> : <p className="text-sm text-mute">Aucune habitude prévue.</p>}

      <SectionTitle>Projets et objectifs</SectionTitle>
      {b.activeProjects.length + b.goals.length === 0 ? <Empty title="Aucun projet ni objectif actif" hint="Créez un objectif dans Vision pour le voir apparaître ici." /> : (
        <ul className="space-y-2">
          {b.activeProjects.map((p) => <li key={p.id} className="card-pad">Projet : {p.name}</li>)}
          {b.goals.map((g) => <li key={g.id} className="card-pad flex justify-between"><span>Objectif : {g.name}</span><Badge tone="brand">{g.progress} %</Badge></li>)}
        </ul>
      )}

      <SectionTitle>Alertes</SectionTitle>
      {b.alerts.length === 0 ? <p className="text-sm text-mute">Aucun déséquilibre détecté dans vos données.</p> : (
        <ul className="space-y-2">{b.alerts.map((a) => <li key={a.id} className="card-pad flex gap-3"><SeverityIcon severity={a.severity} /><div><div className="font-semibold">{a.title}</div><div className="text-sm text-mute">{a.detail}</div><div className="text-sm mt-1">→ {a.action}</div></div></li>)}</ul>
      )}
    </div>
  );
}
