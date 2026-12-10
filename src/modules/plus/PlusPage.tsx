import { Link } from 'react-router-dom';
import { BookOpen, Brain, Crosshair, FolderKanban, HeartPulse, Scale, Search, Wallet, Wrench, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/common/ui';

const TOOLS: { to: string; label: string; hint: string; icon: LucideIcon }[] = [
  { to: '/plus/notes', label: 'Knowledge Hub', hint: 'Notes, liens, graphe', icon: Brain },
  { to: '/plus/projets', label: 'Projets', hint: 'Kanban et liste', icon: FolderKanban },
  { to: '/plus/decisions', label: 'Décisions', hint: 'Attentes et résultats', icon: Scale },
  { to: '/plus/focus', label: 'Mode Focus', hint: 'Sans distraction', icon: Crosshair },
  { to: '/plus/livres', label: 'Livres', hint: 'Lecture et relectures', icon: BookOpen },
  { to: '/plus/competences', label: 'Compétences', hint: 'Niveau 0–100', icon: Wrench },
  { to: '/plus/sante', label: 'Santé', hint: 'Poids, repas, sommeil', icon: HeartPulse },
  { to: '/plus/finances', label: 'Finances', hint: 'Budgets et épargne', icon: Wallet },
  { to: '/recherche', label: 'Recherche', hint: 'Dans toutes vos données', icon: Search },
];

export function PlusPage() {
  return (
    <div>
      <PageHeader title="Plus" subtitle="Outils complémentaires" />
      <ul className="grid grid-cols-2 gap-3">
        {TOOLS.map((t) => (
          <li key={t.to}><Link to={t.to} className="card-pad flex flex-col gap-2 h-full hover:border-brand transition"><t.icon className="text-brand" size={26} /><div className="font-bold">{t.label}</div><div className="text-xs text-mute">{t.hint}</div></Link></li>
        ))}
      </ul>
    </div>
  );
}
