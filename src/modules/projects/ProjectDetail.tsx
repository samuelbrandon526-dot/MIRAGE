import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Project } from '@/types';
import { getDb } from '@/database/database';
import { uid } from '@/utils/id';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Card, Empty, IconButton, ProgressBar, SectionTitle } from '@/components/common/ui';
import { FormModal } from '@/components/forms/FormModal';
import { AttachmentList } from '@/components/common/Attachment';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { TaskForm } from '@/modules/planning/TaskForm';
import { TaskRow } from '@/modules/planning/TaskRow';
import { projectProgress } from '@/services/analytics/goals';
import { CATEGORIES, STATUSES, useProjectFields } from './ProjectsPage';
import { formatShort, dayOfIso } from '@/utils/date';

export function ProjectDetail() {
  const { projectId } = useParams();
  const s = useSnapshot();
  const today = useToday();
  const nav = useNavigate();
  const toast = useToast();
  const del = useDeleter();
  const fields = useProjectFields();
  const [edit, setEdit] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [editTask, setEditTask] = useState<import('@/types').Task | undefined>();
  const [step, setStep] = useState('');
  const [ms, setMs] = useState({ text: '', date: '' });
  const [res, setRes] = useState({ label: '', url: '' });
  const [review, setReview] = useState<string | null>(null);
  const p = s.projects.find((x) => x.id === projectId);
  if (!p) return <div><Link to="/plus/projets" className="text-brand">← Projets</Link><Empty title="Projet introuvable" /></div>;

  const upd = (patch: Partial<Project>) => getDb().update('projects', p.id, patch);
  const tasks = s.tasks.filter((t) => t.projectId === p.id).sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'));
  const history = s.history.filter((h) => h.entity === 'projects' && h.entityId === p.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 15);
  const notes = s.notes.filter((n) => n.links?.some((l) => l.type === 'project' && l.id === p.id));
  const goal = s.goals.find((g) => g.id === p.goalId);

  return (
    <div>
      <Link to="/plus/projets" className="inline-flex items-center gap-1 text-sm text-mute mb-3"><ArrowLeft size={16} />Projets</Link>
      <div className="flex items-start gap-2"><h1 className="text-xl font-bold grow break-words">{p.name}</h1>
        <IconButton label="Modifier le projet" onClick={() => setEdit(true)}><Pencil size={20} /></IconButton>
        <IconButton label="Supprimer le projet" onClick={async () => { if (await del('projects', p.id, p.name, 'Les tâches liées sont conservées mais détachées du projet.')) nav('/plus/projets'); }}><Trash2 size={20} /></IconButton></div>
      <div className="flex gap-2 flex-wrap text-xs items-center mb-2"><Badge tone="brand">{CATEGORIES.find((c) => c.value === p.category)?.label}</Badge><Badge>{STATUSES.find((x) => x.value === p.status)?.label}</Badge>
        {p.dueDate && <span className="text-mute">Échéance {formatShort(p.dueDate)}</span>}{goal && <Link className="text-brand" to={`/vision/objectifs/${goal.id}`}>Objectif : {goal.name}</Link>}</div>
      {p.description && <p className="text-sm mb-2 whitespace-pre-wrap">{p.description}</p>}
      <ProgressBar value={projectProgress(p, s.tasks)} label="Progression du projet" />
      <p className="text-xs text-mute mt-1">Calculée à partir des étapes et des tâches du projet.</p>

      <SectionTitle>Étapes ({p.steps.filter((x) => x.done).length}/{p.steps.length})</SectionTitle>
      <ul className="space-y-1">{p.steps.map((st) => (
        <li key={st.id} className="flex items-center gap-2 border border-line rounded-geo px-3 min-h-11">
          <input type="checkbox" className="w-5 h-5 accent-[rgb(var(--brand))]" aria-label={st.text} checked={st.done} onChange={() => upd({ steps: p.steps.map((x) => x.id === st.id ? { ...x, done: !x.done } : x) })} />
          <span className={'grow ' + (st.done ? 'line-through text-mute' : '')}>{st.text}</span>
          <button aria-label={`Supprimer l’étape ${st.text}`} className="text-mute hover:text-bad" onClick={() => upd({ steps: p.steps.filter((x) => x.id !== st.id) })}><X size={16} /></button></li>))}</ul>
      <form className="flex gap-2 mt-2" onSubmit={(e) => { e.preventDefault(); if (!step.trim()) return; upd({ steps: [...p.steps, { id: uid(), text: step.trim(), done: false }] }); setStep(''); }}>
        <input className="input" aria-label="Nouvelle étape" placeholder="Nouvelle étape" value={step} onChange={(e) => setStep(e.target.value)} /><Button type="submit" variant="soft" icon={<Plus size={16} />}>Ajouter</Button></form>

      <SectionTitle>Jalons</SectionTitle>
      <ul className="space-y-1">{p.milestones.map((m) => (
        <li key={m.id} className="flex items-center gap-2 border border-line rounded-geo px-3 min-h-11">
          <input type="checkbox" className="w-5 h-5 accent-[rgb(var(--brand))]" aria-label={m.text} checked={m.done} onChange={() => upd({ milestones: p.milestones.map((x) => x.id === m.id ? { ...x, done: !x.done } : x) })} />
          <span className={'grow ' + (m.done ? 'line-through text-mute' : '')}>{m.text}{m.date && <span className="text-xs text-mute"> · {formatShort(m.date)}</span>}</span>
          <button aria-label={`Supprimer le jalon ${m.text}`} className="text-mute hover:text-bad" onClick={() => upd({ milestones: p.milestones.filter((x) => x.id !== m.id) })}><X size={16} /></button></li>))}</ul>
      <form className="flex gap-2 mt-2 flex-wrap" onSubmit={(e) => { e.preventDefault(); if (!ms.text.trim()) return; upd({ milestones: [...p.milestones, { id: uid(), text: ms.text.trim(), date: ms.date || undefined, done: false }] }); setMs({ text: '', date: '' }); }}>
        <input className="input grow min-w-[10rem]" aria-label="Nouveau jalon" placeholder="Nouveau jalon" value={ms.text} onChange={(e) => setMs({ ...ms, text: e.target.value })} />
        <input className="input w-auto" type="date" aria-label="Date du jalon" value={ms.date} onChange={(e) => setMs({ ...ms, date: e.target.value })} /><Button type="submit" variant="soft" icon={<Plus size={16} />}>Ajouter</Button></form>

      <SectionTitle action={<Button small variant="soft" icon={<Plus size={14} />} onClick={() => { setEditTask(undefined); setTaskOpen(true); }}>Tâche</Button>}>Tâches ({tasks.filter((t) => t.status === 'done').length}/{tasks.length})</SectionTitle>
      {tasks.length === 0 ? <p className="text-sm text-mute">Aucune tâche liée.</p> : <ul className="space-y-2">{tasks.map((t) => <TaskRow key={t.id} task={t} today={today} onEdit={(x) => { setEditTask(x); setTaskOpen(true); }} />)}</ul>}
      <TaskForm open={taskOpen} task={editTask} defaults={{ projectId: p.id, goalId: p.goalId }} onClose={() => setTaskOpen(false)} />

      <SectionTitle>Ressources</SectionTitle>
      <ul className="space-y-1">{p.resources.map((r) => (
        <li key={r.id} className="flex items-center gap-2 border border-line rounded-geo px-3 min-h-11"><span className="grow truncate">{r.label}</span>
          {r.url && <a href={r.url} target="_blank" rel="noreferrer noopener" aria-label={`Ouvrir ${r.label}`} className="text-brand"><ExternalLink size={16} /></a>}
          <button aria-label={`Supprimer la ressource ${r.label}`} className="text-mute hover:text-bad" onClick={() => upd({ resources: p.resources.filter((x) => x.id !== r.id) })}><X size={16} /></button></li>))}</ul>
      <form className="flex gap-2 mt-2 flex-wrap" onSubmit={(e) => { e.preventDefault(); if (!res.label.trim()) return; upd({ resources: [...p.resources, { id: uid(), label: res.label.trim(), url: res.url.trim() || undefined }] }); setRes({ label: '', url: '' }); }}>
        <input className="input grow min-w-[8rem]" aria-label="Nom de la ressource" placeholder="Ressource" value={res.label} onChange={(e) => setRes({ ...res, label: e.target.value })} />
        <input className="input grow min-w-[8rem]" type="url" aria-label="Lien (facultatif)" placeholder="https://… (facultatif)" value={res.url} onChange={(e) => setRes({ ...res, url: e.target.value })} /><Button type="submit" variant="soft" icon={<Plus size={16} />}>Ajouter</Button></form>

      {(p.attachmentIds?.length ?? 0) > 0 && <><SectionTitle>Documents</SectionTitle><AttachmentList ids={p.attachmentIds ?? []} /></>}
      {notes.length > 0 && <><SectionTitle>Notes liées</SectionTitle><ul>{notes.map((n) => <li key={n.id}><Link className="text-brand" to={`/plus/notes/${n.id}`}>{n.title}</Link></li>)}</ul></>}

      <SectionTitle>Bilan final</SectionTitle>
      <Card>{p.finalReview ? <p className="whitespace-pre-wrap text-sm">{p.finalReview}</p> : <p className="text-sm text-mute">À rédiger à la fin du projet : résultats, difficultés, leçons.</p>}
        <Button small variant="outline" className="mt-2" onClick={() => setReview(p.finalReview ?? '')}>{p.finalReview ? 'Modifier le bilan' : 'Rédiger le bilan'}</Button></Card>

      <SectionTitle>Historique</SectionTitle>
      {history.length === 0 ? <p className="text-sm text-mute">Aucun événement.</p> : <ul className="text-sm space-y-1">{history.map((h) => <li key={h.id}><span className="text-mute">{formatShort(dayOfIso(h.at))}</span> — {h.text}</li>)}</ul>}

      <FormModal open={edit} title="Modifier le projet" fields={fields} initial={{ ...p }} onClose={() => setEdit(false)}
        onSubmit={(v) => { upd({ ...v, goalId: v.goalId || undefined } as Partial<Project>); toast('Projet enregistré'); setEdit(false); }} />
      <FormModal open={review !== null} title="Bilan final" fields={[{ name: 'finalReview', label: 'Bilan', type: 'textarea' }]} initial={{ finalReview: review ?? '' }} onClose={() => setReview(null)}
        onSubmit={(v) => { upd({ finalReview: v.finalReview }); toast('Bilan enregistré'); setReview(null); }} />
    </div>
  );
}
