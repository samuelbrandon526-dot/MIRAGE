import type { CalendarEvent } from '@/types';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToast } from '@/app/providers/feedback';
import { EVENT_CATEGORIES } from '@/services/analytics/planning';
import { minutesOfTime } from '@/utils/date';

export function EventForm({ open, event, defaultDate, onClose, onDelete }: { open: boolean; event?: CalendarEvent; defaultDate?: string; onClose: () => void; onDelete?: (e: CalendarEvent) => void }) {
  const toast = useToast();
  const subjects = useTable('subjects');
  const fields: FieldDef[] = [
    { name: 'title', label: 'Titre', type: 'text', required: true },
    { name: 'category', label: 'Catégorie', type: 'select', required: true, half: true, options: Object.entries(EVENT_CATEGORIES).map(([value, c]) => ({ value, label: c.label })) },
    { name: 'date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'startTime', label: 'Début', type: 'time', half: true },
    { name: 'endTime', label: 'Fin', type: 'time', half: true },
    { name: 'recurrence', label: 'Répétition', type: 'select', required: true, half: true, options: [{ value: 'none', label: 'Aucune' }, { value: 'weekly', label: 'Chaque semaine' }] },
    { name: 'until', label: 'Jusqu’au', type: 'date', half: true, showIf: (v) => v.recurrence === 'weekly', hint: 'Facultatif' },
    { name: 'subjectId', label: 'Matière', type: 'select', half: true, options: subjects.map((s) => ({ value: s.id, label: s.name })) },
    { name: 'location', label: 'Lieu / salle', type: 'text', half: true },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'color', label: 'Couleur', type: 'color' },
    { name: 'reminderMinutes', label: 'Rappel (minutes avant le début)', type: 'select', hint: 'Notification Android à l’heure du rappel.', options: [{ value: '0', label: 'À l’heure de début' }, { value: '10', label: '10 minutes avant' }, { value: '30', label: '30 minutes avant' }, { value: '60', label: '1 heure avant' }, { value: '1440', label: 'La veille' }] },
  ];
  const initial = { category: 'course', recurrence: 'none', color: EVENT_CATEGORIES.course.color, date: defaultDate, ...(event ?? {}), reminderMinutes: event?.reminderMinutes !== undefined ? String(event.reminderMinutes) : undefined };
  return (
    <FormModal open={open} title={event ? 'Modifier l’événement' : 'Nouvel événement'} fields={fields} initial={initial} onClose={onClose}
      validate={(v) => (v.startTime && v.endTime && minutesOfTime(v.endTime) <= minutesOfTime(v.startTime) ? 'L’heure de fin doit être après l’heure de début.' : v.until && v.until < v.date ? 'La date de fin de répétition doit suivre la date de début.' : null)}
      extraActions={event && onDelete ? <button type="button" className="btn text-bad mr-auto" onClick={() => onDelete(event)}>Supprimer</button> : undefined}
      onSubmit={(v) => {
        const data = { ...v, reminderMinutes: v.reminderMinutes === undefined ? undefined : Number(v.reminderMinutes) };
        if (event) getDb().update('events', event.id, data as Partial<CalendarEvent>);
        else getDb().insert('events', data as never);
        toast(event ? 'Événement modifié' : 'Événement créé');
        onClose();
      }} />
  );
}
