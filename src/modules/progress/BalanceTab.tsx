import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Card, Empty, Stat } from '@/components/common/ui';
import { consistencyScore, detectImbalances, overdueRevisionCount } from '@/services/analytics/insights';
import { SeverityIcon } from '@/modules/dashboard/SeverityIcon';

/** Détection des déséquilibres : règles locales sur vos données réelles, sans diagnostic. */
export function BalanceTab() {
  const s = useSnapshot();
  const today = useToday();
  const insights = detectImbalances(s, today);
  const score = consistencyScore(s, today);
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <Stat label="Régularité (14 jours)" value={score === null ? '—' : `${score} %`} hint={score === null ? 'Pas encore d’activité' : 'Jours avec au moins une action'} />
        <Stat label="Révisions en retard" value={overdueRevisionCount(s, today)} tone={overdueRevisionCount(s, today) > 4 ? 'warn' : undefined} />
      </div>
      {insights.length === 0 ? <Empty icon={<ShieldCheck />} title="Aucun déséquilibre détecté" hint="Cela se base uniquement sur ce que vous avez saisi. Plus vos données sont complètes, plus l’analyse est utile." /> : (
        <ul className="space-y-3">{insights.map((i) => (
          <li key={i.id}><Link to={i.route ?? '/progres'} className="card-pad flex gap-3 hover:border-brand transition"><SeverityIcon severity={i.severity} />
            <div><div className="font-bold">{i.title}</div><p className="text-sm text-mute">{i.detail}</p><p className="text-sm mt-1 font-medium">→ {i.action}</p></div></Link></li>))}</ul>
      )}
      <Card className="mt-6"><p className="text-xs text-mute">Ces alertes sont des tendances calculées localement à partir de vos saisies. Elles ne constituent pas un avis médical, psychologique ou financier.</p></Card>
    </div>
  );
}
