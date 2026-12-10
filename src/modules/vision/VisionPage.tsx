import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, SubNav } from '@/components/common/ui';
import { VisionBoard } from './VisionBoard';
import { WhyTab } from './WhyTab';
import { GratitudeTab } from './GratitudeTab';
import { AspirationsTab } from './AspirationsTab';
import { RoadmapTab } from './RoadmapTab';
import { GoalsTab, GoalDetail } from './GoalsTab';

type Tab = 'board' | 'pourquoi' | 'objectifs' | 'roadmap' | 'gratitude' | 'aspirations';
const TABS: { id: Tab; label: string }[] = [
  { id: 'board', label: 'Vision Board' }, { id: 'pourquoi', label: 'Pourquoi' }, { id: 'objectifs', label: 'Objectifs' },
  { id: 'roadmap', label: 'Roadmap' }, { id: 'gratitude', label: 'Gratitude' }, { id: 'aspirations', label: 'Aspirations' },
];

export function VisionPage() {
  const { tab, goalId } = useParams();
  const nav = useNavigate();
  const current = (TABS.find((t) => t.id === tab)?.id ?? 'board') as Tab;
  return (
    <div>
      <PageHeader title="Vision" subtitle="Vision → Objectifs → Jalons → Projets → Tâches" />
      <SubNav items={TABS} value={current} onChange={(t) => nav(t === 'board' ? '/vision' : `/vision/${t}`)} />
      {current === 'board' && <VisionBoard />}
      {current === 'pourquoi' && <WhyTab />}
      {current === 'objectifs' && (goalId ? <GoalDetail /> : <GoalsTab />)}
      {current === 'roadmap' && <RoadmapTab />}
      {current === 'gratitude' && <GratitudeTab />}
      {current === 'aspirations' && <AspirationsTab />}
    </div>
  );
}
