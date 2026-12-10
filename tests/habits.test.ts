import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '@/types';
import { habitStats, isAbandoned, isScheduled } from '@/services/analytics/habits';
import { addDays } from '@/utils/date';
import { base } from './helpers';

const TODAY = '2026-03-10'; // mardi
const habit = (over: Partial<Habit> = {}): Habit => ({ ...base, id: 'h1', name: 'Lire', frequency: 'daily', startDate: '2026-02-01', ...over });
const log = (date: string): HabitLog => ({ ...base, id: 'l' + date, habitId: 'h1', date, status: 'done' });
const logs = (...offsets: number[]) => offsets.map((o) => log(addDays(TODAY, o)));

describe('habitudes', () => {
  it('respecte la fréquence (quotidienne, jours ouvrés, jours choisis)', () => {
    expect(isScheduled(habit(), '2026-03-08')).toBe(true); // dimanche
    expect(isScheduled(habit({ frequency: 'weekdays' }), '2026-03-08')).toBe(false);
    expect(isScheduled(habit({ frequency: 'days', days: [2] }), TODAY)).toBe(true); // mardi
    expect(isScheduled(habit({ frequency: 'days', days: [2] }), '2026-03-11')).toBe(false);
    expect(isScheduled(habit({ startDate: '2026-03-11' }), TODAY)).toBe(false);
  });

  it('compte la chaîne de jours consécutifs', () => {
    const st = habitStats(habit(), logs(0, -1, -2), TODAY);
    expect(st.current).toBe(3);
    expect(st.doneToday).toBe(true);
  });

  it('ne casse pas la chaîne tant que le jour courant n’est pas terminé', () => {
    const st = habitStats(habit(), logs(-1, -2, -3), TODAY);
    expect(st.current).toBe(3);
    expect(st.doneToday).toBe(false);
  });

  it('conserve le record après une rupture', () => {
    const st = habitStats(habit(), logs(0, -1, -5, -6, -7, -8, -9), TODAY);
    expect(st.current).toBe(2);
    expect(st.best).toBe(5);
  });

  it('applique la règle « ne jamais rater deux fois »', () => {
    // hier raté, avant-hier fait, aujourd'hui pas encore fait → à risque
    let st = habitStats(habit(), logs(-2, -3), TODAY);
    expect(st.atRisk).toBe(true);
    expect(st.broken).toBe(false);
    // hier et avant-hier ratés → chaîne brisée
    st = habitStats(habit(), logs(-3, -4), TODAY);
    expect(st.broken).toBe(true);
    // faite aujourd'hui → plus à risque
    st = habitStats(habit(), logs(0, -2, -3), TODAY);
    expect(st.atRisk).toBe(false);
  });

  it('ignore les jours non prévus dans la chaîne', () => {
    const h = habit({ frequency: 'weekdays' });
    // mardi 10, lundi 9, vendredi 6 (week-end ignoré)
    const st = habitStats(h, [log('2026-03-10'), log('2026-03-09'), log('2026-03-06')], TODAY);
    expect(st.current).toBe(3);
  });

  it('détecte une habitude abandonnée', () => {
    expect(isAbandoned(habit(), logs(-20), TODAY)).toBe(true);
    expect(isAbandoned(habit(), logs(-3), TODAY)).toBe(false);
    expect(isAbandoned(habit({ startDate: addDays(TODAY, -3) }), [], TODAY)).toBe(false);
  });
});
