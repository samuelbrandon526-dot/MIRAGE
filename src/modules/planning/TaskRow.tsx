import { Check, Pencil } from 'lucide-react';
import type { Task } from '@/types';
import { cx } from '@/components/common/ui';
import { setTaskStatus } from '@/services/actions';
import { relativeDay } from '@/utils/date';

const PRIO = { 1: 'bg-bad', 2: 'bg-warn', 3: 'bg-mute' } as const;

export function TaskRow({ task, today, onEdit }: { task: Task; today: string; onEdit?: (t: Task) => void }) {
  const done = task.status === 'done';
  const late = !done && !!task.dueDate && task.dueDate < today;
  return (
    <li className="flex items-center gap-1 border border-line bg-surface rounded-geo">
      <button type="button" role="checkbox" aria-checked={done} aria-label={done ? `Rouvrir « ${task.title} »` : `Terminer « ${task.title} »`}
        onClick={() => setTaskStatus(task, done ? 'todo' : 'done')} className="w-11 h-12 flex items-center justify-center shrink-0">
        <span className={cx('w-6 h-6 rounded-[3px] border-2 flex items-center justify-center transition', done ? 'bg-brand border-brand text-white' : 'border-mute')}>{done && <Check size={16} strokeWidth={3} />}</span>
      </button>
      <div className="min-w-0 grow py-2">
        <div className={cx('font-medium truncate', done && 'line-through text-mute')}>{task.title}</div>
        <div className="flex items-center gap-2 text-xs text-mute">
          <span className={cx('w-2 h-2 rounded-[1px]', PRIO[task.priority])} title={`Priorité ${task.priority}`} />
          {task.dueDate ? <span className={cx(late && 'text-bad font-semibold')}>{relativeDay(task.dueDate, today)}</span> : <span>Sans échéance</span>}
        </div>
      </div>
      {onEdit && <button type="button" aria-label={`Modifier « ${task.title} »`} onClick={() => onEdit(task)} className="w-11 h-12 flex items-center justify-center text-mute hover:text-ink"><Pencil size={16} /></button>}
    </li>
  );
}
