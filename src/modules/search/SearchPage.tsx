import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useSnapshot } from '@/hooks/useSnapshot';
import { Empty, PageHeader } from '@/components/common/ui';
import { globalSearch } from '@/services/search';

export function SearchPage() {
  const s = useSnapshot();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const hits = useMemo(() => (q.trim().length >= 2 ? globalSearch(s, q) : []), [s, q]);
  return (
    <div>
      <PageHeader title="Recherche" subtitle="Notes, matières, chapitres, tâches, projets, décisions… sur votre appareil" />
      <div className="relative mb-4"><Search size={16} className="absolute left-3 top-3.5 text-mute" />
        <input autoFocus type="search" className="input pl-9" aria-label="Rechercher" placeholder="Rechercher…" value={q} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} /></div>
      {q.trim().length < 2 ? <p className="text-sm text-mute">Saisissez au moins 2 caractères.</p> : hits.length === 0 ? <Empty title="Aucun résultat" hint="La recherche tolère les accents et les majuscules." /> : (
        <ul className="space-y-2" aria-live="polite">
          <li className="text-xs text-mute">{hits.length} résultat(s)</li>
          {hits.map((h) => (
            <li key={`${h.type}${h.id}`}><Link to={h.type === 'note' ? `/plus/notes/${h.id}` : h.route} className="card-pad block hover:border-brand transition"><span className="chip mr-2">{h.typeLabel}</span><span className="font-semibold">{h.title}</span>{h.snippet && <p className="text-sm text-mute line-clamp-2 mt-1">{h.snippet}</p>}</Link></li>))}
        </ul>)}
    </div>
  );
}
