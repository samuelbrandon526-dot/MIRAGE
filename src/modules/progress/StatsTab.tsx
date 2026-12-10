import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Card, SectionTitle, Stat } from '@/components/common/ui';
import { BarChart, Heatmap } from '@/components/charts/charts';
import { computeStats, lastNDays, monthlyProgress } from '@/services/analytics/stats';
import { activityByDay } from '@/services/analytics/insights';
import { lastMonths } from '@/services/analytics/finance';
import { monthName } from '@/utils/date';

export function StatsTab() {
  const s = useSnapshot();
  const today = useToday();
  const st = computeStats(s);
  const months = lastMonths(today.slice(0, 7), 6);
  const monthly = monthlyProgress(s, months);
  const label = (m: string) => monthName(Number(m.slice(5, 7)) - 1).slice(0, 3);
  const days = lastNDays(today, 56);
  const act = activityByDay(s, days[0], today);
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Stat label="Révisions réalisées" value={st.revisions} />
        <Stat label="Chapitres maîtrisés" value={st.chaptersMastered} hint="Au moins J+30 atteint" />
        <Stat label="Livres terminés" value={st.booksFinished} />
        <Stat label="Pages lues" value={st.pagesRead} />
        <Stat label="Projets achevés" value={st.projectsDone} />
        <Stat label="Compétences développées" value={st.skillsDeveloped} hint="Niveau supérieur à 0" />
        <Stat label="Habitudes accomplies" value={st.habitsDone} />
        <Stat label="Tâches terminées" value={st.tasksDone} />
        <Stat label="Objectifs atteints" value={st.goalsDone} />
      </div>
      <SectionTitle>Activité des 8 dernières semaines</SectionTitle>
      <Card><Heatmap days={days} values={act} /><p className="text-xs text-mute mt-2">Un carré par jour : révisions, tâches terminées, habitudes, lecture, focus.</p></Card>
      <SectionTitle>Progression mensuelle</SectionTitle>
      <div className="space-y-3">
        <Card><div className="text-sm font-semibold mb-1">Révisions</div><BarChart bars={monthly.map((m) => ({ label: label(m.month), value: m.revisions }))} ariaLabel="Révisions par mois" /></Card>
        <Card><div className="text-sm font-semibold mb-1">Habitudes accomplies</div><BarChart bars={monthly.map((m) => ({ label: label(m.month), value: m.habits }))} color="rgb(var(--ok))" ariaLabel="Habitudes par mois" /></Card>
        <Card><div className="text-sm font-semibold mb-1">Tâches terminées</div><BarChart bars={monthly.map((m) => ({ label: label(m.month), value: m.tasks }))} ariaLabel="Tâches par mois" /></Card>
        <Card><div className="text-sm font-semibold mb-1">Pages lues</div><BarChart bars={monthly.map((m) => ({ label: label(m.month), value: m.pages }))} color="rgb(var(--warn))" ariaLabel="Pages lues par mois" /></Card>
      </div>
    </div>
  );
}
