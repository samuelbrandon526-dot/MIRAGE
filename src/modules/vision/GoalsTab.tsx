import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Goal } from '@/types';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Card, Empty, IconButton, ProgressBar, SectionTitle } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { goalLastActivity, goalProgress, isGoalStagnant, projectProgress } from '@/services/analytics/goals';
import { toggleMilestone } from '@/services/actions';
import { TaskForm } from '@/modules/planning/TaskForm';
import { TaskRow } from '@/modules/planning/TaskRow';
import { countdown } from './VisionBoard';
import { DOMAINS } from './RoadmapTab';
import { diffDays, formatShort } from '@/utils/date';

const PRIO = [{ value: '1', label: 'Haute' }, { value: '2', label: 'Moyenne' }, { value: '3', label: 'Basse' }];
const STATUS = [{ value: 'active', label: 'Actif' }, { value: 'paused', label: 'En pause' }, { value: 'done', label: 'Atteint' }, { value: 'dropped', label: 'Abandonné' }];

const goalFields = (): FieldDef[] => [
  { name: 'name', label: 'Nom de l’objectif', type: 'text', required: true },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'domain', label: 'Domaine', type: 'text', required: true, half: true, placeholder: DOMAINS.join(', ') },
  { name: 'priority', label: 'Priorité', type: 'select', required: true, half: true, options: PRIO },
  { name: 'startDate', label: 'Date de début', type: 'date', half: true },
  { name: 'targetDate', label: 'Date cible', type: 'date', half: true },
  { name: 'why', label: 'Pourquoi', type: 'textarea' },
  { name: 'status', label: 'Statut', type: 'select', required: true, options: STATUS },
  { name: 'manualProgress', label: 'Avancement manuel (%)', type: 'number', min: 0, max: 100, hint: 'Laissez vide : l’avancement est calculé depuis les jalons, tâches et projets.' },
];

export function GoalsTab() {
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const active = s.goals.filter((g) => g.status === 'active' || g.status === 'paused');
  const closed = s.goals.filter((g) => g.status === 'done' || g.status === 'dropped');
  const Row = ({ g }: { g: Goal }) => {
    const p = goalProgress(g, s.milestones, s.tasks, s.projects);
    const stag = isGoalStagnant(g, s.milestones, s.tasks, s.projects, today, s.settings.stagnationDays);
    return (
      <li><Link to={`/vision/objectifs/${g.id}`} className="card-pad flex items-center gap-3 hover:border-brand transition">
        <div className="grow min-w-0"><div className="flex items-center gap-2"><span className="font-semibold truncate">{g.name}</span>{stag && <Badge tone="warn">Stagnant</Badge>}</div>
          <div className="text-xs text-mute mb-1">{g.domain}{g.targetDate ? ` · ${countdown(g.targetDate, today)}` : ''}</div><ProgressBar value={p} label={`Avancement ${g.name}`} /></div>
        <span className="font-bold text-sm w-10 text-right">{p}%</span><ChevronRight size={18} className="text-mute" /></Link></li>
    );
  };
  return (
    <div>
      <div className="flex justify-between items-center mb-3"><p className="text-sm text-mute">Chaque objectif relie jalons, projets et tâches.</p><Button icon={<Plus size={18} />} onClick={() => setOpen(true)}>Objectif</Button></div>
      {s.goals.length === 0 ? <Empty title="Aucun objectif" hint="Transformez votre vision en objectifs mesurables, avec des jalons et des tâches." action={<Button icon={<Plus size={18} />} onClick={() => setOpen(true)}>Créer un objectif</Button>} /> : <ul className="space-y-2">{active.map((g) => <Row key={g.id} g={g} />)}</ul>}
      {closed.length > 0 && <><SectionTitle>Clôturés</SectionTitle><ul className="space-y-2">{closed.map((g) => <Row key={g.id} g={g} />)}</ul></>}
      <FormModal open={open} title="Nouvel objectif" fields={goalFields()} initial={{ priority: '2', status: 'active', startDate: today }} onClose={() => setOpen(false)}
        onSubmit={(v) => { getDb().insert('goals', { ...v, priority: Number(v.priority) } as never); toast('Objectif créé'); setOpen(false); }} />
    </div>
  );
}

export function GoalDetail() {
  const { goalId } = useParams();
  const s = useSnapshot();
  const today = useToday();
  const nav = useNavigate();
  const del = useDeleter();
  const toast = useToast();
  const [edit, setEdit] = useState(false);
  const [msOpen, setMsOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const g = s.goals.find((x) => x.id === goalId);
  if (!g) return <Empty title="Objectif introuvable" action={<Button onClick={() => nav('/vision/objectifs')}>Retour</Button>} />;
  const p = goalProgress(g, s.milestones, s.tasks, s.projects);
  const milestones = s.milestones.filter((m) => m.goalId === g.id).sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  const projects = s.projects.filter((x) => x.goalId === g.id);
  const tasks = s.tasks.filter((t) => t.goalId === g.id);
  const history = s.history.filter((h) => h.entityId === g.id || milestones.some((m) => m.id === h.entityId)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  const stag = isGoalStagnant(g, s.milestones, s.tasks, s.projects, today, s.settings.stagnationDays);
  const last = goalLastActivity(g, s.milestones, s.tasks, s.projects);
  const vision = s.visionCards.find((v) => v.id === g.visionCardId || v.goalId === g.id);

  return (
    <div>
      <button onClick={() => nav('/vision/objectifs')} className="flex items-center gap-1 text-sm text-mute mb-3"><ArrowLeft size={16} />Objectifs</button>
      <Card accent>
        <div className="flex gap-2 items-start"><div className="grow"><div className="text-xs text-mute font-semibold">{g.domain} · priorité {PRIO.find((x) => x.value === String(g.priority))?.label.toLowerCase()}</div><h2 className="text-xl font-extrabold">{g.name}</h2></div>
          <IconButton label="Modifier l’objectif" onClick={() => setEdit(true)}><Pencil size={18} /></IconButton>
          <IconButton label="Supprimer l’objectif" onClick={async () => { if (await del('goals', g.id, g.name, 'Les jalons sont supprimés ; projets et tâches liés sont conservés.')) nav('/vision/objectifs'); }}><Trash2 size={18} /></IconButton></div>
        {g.description && <p className="text-sm text-mute mt-1">{g.description}</p>}
        {g.why && <p className="text-sm mt-2"><b>Pourquoi :</b> {g.why}</p>}
        <div className="mt-3 flex gap-2 flex-wrap"><Badge tone="brand">{STATUS.find((x) => x.value === g.status)?.label}</Badge>{g.targetDate && <Badge>{countdown(g.targetDate, today)}</Badge>}{stag && <Badge tone="warn">Stagnant depuis {diffDays(last, today)} j</Badge>}{vision && <Badge>Vision : {vision.title}</Badge>}</div>
        <div className="mt-3"><div className="flex justify-between text-sm mb-1"><span>Avancement{g.manualProgress !== undefined ? ' (manuel)' : ' (calculé)'}</span><b>{p} %</b></div><ProgressBar value={p} label="Avancement" /></div>
        {stag && <p className="text-sm text-warn mt-3">Aucune activité liée depuis {diffDays(last, today)} jours : ajoutez un jalon ou une tâche, ou révisez la priorité.</p>}
      </Card>

      <SectionTitle action={<Button small icon={<Plus size={16} />} onClick={() => setMsOpen(true)}>Jalon</Button>}>Jalons ({milestones.filter((m) => m.done).length}/{milestones.length})</SectionTitle>
      {milestones.length === 0 ? <p className="text-sm text-mute">Découpez l’objectif en étapes mesurables.</p> : (
        <ul className="space-y-2">{milestones.map((m) => (
          <li key={m.id} className="card-pad flex items-center gap-3"><input type="checkbox" aria-label={`Jalon « ${m.title} »`} className="w-5 h-5 accent-[rgb(var(--brand))]" checked={m.done} onChange={() => toggleMilestone(m.id)} />
            <div className="grow min-w-0"><div className={m.done ? 'line-through text-mute' : 'font-medium'}>{m.title}</div>{m.date && <div className="text-xs text-mute">{formatShort(m.date)}</div>}</div>
            <button aria-label={`Supprimer le jalon ${m.title}`} className="text-mute hover:text-bad p-2" onClick={() => del('milestones', m.id, m.title)}><Trash2 size={16} /></button></li>))}</ul>
      )}

      <SectionTitle action={<Link to="/plus/projets" className="text-sm text-brand font-semibold">Projets</Link>}>Projets associés ({projects.length})</SectionTitle>
      {projects.length === 0 ? <p className="text-sm text-mute">Aucun projet lié. Associez un projet à cet objectif depuis Plus → Projets.</p> : (
        <ul className="space-y-2">{projects.map((pr) => <li key={pr.id} className="card-pad"><div className="flex justify-between"><span className="font-medium">{pr.name}</span><Badge>{projectProgress(pr, s.tasks)} %</Badge></div></li>)}</ul>
      )}

      <SectionTitle action={<Button small icon={<Plus size={16} />} onClick={() => setTaskOpen(true)}>Tâche</Button>}>Tâches associées ({tasks.length})</SectionTitle>
      {tasks.length === 0 ? <p className="text-sm text-mute">Aucune tâche liée.</p> : <ul className="space-y-2">{tasks.map((t) => <TaskRow key={t.id} task={t} today={today} />)}</ul>}

      <SectionTitle>Historique</SectionTitle>
      {history.length === 0 ? <p className="text-sm text-mute">Aucun événement.</p> : <ul className="space-y-1">{history.map((h) => <li key={h.id} className="text-sm text-mute"><span className="text-ink">{formatShort(h.at.slice(0, 10))}</span> — {h.text}</li>)}</ul>}

      <FormModal open={edit} title="Modifier l’objectif" fields={goalFields()} initial={{ ...g, priority: String(g.priority) }} onClose={() => setEdit(false)}
        onSubmit={(v) => { getDb().update('goals', g.id, { ...v, priority: Number(v.priority) } as Partial<Goal>); toast('Objectif modifié'); setEdit(false); }} />
      <FormModal open={msOpen} title="Nouveau jalon" fields={[{ name: 'title', label: 'Jalon', type: 'text', required: true }, { name: 'date', label: 'Date prévue', type: 'date' }]} onClose={() => setMsOpen(false)}
        onSubmit={(v) => { getDb().insert('milestones', { ...v, goalId: g.id, done: false } as never); toast('Jalon ajouté'); setMsOpen(false); }} />
      <TaskForm open={taskOpen} defaults={{ goalId: g.id }} onClose={() => setTaskOpen(false)} />
    </div>
  );
}
