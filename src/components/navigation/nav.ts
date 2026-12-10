import { Sun, CalendarDays, GraduationCap, Telescope, TrendingUp, LayoutGrid, UserRound, type LucideIcon } from 'lucide-react';

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Les 7 espaces de MIRAGE. Les 5 premiers sont dans la barre du bas sur mobile ; Plus et Profil dans l'en-tête. */
export const SPACES: NavItem[] = [
  { to: '/', label: 'Aujourd’hui', icon: Sun, end: true },
  { to: '/planning', label: 'Planning', icon: CalendarDays },
  { to: '/etudier', label: 'Étudier', icon: GraduationCap },
  { to: '/vision', label: 'Vision', icon: Telescope },
  { to: '/progres', label: 'Progrès', icon: TrendingUp },
  { to: '/plus', label: 'Plus', icon: LayoutGrid },
  { to: '/profil', label: 'Profil', icon: UserRound },
];
