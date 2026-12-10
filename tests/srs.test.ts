import { describe, expect, it } from 'vitest';
import { INTERVALS, dueStatus, masteryOf, newSrs, previewIntervals, schedule } from '@/services/analytics/srs';

const TODAY = '2026-03-10';

describe('répétition espacée', () => {
  it('expose les intervalles J+1, J+3, J+7, J+14, J+30, J+60, J+120', () => {
    expect([...INTERVALS]).toEqual([1, 3, 7, 14, 30, 60, 120]);
  });

  it('programme la première révision à J+1', () => {
    expect(newSrs(TODAY).due).toBe('2026-03-11');
  });

  it('une révision « moyen » fait avancer le cycle d’un cran', () => {
    let s = schedule(undefined, 'medium', TODAY);
    expect(s.state.stage).toBe(1);
    expect(s.intervalDays).toBe(1);
    s = schedule(s.state, 'medium', TODAY);
    expect(s.state.stage).toBe(2);
    expect(s.intervalDays).toBe(3);
    s = schedule(s.state, 'medium', TODAY);
    expect(s.intervalDays).toBe(7);
  });

  it('« facile » avance de deux crans, plus vite que « moyen »', () => {
    const e = schedule({ stage: 1, ease: 1, reps: 1, lapses: 0 }, 'easy', TODAY);
    const m = schedule({ stage: 1, ease: 1, reps: 1, lapses: 0 }, 'medium', TODAY);
    expect(e.state.stage).toBe(3);
    expect(e.intervalDays).toBeGreaterThan(m.intervalDays);
  });

  it('« difficile » n’avance pas et raccourcit l’intervalle', () => {
    const r = schedule({ stage: 4, ease: 1, reps: 4, lapses: 0 }, 'hard', TODAY);
    expect(r.state.stage).toBe(4);
    expect(r.intervalDays).toBeLessThan(INTERVALS[3]);
  });

  it('une notion oubliée est reprogrammée à J+1 et recule dans le cycle', () => {
    const r = schedule({ stage: 5, ease: 1.2, reps: 5, lapses: 0 }, 'forgot', TODAY);
    expect(r.intervalDays).toBe(1);
    expect(r.state.due).toBe('2026-03-11');
    expect(r.state.stage).toBe(2);
    expect(r.state.lapses).toBe(1);
    expect(r.state.ease).toBeLessThan(1.2);
  });

  it('le cycle plafonne à J+120 et le facteur d’aisance reste borné', () => {
    let st = { stage: 7, ease: 1, reps: 9, lapses: 0 };
    for (let i = 0; i < 20; i++) st = schedule(st, 'easy', TODAY).state as typeof st;
    expect(st.stage).toBe(7);
    expect(st.ease).toBeLessThanOrEqual(1.6);
    let low = { stage: 1, ease: 1, reps: 1, lapses: 0 };
    for (let i = 0; i < 20; i++) low = schedule(low, 'forgot', TODAY).state as typeof low;
    expect(low.ease).toBeGreaterThanOrEqual(0.8);
  });

  it('classe correctement les révisions en retard / du jour / à venir', () => {
    expect(dueStatus({ due: '2026-03-09' }, TODAY)).toBe('overdue');
    expect(dueStatus({ due: TODAY }, TODAY)).toBe('today');
    expect(dueStatus({ due: '2026-03-12' }, TODAY)).toBe('upcoming');
    expect(dueStatus(undefined, TODAY)).toBe('none');
  });

  it('calcule la maîtrise et la prévisualisation des intervalles', () => {
    expect(masteryOf({ stage: 7, reps: 3 })).toBe(100);
    expect(masteryOf(undefined)).toBe(0);
    const p = previewIntervals({ stage: 2, ease: 1, reps: 2, lapses: 0 }, TODAY);
    expect(p.forgot).toBe(1);
    expect(p.easy).toBeGreaterThan(p.medium);
  });
});
