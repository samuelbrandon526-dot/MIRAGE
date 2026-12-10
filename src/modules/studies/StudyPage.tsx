import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, SubNav } from '@/components/common/ui';
import { SubjectsTab, SubjectDetail } from './SubjectsTab';
import { RevisionsTab } from './RevisionsTab';
import { FlashcardsTab } from './FlashcardsTab';
import { ExamsTab } from './ExamsTab';
import { TdsTab } from './TdsTab';
import { GradesTab } from './GradesTab';
import { EnglishTab } from './EnglishTab';

type Tab = 'matieres' | 'revisions' | 'fiches' | 'examens' | 'tds' | 'notes' | 'anglais';
const TABS: { id: Tab; label: string }[] = [
  { id: 'matieres', label: 'Matières' }, { id: 'revisions', label: 'Révisions' }, { id: 'fiches', label: 'Fiches' }, { id: 'examens', label: 'Examens' },
  { id: 'tds', label: 'TD' }, { id: 'notes', label: 'Notes' }, { id: 'anglais', label: 'Anglais' },
];

/** Espace Étudier : /etudier/:tab (et /etudier/matieres/:subjectId pour le détail d'une matière). */
export function StudyPage() {
  const { tab, subjectId } = useParams();
  const nav = useNavigate();
  const current = (TABS.find((t) => t.id === tab)?.id ?? 'matieres') as Tab;
  return (
    <div>
      <PageHeader title="Étudier" />
      <SubNav items={TABS} value={current} onChange={(t) => nav(`/etudier/${t}`)} />
      {current === 'matieres' && (subjectId ? <SubjectDetail /> : <SubjectsTab />)}
      {current === 'revisions' && <RevisionsTab />}
      {current === 'fiches' && <FlashcardsTab />}
      {current === 'examens' && <ExamsTab />}
      {current === 'tds' && <TdsTab />}
      {current === 'notes' && <GradesTab />}
      {current === 'anglais' && <EnglishTab />}
    </div>
  );
}
