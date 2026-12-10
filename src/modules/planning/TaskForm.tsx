import { useMemo } from 'react';
import type { Task } from '@/types';
import { FormModal, type FieldDef, type Values } from '@/components/forms/FormModal';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useDeleter, useToast } from '@/app/providers/feedback';

/** Formulaire de création / modification de tâche, réutilisé dans tout MIRAGE. */
export function TaskForm({ open, task, defaults, onClose }: { open: boolean; task?: Task; defaults?: Partial<Task>; onClose: () => void }) {
  const toast = useToast();
  const del = useDeleter();
  const projects = useTable('projects');
  const goals = useTable('goals');
  const subjects = useTable('subjects');
  const milestones = useTable('milestones');

  const fields: FieldDef[] = useMemo(() => [
    { name: 'title', label: 'Titre', type: 'text', required: true, placeholder: 'Ex. : Terminer le TD 3' },
    { name: 'dueDate', label: 'Échéance', type: 'date', half: true },
    { name: 'priority', label: 'Priorité', type: 'select', required: true, half: true, options: [{ value: '1', label: 'Haute' }, { value: '2', label: 'Moyenne' }, { value: '3', label: 'Basse' }] },
    { name: 'notes', label: 'Notes', type: 'textarea' },
    { name: 'projectId', label: 'Projet', type: 'select', half: true, options: projects.map((p) => ({ value: p.id, label: p.name })) },
    { name: 'goalId', label: 'Objectif', type: 'select', half: true, options: goals.map((g) => ({ value: g.id, label: g.name })) },
    { name: 'milestoneId', label: 'Jalon', type: 'select', half: true, options: milestones.map((m) => ({ value: m.id, label: m.title })) },
    { name: 'subjectId', label: 'Matière', type: 'select', half: true, options: subjects.map((s) => ({ value: s.id, label: s.name })) },
    { name: 'reminder', label: 'Rappel', type: 'checkbox', placeholder: 'Me rappeler le jour de l’échéance (8 h)' },
  ], [projects, goals, subjects, milestones]);

  const initial: Values = { priority: '2', ...defaults, ...(task ?? {}), ...(task ? { priority: String(task.priority) } : defaults?.priority ? { priority: String(defaults.priority) } : {}) };

  return (
    <FormModal open={open} title={task ? 'Modifier la tâche' : 'Nouvelle tâche'} fields={fields} initial={initial} onClose={onClose}
      extraActions={task ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('tasks', task.id, task.title)) onClose(); }}>Supprimer</button> : undefined}
      onSubmit={(v) => {
        const data = { ...v, priority: Number(v.priority) as 1 | 2 | 3 };
        const db = getDb();
        if (task) db.update('tasks', task.id, data as Partial<Task>);
        else db.insert('tasks', { status: 'todo', ...data } as never);
        toast(task ? 'Tâche modifiée' : 'Tâche créée');
        onClose();
      }} />
  );
}
