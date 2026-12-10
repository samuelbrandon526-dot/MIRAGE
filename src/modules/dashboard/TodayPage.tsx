import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, Crosshair, Flame, ListChecks, Plus, Sparkles, Target } from 'lucide-react';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { buildBriefing } from '@/services/analytics/briefing';
import { Badge, Button, Card, Empty, PageHeader, ProgressBar, SectionTitle } from '@/components/common/ui';
import { Ring } from '@/components/charts/charts';
import { TaskRow } from '@/modules/planning/TaskRow';
import { TaskForm } from '@/modules/planning/TaskForm';
import { toggleHabit } from '@/services/actions';
import { formatLong, formatShort, relativeDay } from '@/utils/date';
import { plural } from '@/utils/text';
import { Onboarding } from './Onboarding';
import { SeverityIcon } from './SeverityIcon';
import { cx } from '@/components/common/ui';

export function TodayPage() {
  const s = useSnapshot();
  const today = useToday();
  const [taskOpen, setTaskOpen] = useState(false);
  const b = buildBriefing(s, today, new Date().getHours());
  const empty = !s.settings.onboarded && s.subjects.length + s.tasks.length + s.goals.length === 0;

  return (
    <div>
      <PageHeader title={b.greeting} subtitle={formatLong(today)} action={b.dailyProgress !== null ? <Ring value={b.dailyProgress} size={64} stroke={8} label="Progression du jour" /> : undefined} />

      {empty && <Onboarding />}

      <Card accent className="mb-4">
        <div className="flex items-center gap-2 section-title mb-2"><Sparkles size={14} />Briefing du jour</div>
        <p className="text-sm text-mute mb-2">{b.summary}</p>
        <Link to={b.firstActionRoute} className="flex items-center gap-2 font-semibold text-brand">
          <ArrowRight size={18} className="shrink-0" /><span>Première action : {b.firstAction}</span>
        </Link>
        <div className="flex gap-2 mt-3 flex-wrap">
          <Link to="/briefing" className="btn bg-brand-soft text-brand !min-h-[40px]">Briefing complet</Link>
          <Link to="/plus/focus" className="btn border border-line !min-h-[40px]"><Crosshair size={16} />Mode Focus</Link>
          <Button variant="outline" small icon={<Plus size={16} />} onClick={() => setTaskOpen(true)}>Tâche</Button>
        </div>
      </Card>

      {b.alerts.length > 0 && (
        <>
          <SectionTitle action={<Link to="/progres/equilibre" className="text-sm text-brand font-semibold">Tout voir</Link>}>Alertes importantes</SectionTitle>
          <ul className="space-y-2">
            {b.alerts.slice(0, 3).map((a) => (
              <li key={a.id}><Link to={a.route ?? '/progres/equilibre'} className="card-pad flex gap-3 hover:border-brand transition">
                <SeverityIcon severity={a.severity} /><div><div className="font-semibold">{a.title}</div><div className="text-sm text-mute">{a.action}</div></div></Link></li>
            ))}
          </ul>
        </>
      )}

      <SectionTitle>Priorités principales</SectionTitle>
      {b.priorities.length === 0 ? <Empty icon={<Target />} title="Aucune priorité urgente" hint="Ajoutez une tâche, une révision ou un examen pour voir apparaître vos priorités." /> : (
        <ol className="space-y-2">
          {b.priorities.map((p, i) => (
            <li key={p.id}><Link to={p.route} className="card-pad flex items-center gap-3 hover:border-brand transition">
              <span className="w-7 h-7 shrink-0 bg-brand text-white font-bold text-sm flex items-center justify-center rounded-[3px]">{i + 1}</span>
              <div className="min-w-0"><div className="font-medium truncate">{p.label}</div>{p.detail && <div className="text-xs text-mute">{p.detail}</div>}</div></Link></li>
          ))}
        </ol>
      )}

      <SectionTitle action={<Link to="/planning/taches" className="text-sm text-brand font-semibold">Toutes les tâches</Link>}>Tâches à effectuer</SectionTitle>
      {b.tasksOverdue.length + b.tasksToday.length === 0 ? <p className="text-sm text-mute">Aucune tâche pour aujourd’hui.</p> : (
        <ul className="space-y-2">{[...b.tasksOverdue, ...b.tasksToday].map((t) => <TaskRow key={t.id} task={t} today={today} />)}</ul>
      )}

      <SectionTitle action={<Link to="/etudier/revisions" className="text-sm text-brand font-semibold">Réviser</Link>}>Révisions</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        <Card onClick={undefined}><div className="text-xs text-mute font-semibold">Prévues aujourd’hui</div><div className="text-2xl font-extrabold">{b.dueChapters.length + b.dueCards.length}</div></Card>
        <Card><div className="text-xs text-mute font-semibold">En retard</div><div className={cx('text-2xl font-extrabold', b.overdueChapters.length + b.overdueCards.length > 0 && 'text-bad')}>{b.overdueChapters.length + b.overdueCards.length}</div></Card>
      </div>

      <SectionTitle action={<Link to="/etudier/tds" className="text-sm text-brand font-semibold">TD</Link>}>Devoirs à rendre</SectionTitle>
      {b.homework.length === 0 ? <p className="text-sm text-mute">Aucun devoir à rendre cette semaine.</p> : (
        <ul className="space-y-2">{b.homework.map((t) => (
          <li key={t.id} className="card-pad flex justify-between gap-2"><span className="font-medium">{t.topic}</span><Badge tone={t.dueDate! < today ? 'bad' : 'warn'}>{relativeDay(t.dueDate!, today)}</Badge></li>))}</ul>
      )}

      <SectionTitle action={<Link to="/etudier/examens" className="text-sm text-brand font-semibold">Examens</Link>}>Examens à venir</SectionTitle>
      {b.exams.length === 0 ? <p className="text-sm text-mute">Aucun examen dans les 30 prochains jours.</p> : (
        <ul className="space-y-2">{b.exams.map(({ exam, days }) => (
          <li key={exam.id} className="card-pad flex items-center justify-between gap-2"><div><div className="font-medium">{exam.title}</div><div className="text-xs text-mute">{formatShort(exam.date)}{exam.time ? ` · ${exam.time}` : ''}</div></div>
            <Badge tone={days <= 3 ? 'bad' : days <= 7 ? 'warn' : 'brand'}>{days === 0 ? 'Aujourd’hui' : `J-${days}`}</Badge></li>))}</ul>
      )}

      <SectionTitle action={<Link to="/progres/habitudes" className="text-sm text-brand font-semibold">Habitudes</Link>}>Habitudes du jour</SectionTitle>
      {b.habitsToday.length === 0 ? <p className="text-sm text-mute">Aucune habitude prévue aujourd’hui.</p> : (
        <ul className="space-y-2">{b.habitsToday.map(({ habit, done, atRisk, streak }) => (
          <li key={habit.id} className="card-pad flex items-center gap-3">
            <button type="button" role="checkbox" aria-checked={done} aria-label={`${habit.name} : ${done ? 'faite' : 'à faire'}`} onClick={() => toggleHabit(habit, today)}
              className={cx('w-7 h-7 rounded-[3px] border-2 flex items-center justify-center shrink-0', done ? 'bg-brand border-brand text-white' : 'border-mute')}>{done && '✓'}</button>
            <div className="grow min-w-0"><div className={cx('font-medium', done && 'line-through text-mute')}>{habit.name}</div>
              {atRisk && !done && <div className="text-xs text-warn font-semibold">Ne pas rater deux fois{habit.minimalVersion ? ` — minimum : ${habit.minimalVersion}` : ''}</div>}</div>
            {streak > 0 && <span className="flex items-center gap-1 text-sm font-semibold text-brand"><Flame size={16} />{streak}</span>}
          </li>))}</ul>
      )}

      <SectionTitle action={<Link to="/plus/projets" className="text-sm text-brand font-semibold">Projets</Link>}>Projets actifs</SectionTitle>
      {b.activeProjects.length === 0 ? <p className="text-sm text-mute">Aucun projet actif.</p> : (
        <ul className="space-y-2">{b.activeProjects.slice(0, 4).map((p) => <li key={p.id}><Link to="/plus/projets" className="card-pad flex justify-between hover:border-brand"><span className="font-medium">{p.name}</span><Badge>{p.status === 'doing' ? 'En cours' : 'À faire'}</Badge></Link></li>)}</ul>
      )}

      {b.goals.length > 0 && (<>
        <SectionTitle action={<Link to="/vision/objectifs" className="text-sm text-brand font-semibold">Objectifs</Link>}>Objectifs actifs</SectionTitle>
        <ul className="space-y-3">{b.goals.map((g) => <li key={g.id}><div className="flex justify-between text-sm mb-1"><span className="font-medium">{g.name}</span><span className="text-mute">{g.progress} %</span></div><ProgressBar value={g.progress} label={g.name} /></li>)}</ul>
      </>)}

      <div className="grid grid-cols-3 gap-2 mt-6 text-center text-xs text-mute">
        <Link to="/planning/taches" className="card-pad !p-3 flex flex-col items-center gap-1"><ListChecks size={20} />{plural(s.tasks.filter((t) => t.status !== 'done').length, 'tâche')}</Link>
        <Link to="/etudier/revisions" className="card-pad !p-3 flex flex-col items-center gap-1"><BookOpenCheck size={20} />Réviser</Link>
        <Link to="/plus/focus" className="card-pad !p-3 flex flex-col items-center gap-1"><Crosshair size={20} />Focus</Link>
      </div>
      <TaskForm open={taskOpen} defaults={{ dueDate: today }} onClose={() => setTaskOpen(false)} />
    </div>
  );
}

