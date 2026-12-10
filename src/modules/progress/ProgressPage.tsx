import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, SubNav } from '@/components/common/ui';
import { HabitsTab } from './HabitsTab';
import { StatsTab } from './StatsTab';
import { ReviewsTab } from './ReviewsTab';
import { BalanceTab } from './BalanceTab';

type Tab = 'habitudes' | 'statistiques' | 'revues' | 'equilibre';
const TABS: { id: Tab; label: string }[] = [{ id: 'habitudes', label: 'Habitudes' }, { id: 'statistiques', label: 'Statistiques' }, { id: 'revues', label: 'Revues' }, { id: 'equilibre', label: 'Équilibre' }];

export function ProgressPage() {
  const { tab } = useParams();
  const nav = useNavigate();
  const current = (TABS.find((t) => t.id === tab)?.id ?? 'habitudes') as Tab;
  return (
    <div>
      <PageHeader title="Progrès" />
      <SubNav items={TABS} value={current} onChange={(t) => nav(t === 'habitudes' ? '/progres' : `/progres/${t}`)} />
      {current === 'habitudes' && <HabitsTab />}
      {current === 'statistiques' && <StatsTab />}
      {current === 'revues' && <ReviewsTab />}
      {current === 'equilibre' && <BalanceTab />}
    </div>
  );
}
