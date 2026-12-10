import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { TodayPage } from '@/modules/dashboard/TodayPage';
import { BriefingPage } from '@/modules/dashboard/BriefingPage';
import { PlanningPage } from '@/modules/planning/PlanningPage';
import { StudyPage } from '@/modules/studies/StudyPage';
import { ChapterDetail } from '@/modules/studies/SubjectsTab';
import { VisionPage } from '@/modules/vision/VisionPage';
import { ProgressPage } from '@/modules/progress/ProgressPage';
import { PlusPage } from '@/modules/plus/PlusPage';
import { NotesPage } from '@/modules/knowledge/NotesPage';
import { NoteDetail } from '@/modules/knowledge/NoteDetail';
import { ProjectsPage } from '@/modules/projects/ProjectsPage';
import { ProjectDetail } from '@/modules/projects/ProjectDetail';
import { DecisionsPage } from '@/modules/decisions/DecisionsPage';
import { FocusPage } from '@/modules/focus/FocusPage';
import { BooksPage } from '@/modules/books/BooksPage';
import { SkillsPage } from '@/modules/skills/SkillsPage';
import { HealthPage } from '@/modules/health/HealthPage';
import { FinancePage } from '@/modules/finance/FinancePage';
import { SearchPage } from '@/modules/search/SearchPage';
import { ProfilePage } from '@/modules/profile/ProfilePage';
import { AboutPage } from '@/modules/profile/AboutPage';

/** Routes de MIRAGE (HashRouter : fonctionne hors ligne, sous GitHub Pages et dans Capacitor). */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<TodayPage />} />
        <Route path="briefing" element={<BriefingPage />} />
        <Route path="planning/:view?" element={<PlanningPage />} />
        <Route path="etudier/chapitre/:chapterId" element={<ChapterDetail />} />
        <Route path="etudier/matieres/:subjectId" element={<StudyPage />} />
        <Route path="etudier/:tab?" element={<StudyPage />} />
        <Route path="vision/objectifs/:goalId" element={<VisionPage />} />
        <Route path="vision/:tab?" element={<VisionPage />} />
        <Route path="progres/:tab?" element={<ProgressPage />} />
        <Route path="plus" element={<PlusPage />} />
        <Route path="plus/notes" element={<NotesPage />} />
        <Route path="plus/notes/:noteId" element={<NoteDetail />} />
        <Route path="plus/projets" element={<ProjectsPage />} />
        <Route path="plus/projets/:projectId" element={<ProjectDetail />} />
        <Route path="plus/decisions" element={<DecisionsPage />} />
        <Route path="plus/focus" element={<FocusPage />} />
        <Route path="plus/livres" element={<BooksPage />} />
        <Route path="plus/competences" element={<SkillsPage />} />
        <Route path="plus/sante" element={<HealthPage />} />
        <Route path="plus/finances" element={<FinancePage />} />
        <Route path="recherche" element={<SearchPage />} />
        <Route path="profil" element={<ProfilePage />} />
        <Route path="apropos" element={<AboutPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
