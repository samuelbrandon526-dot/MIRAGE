import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Columns3, List, Plus } from 'lucide-react';
import type { Project, ProjectCategory, ProjectStatus } from '@/types';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Empty, PageHeader, ProgressBar } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { useToast } from '@/app/providers/feedback';
import { projectProgress, projectLastActivity } from '@/services/analytics/goals';
import { formatShort } from '@/utils/date';

export const CATEGORIES: { value: ProjectCategory; label: string }[] = [{ value: 'technique', label: 'Technique' }, { value: 'academique', label: 'Académique' }, { value: 'personnel', label: 'Personnel' }, { value: 'entrepreneurial', label: 'Entrepreneurial' }];
export const STATUSES: { value: ProjectStatus; label: string }[] = [{ value: 'idea', label: 'Idée' }, { value: 'todo', label: 'À faire' }, { value: 'doing', label: 'En cours' }, { value: 'blocked', label: 'Bloqué' }, { value: 'done', label: 'Terminé' }];

export function useProjectFields(): FieldDef[] {
  const s = useSnapshot();
  return [
    { name: 'name', label: 'Nom du projet', type: 'text', required: true },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'category', label: 'Catégorie', type: 'select', required: true, half: true, options: CATEGORIES },
    { name: 'status', label: 'Statut', type: 'select', required: true, half: true, options: STATUSES },
    { name: 'goalId', label: 'Objectif associé', type: 'select', options: [{ value: '', label: '— Aucun —' }, ...s.goals.map((g) => ({ value: g.id, label: g.name }))] },
    { name: 'startDate', label: 'Début', type: 'date', half: true },
    { name: 'dueDate', label: 'Échéance', type: 'date', half: true },
    { name: 'attachmentIds', label: 'Documents', type: 'files' },
  ];
}

export function ProjectsPage() {
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const fields = useProjectFields();
  const [view, setView] = useState<'kanban' | 'liste'>(() => { try { return (localStorage.getItem('mirage.projView') as 'kanban' | 'liste') || 'kanban'; } catch { return 'kanban'; } });
  const [open, setOpen] = useState(false);
  const setV = (v: 'kanban' | 'liste') => { setView(v); try { localStorage.setItem('mirage.projView', v); } catch { /* préférence facultative */ } };

  const card = (p: Project) => {
    const pr = projectProgress(p, s.tasks);
    const late = p.dueDate && p.dueDate < today && p.status !== 'done';
    return (
      <div key={p.id} className="card-pad">
        <Link to={`/plus/projets/${p.id}`} className="font-semibold block hover:text-brand">{p.name}</Link>
        <div className="text-xs text-mute flex gap-2 flex-wrap mt-1"><Badge tone="brand">{CATEGORIES.find((c) => c.value === p.category)?.label}</Badge>{p.dueDate && <span className={late ? 'text-bad font-semibold' : ''}>{formatShort(p.dueDate)}</span>}</div>
        <div className="mt-2"><ProgressBar value={pr} label={`Progression de ${p.name}`} /></div>
        <label className="sr-only" htmlFor={`st-${p.id}`}>Statut de {p.name}</label>
        <select id={`st-${p.id}`} className="input mt-2 h-9 text-sm" value={p.status} onChange={(e) => { getDb().update('projects', p.id, { status: e.target.value as ProjectStatus }); toast('Statut mis à jour'); }}>{STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select>
      </div>
    );
  };

  return (
    <div>
      <PageHeader title="Projets" action={<Button icon={<Plus size={18} />} onClick={() => setOpen(true)}>Projet</Button>} />
      <div className="flex gap-1 mb-4" role="group" aria-label="Vue">
        <button aria-pressed={view === 'kanban'} onClick={() => setV('kanban')} className={'chip h-9 ' + (view === 'kanban' ? 'bg-brand text-white' : '')}><Columns3 size={14} /> Kanban</button>
        <button aria-pressed={view === 'liste'} onClick={() => setV('liste')} className={'chip h-9 ' + (view === 'liste' ? 'bg-brand text-white' : '')}><List size={14} /> Liste</button>
      </div>
      {s.projects.length === 0 ? <Empty title="Aucun projet" hint="Créez un projet, rattachez-le à un objectif et découpez-le en étapes et tâches." /> : view === 'kanban' ? (
        <div className="flex gap-3 overflow-x-auto -mx-4 px-4 scroll-px-4 pb-3 snap-x">
          {STATUSES.map((col) => { const items = s.projects.filter((p) => p.status === col.value); return (
            <section key={col.value} aria-label={col.label} className="snap-start shrink-0 w-[78%] sm:w-64 bg-surface2 rounded-geo p-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-mute px-1 py-2">{col.label} · {items.length}</h2>
              <div className="space-y-2">{items.length ? items.map(card) : <p className="text-xs text-mute px-1 pb-2">Vide</p>}</div></section>); })}
        </div>
      ) : (
        <ul className="space-y-2">{[...s.projects].sort((a, b) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9')).map((p) => (
          <li key={p.id}><Link to={`/plus/projets/${p.id}`} className="card-pad block hover:border-brand transition"><div className="flex justify-between gap-2"><span className="font-semibold">{p.name}</span><Badge>{STATUSES.find((x) => x.value === p.status)?.label}</Badge></div>
            <div className="text-xs text-mute">{CATEGORIES.find((c) => c.value === p.category)?.label}{p.dueDate ? ` · échéance ${formatShort(p.dueDate)}` : ''} · activité {formatShort(projectLastActivity(p, s.tasks))}</div>
            <div className="mt-2"><ProgressBar value={projectProgress(p, s.tasks)} /></div></Link></li>))}</ul>
      )}
      <FormModal open={open} title="Nouveau projet" fields={fields} initial={{ category: 'personnel', status: 'todo', attachmentIds: [] }} onClose={() => setOpen(false)}
        onSubmit={(v) => { getDb().insert('projects', { ...v, goalId: v.goalId || undefined, steps: [], milestones: [], resources: [] } as never); toast('Projet créé'); setOpen(false); }} />
    </div>
  );
}
