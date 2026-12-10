import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { Card } from '@/components/common/ui';
import { APP } from '@/config/app';
import { AI_POLICY } from '@/services/ai';

export function AboutPage() {
  return (
    <div className="max-w-xl mx-auto">
      <Link to="/profil" className="inline-flex items-center gap-1 text-sm text-mute mb-3"><ArrowLeft size={16} />Profil</Link>
      <div className="text-center py-6"><div className="inline-block"><Logo size={72} /></div>
        <h1 className="text-3xl font-extrabold tracking-[.2em] mt-4">{APP.name}</h1><div className="text-mute">{APP.tagline}</div>
        <div className="mt-5 text-sm text-mute">Créé et développé par</div><div className="text-xl font-bold">{APP.creator}</div></div>
      <Card><p className="text-sm">{APP.description}</p></Card>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm mt-4">
        <dt className="text-mute">Version</dt><dd>{APP.version}</dd>
        <dt className="text-mute">Année de création</dt><dd>{APP.year}</dd>
        <dt className="text-mute">Licence</dt><dd>{APP.license} — voir le fichier LICENSE du projet</dd>
        <dt className="text-mute">Technologies</dt><dd>{APP.technologies.join(', ')}</dd>
        <dt className="text-mute">Données</dt><dd>Stockées uniquement sur cet appareil. Aucun compte, aucun serveur, aucune clé API.</dd>
      </dl>
      <h2 className="font-bold mt-6 mb-1">Assistant IA facultatif</h2>
      <p className="text-sm text-mute mb-1">MIRAGE fonctionne entièrement sans IA. Si un assistant local est branché plus tard, il suivra ces règles :</p>
      <ul className="list-disc pl-5 text-sm space-y-1">{AI_POLICY.map((r) => <li key={r}>{r}</li>)}</ul>
      <h2 className="font-bold mt-6 mb-1">Remerciements</h2>
      <p className="text-sm text-mute">Merci aux projets libres qui rendent MIRAGE possible : React, Vite, Tailwind CSS, Capacitor, Lucide et leurs contributeurs.</p>
      <p className="text-center text-xs text-mute mt-8">© {APP.creator} — {APP.name}</p>
    </div>
  );
}
