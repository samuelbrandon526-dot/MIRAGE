import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import type { CalendarEvent, Task } from '@/types';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Button, cx, Empty, IconButton, PageHeader, SubNav, Badge } from '@/components/common/ui';
import { addDays, addMonths, daysInRange, formatLong, formatMonth, isoWeekday, startOfMonth, startOfWeek, DAY_SHORT, parseDate, weekdayName } from '@/utils/date';
import { EVENT_CATEGORIES, eventsOn, sortTasks, weekDays } from '@/services/analytics/planning';
import { EventForm } from './EventForm';
import { TaskForm } from './TaskForm';
import { TaskRow } from './TaskRow';
import { useSettings } from '@/hooks/useDb';
import { useDeleter } from '@/app/providers/feedback';
import { Link } from 'react-router-dom';

type View = 'mois' | 'semaine' | 'jour' | 'emploi' | 'taches';
const VIEWS: { id: View; label: string }[] = [
  { id: 'mois', label: 'Mois' }, { id: 'semaine', label: 'Semaine' }, { id: 'jour', label: 'Jour' }, { id: 'emploi', label: 'Emploi du temps' }, { id: 'taches', label: 'Tâches' },
];

/** Planning : calendrier mensuel / hebdomadaire / journalier, emploi du temps scolaire et tâches triées par échéance et priorité. */
export function PlanningPage() {
  const { view: p } = useParams();
  const nav = useNavigate();
  const view: View = (VIEWS.find((v) => v.id === p)?.id ?? 'mois') as View;
  const today = useToday();
  const [cursor, setCursor] = useState(today);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | undefined>();
  const [formDate, setFormDate] = useState(today);
  const events = useTable('events');
  const exams = useTable('exams');
  const tds = useTable('tds');
  const projects = useTable('projects');
  const tasks = useTable('tasks');
  const { weekStart } = useSettings();
  const del = useDeleter();

  /** Événements + examens, devoirs, échéances de projet et tâches datées, tous affichés au calendrier. */
  const all = useMemo(() => {
    const synthetic: CalendarEvent[] = [
      ...exams.map((e) => ({ id: 'x-' + e.id, createdAt: '', updatedAt: '', title: e.title, date: e.date, startTime: e.time, category: 'exam' as const, color: EVENT_CATEGORIES.exam.color, location: e.room, description: e.description })),
      ...tds.filter((t) => t.dueDate && t.status !== 'submitted' && t.status !== 'corrected').map((t) => ({ id: 't-' + t.id, createdAt: '', updatedAt: '', title: `Rendre : ${t.topic}`, date: t.dueDate!, category: 'homework' as const, color: EVENT_CATEGORIES.homework.color })),
      ...projects.filter((pr) => pr.dueDate && pr.status !== 'done').map((pr) => ({ id: 'p-' + pr.id, createdAt: '', updatedAt: '', title: `Échéance : ${pr.name}`, date: pr.dueDate!, category: 'project' as const, color: EVENT_CATEGORIES.project.color })),
      ...tasks.filter((t) => t.dueDate && t.status !== 'done').map((t) => ({ id: 'k-' + t.id, createdAt: '', updatedAt: '', title: t.title, date: t.dueDate!, category: 'personal' as const, color: EVENT_CATEGORIES.personal.color })),
    ];
    return [...events, ...synthetic];
  }, [events, exams, tds, projects, tasks]);

  const openNew = (date: string) => { setEditing(undefined); setFormDate(date); setFormOpen(true); };
  const openEdit = (e: CalendarEvent) => { if (e.id.includes('-') && /^[xtpk]-/.test(e.id)) return; setEditing(e); setFormOpen(true); };
  const shift = (n: number) => setCursor((c) => (view === 'mois' ? addMonths(c, n) : view === 'semaine' ? addDays(c, 7 * n) : addDays(c, n)));

  return (
    <div>
      <PageHeader title="Planning" action={view !== 'taches' ? <Button icon={<Plus size={18} />} onClick={() => openNew(cursor)}>Événement</Button> : undefined} />
      <SubNav items={VIEWS} value={view} onChange={(v) => nav(v === 'mois' ? '/planning' : `/planning/${v}`)} />

      {(view === 'mois' || view === 'semaine' || view === 'jour') && (
        <div className="flex items-center justify-between mb-3">
          <IconButton label="Précédent" onClick={() => shift(-1)}><ChevronLeft /></IconButton>
          <button className="font-bold capitalize" onClick={() => setCursor(today)} title="Revenir à aujourd’hui">
            {view === 'mois' ? formatMonth(cursor) : view === 'semaine' ? `Semaine du ${startOfWeek(cursor, weekStart)}` : formatLong(cursor)}
          </button>
          <IconButton label="Suivant" onClick={() => shift(1)}><ChevronRight /></IconButton>
        </div>
      )}

      {view === 'mois' && <MonthView cursor={cursor} today={today} events={all} weekStart={weekStart} onPick={(d) => { setCursor(d); nav('/planning/jour'); }} />}
      {view === 'semaine' && <WeekView cursor={cursor} today={today} events={all} weekStart={weekStart} onPick={(d) => { setCursor(d); nav('/planning/jour'); }} />}
      {view === 'jour' && <DayView day={cursor} events={all} onEdit={openEdit} onAdd={() => openNew(cursor)} />}
      {view === 'emploi' && <Timetable events={events} onEdit={openEdit} onAdd={() => { setEditing(undefined); setFormDate(today); setFormOpen(true); }} />}
      {view === 'taches' && <TasksView today={today} />}

      <EventForm open={formOpen} event={editing} defaultDate={formDate} onClose={() => setFormOpen(false)}
        onDelete={async (e) => { if (await del('events', e.id, e.title)) setFormOpen(false); }} />
    </div>
  );
}

function MonthView({ cursor, today, events, weekStart, onPick }: { cursor: string; today: string; events: CalendarEvent[]; weekStart: 1 | 7; onPick: (d: string) => void }) {
  const first = startOfMonth(cursor);
  const gridStart = startOfWeek(first, weekStart);
  const days = daysInRange(gridStart, addDays(gridStart, 41)).slice(0, 42);
  const heads = weekStart === 1 ? DAY_SHORT : [DAY_SHORT[6], ...DAY_SHORT.slice(0, 6)];
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-7 text-center text-xs font-semibold text-mute border-b border-line">{heads.map((d) => <div key={d} className="py-2">{d}</div>)}</div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const ev = eventsOn(events, d);
          const inMonth = d.slice(0, 7) === first.slice(0, 7);
          return (
            <button key={d} onClick={() => onPick(d)} aria-label={`${formatLong(d)} : ${ev.length} événement(s)`}
              className={cx('h-14 sm:h-20 border-b border-r border-line p-1 text-left flex flex-col hover:bg-surface2 transition', !inMonth && 'opacity-40')}>
              <span className={cx('text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-[3px]', d === today && 'bg-brand text-white')}>{parseDate(d).getDate()}</span>
              <span className="flex flex-wrap gap-[2px] mt-auto">{ev.slice(0, 4).map((e) => <span key={e.id + d} className="w-1.5 h-1.5 rounded-[1px]" style={{ background: e.color }} />)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EventLine({ e, onEdit }: { e: CalendarEvent; onEdit?: (e: CalendarEvent) => void }) {
  const cat = EVENT_CATEGORIES[e.category];
  return (
    <li>
      <button onClick={() => onEdit?.(e)} className="w-full text-left flex gap-3 items-stretch card hover:border-brand transition">
        <span className="w-1.5 shrink-0" style={{ background: e.color }} />
        <span className="py-2 pr-3 min-w-0">
          <span className="block font-semibold truncate">{e.title}</span>
          <span className="block text-xs text-mute">{e.startTime ? `${e.startTime}${e.endTime ? ' – ' + e.endTime : ''} · ` : ''}{cat.label}{e.location ? ` · ${e.location}` : ''}</span>
        </span>
      </button>
    </li>
  );
}

function WeekView({ cursor, today, events, weekStart, onPick }: { cursor: string; today: string; events: CalendarEvent[]; weekStart: 1 | 7; onPick: (d: string) => void }) {
  const days = weekDays(startOfWeek(cursor, weekStart));
  return (
    <ul className="space-y-3">
      {days.map((d) => {
        const ev = eventsOn(events, d);
        return (
          <li key={d}>
            <button onClick={() => onPick(d)} className={cx('text-sm font-bold capitalize mb-1 flex items-center gap-2', d === today && 'text-brand')}>
              {weekdayName(d)} {parseDate(d).getDate()} {d === today && <Badge tone="brand">Aujourd’hui</Badge>}
            </button>
            {ev.length ? <ul className="space-y-2">{ev.map((e) => <EventLine key={e.id} e={e} />)}</ul> : <p className="text-xs text-mute pl-1">Rien de prévu</p>}
          </li>
        );
      })}
    </ul>
  );
}

function DayView({ day, events, onEdit, onAdd }: { day: string; events: CalendarEvent[]; onEdit: (e: CalendarEvent) => void; onAdd: () => void }) {
  const ev = eventsOn(events, day);
  return ev.length ? <ul className="space-y-2">{ev.map((e) => <EventLine key={e.id} e={e} onEdit={onEdit} />)}</ul>
    : <Empty title="Journée libre" hint="Aucun événement ce jour-là." action={<Button onClick={onAdd} icon={<Plus size={18} />}>Ajouter un événement</Button>} />;
}

/** Emploi du temps scolaire : cours et TP récurrents chaque semaine, regroupés par jour. */
function Timetable({ events, onEdit, onAdd }: { events: CalendarEvent[]; onEdit: (e: CalendarEvent) => void; onAdd: () => void }) {
  const weekly = events.filter((e) => e.recurrence === 'weekly' && (e.category === 'course' || e.category === 'tp'));
  const byDay = [1, 2, 3, 4, 5, 6, 7].map((wd) => ({ wd, list: weekly.filter((e) => isoWeekday(e.date) === wd).sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? '')) }));
  if (!weekly.length) return <Empty title="Aucun cours récurrent" hint="Créez un événement de catégorie « Cours » ou « Travaux pratiques » avec la répétition « Chaque semaine »." action={<Button icon={<Plus size={18} />} onClick={onAdd}>Ajouter un cours</Button>} />;
  return (
    <div className="space-y-3">
      {byDay.filter((d) => d.list.length).map(({ wd, list }) => (
        <div key={wd}><h3 className="text-sm font-bold capitalize mb-1">{weekdayName(addDays('2026-01-05', wd - 1))}</h3>
          <ul className="space-y-2">{list.map((e) => <EventLine key={e.id} e={e} onEdit={onEdit} />)}</ul></div>
      ))}
    </div>
  );
}

function TasksView({ today }: { today: string }) {
  const tasks = useTable('tasks');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Task | undefined>();
  const [showDone, setShowDone] = useState(false);
  const todo = sortTasks(tasks.filter((t) => t.status !== 'done'));
  const done = tasks.filter((t) => t.status === 'done').sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const groups: { label: string; list: Task[] }[] = [
    { label: 'En retard', list: todo.filter((t) => t.dueDate && t.dueDate < today) },
    { label: 'Aujourd’hui', list: todo.filter((t) => t.dueDate === today) },
    { label: 'Cette semaine', list: todo.filter((t) => t.dueDate && t.dueDate > today && t.dueDate <= addDays(today, 7)) },
    { label: 'Plus tard', list: todo.filter((t) => t.dueDate && t.dueDate > addDays(today, 7)) },
    { label: 'Sans échéance', list: todo.filter((t) => !t.dueDate) },
  ];
  return (
    <div>
      <div className="flex justify-between items-center mb-3"><p className="text-sm text-mute">Triées par échéance puis priorité.</p><Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Tâche</Button></div>
      {todo.length === 0 && <Empty title="Aucune tâche en cours" hint="Ajoutez vos tâches personnelles, devoirs et étapes de projet." />}
      {groups.filter((g) => g.list.length).map((g) => (
        <div key={g.label} className="mb-4"><h3 className={cx('section-title mb-2', g.label === 'En retard' && '!text-bad')}>{g.label} ({g.list.length})</h3>
          <ul className="space-y-2">{g.list.map((t) => <TaskRow key={t.id} task={t} today={today} onEdit={(x) => { setEditing(x); setOpen(true); }} />)}</ul></div>
      ))}
      {done.length > 0 && <button className="text-sm text-brand font-semibold" onClick={() => setShowDone(!showDone)}>{showDone ? 'Masquer' : 'Afficher'} les {done.length} tâche(s) terminée(s)</button>}
      {showDone && <ul className="space-y-2 mt-2">{done.slice(0, 50).map((t) => <TaskRow key={t.id} task={t} today={today} onEdit={(x) => { setEditing(x); setOpen(true); }} />)}</ul>}
      <TaskForm open={open} task={editing} onClose={() => setOpen(false)} />
      <Link to="/plus/focus" className="block text-center text-sm text-brand font-semibold mt-6">Lancer le Mode Focus sur une tâche →</Link>
    </div>
  );
}

