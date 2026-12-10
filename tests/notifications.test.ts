import { describe, expect, it } from 'vitest';
import { buildNotificationPlan, isOnVacation } from '@/services/notifications/plan';
import { DEFAULT_SETTINGS } from '@/database/repositories';
import { base, snap } from './helpers';

const NOW = new Date(2026, 2, 10, 6, 0, 0); // 10 mars 2026, 06:00 local
const enabled = { ...DEFAULT_SETTINGS, notifEnabled: true, dailyTime: '07:30' };

describe('plan de notifications', () => {
  it('ne programme rien si les notifications sont désactivées', () => {
    expect(buildNotificationPlan(snap(), NOW)).toEqual([]);
  });

  it('programme le rappel quotidien à l’heure configurée sur 30 jours', () => {
    const plan = buildNotificationPlan(snap({ settings: enabled }), NOW);
    const daily = plan.filter((p) => p.kind === 'daily');
    expect(daily.length).toBe(31);
    expect(daily[0].at.getHours()).toBe(7);
    expect(daily[0].at.getMinutes()).toBe(30);
  });

  it('programme les alertes d’examen à J-7, J-3 et J-1', () => {
    const s = snap({ settings: enabled, exams: [{ ...base, id: 'x', title: 'Partiel maths', date: '2026-03-20', type: 'partiel' }] });
    const ex = buildNotificationPlan(s, NOW).filter((p) => p.kind === 'exam');
    const days = ex.map((p) => p.at.getDate());
    expect(days).toEqual([13, 17, 19, 20]); // J-7, J-3, J-1, jour J
    expect(ex[0].title).toContain('7 jours');
    expect(ex[2].title).toContain('demain');
  });

  it('ignore les rappels dont l’heure est passée', () => {
    const s = snap({ settings: enabled, exams: [{ ...base, id: 'x', title: 'P', date: '2026-03-12', type: 'partiel' }] });
    const ex = buildNotificationPlan(s, NOW).filter((p) => p.kind === 'exam');
    expect(ex.map((p) => p.at.getDate())).toEqual([9, 11, 12].filter((d) => d >= 10)); // J-3 (9) est passé
  });

  it('met en pause tous les rappels pendant les vacances', () => {
    const s = snap({
      settings: { ...enabled, vacationStart: '2026-03-12', vacationEnd: '2026-03-16' },
      tds: [{ ...base, id: 'td', subjectId: 's', topic: 'TD', dueDate: '2026-03-14', status: 'todo' }],
    });
    const plan = buildNotificationPlan(s, NOW);
    expect(plan.some((p) => p.at.getDate() >= 12 && p.at.getDate() <= 16 && p.at.getMonth() === 2)).toBe(false);
    expect(plan.some((p) => p.at.getDate() === 17)).toBe(true);
    expect(isOnVacation('2026-03-14', '2026-03-12', '2026-03-16')).toBe(true);
    expect(isOnVacation('2026-03-17', '2026-03-12', '2026-03-16')).toBe(false);
  });

  it('rappelle les devoirs la veille et le jour même, sauf s’ils sont rendus', () => {
    const td = { ...base, id: 'td', subjectId: 's', topic: 'TD 3', dueDate: '2026-03-14', status: 'todo' as const };
    const plan = (t: typeof td | (Omit<typeof td, 'status'> & { status: 'submitted' })) => buildNotificationPlan(snap({ settings: enabled, tds: [t as never] }), NOW).filter((p) => p.kind === 'homework');
    expect(plan(td)).toHaveLength(2);
    expect(plan({ ...td, status: 'submitted' })).toHaveLength(0);
  });

  it('respecte les interrupteurs par catégorie et utilise des identifiants stables et uniques', () => {
    const s = snap({
      settings: { ...enabled, notifExams: false },
      exams: [{ ...base, id: 'x', title: 'P', date: '2026-03-20', type: 'partiel' }],
    });
    const plan = buildNotificationPlan(s, NOW);
    expect(plan.some((p) => p.kind === 'exam')).toBe(false);
    expect(new Set(plan.map((p) => p.id)).size).toBe(plan.length);
    expect(buildNotificationPlan(s, NOW).map((p) => p.id)).toEqual(plan.map((p) => p.id));
  });

  it('programme un rappel d’événement avant l’heure de début', () => {
    const s = snap({ settings: enabled, events: [{ ...base, id: 'e', title: 'RDV', date: '2026-03-11', startTime: '15:00', category: 'appointment', color: '#000', reminderMinutes: 30 }] });
    const ev = buildNotificationPlan(s, NOW).filter((p) => p.kind === 'event');
    expect(ev).toHaveLength(1);
    expect(ev[0].at.getHours()).toBe(14);
    expect(ev[0].at.getMinutes()).toBe(30);
  });
});
