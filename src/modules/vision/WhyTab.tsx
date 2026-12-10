import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, SectionTitle } from '@/components/common/ui';
import { visionRepo } from '@/database/repositories';
import { useVision, useTable } from '@/hooks/useDb';
import { useToast } from '@/app/providers/feedback';
import { settingsRepo } from '@/database/repositories';

/** Vision personnelle, raisons profondes, phrase d'identité et motivation de chaque objectif. */
export function WhyTab() {
  const v = useVision();
  const goals = useTable('goals');
  const toast = useToast();
  const [form, setForm] = useState(v);
  useEffect(() => setForm(v), [v]);
  const dirty = JSON.stringify(form) !== JSON.stringify(v);
  const set = (k: keyof typeof form, val: string) => setForm((f) => ({ ...f, [k]: val }));
  return (
    <div>
      <Card accent>
        <label className="label" htmlFor="vision">Ma vision personnelle</label>
        <textarea id="vision" className="input" placeholder="Dans 5 ou 10 ans, ma vie ressemble à…" value={form.vision} onChange={(e) => set('vision', e.target.value)} />
        <label className="label mt-4" htmlFor="reasons">Mes raisons profondes</label>
        <textarea id="reasons" className="input" placeholder="Pourquoi cette vision compte pour moi…" value={form.reasons} onChange={(e) => set('reasons', e.target.value)} />
        <label className="label mt-4" htmlFor="identity">Ma phrase d’identité</label>
        <input id="identity" className="input" placeholder="Je suis quelqu’un qui…" value={form.identity} onChange={(e) => set('identity', e.target.value)} />
        <Button className="mt-4" disabled={!dirty} onClick={() => { visionRepo.save(form); settingsRepo.save({ identityPhrase: form.identity }); toast('Vision enregistrée'); }}>Enregistrer</Button>
      </Card>
      {form.identity && v.identity === form.identity && <blockquote className="mt-4 border-l-4 border-brand pl-4 text-lg font-semibold">« {v.identity} »</blockquote>}
      <SectionTitle>Motivation associée aux objectifs</SectionTitle>
      {goals.length === 0 ? <p className="text-sm text-mute">Aucun objectif. <Link to="/vision/objectifs" className="text-brand font-semibold">Créer un objectif</Link></p> : (
        <ul className="space-y-2">{goals.filter((g) => g.status === 'active').map((g) => (
          <li key={g.id}><Link to={`/vision/objectifs/${g.id}`} className="card-pad block hover:border-brand"><div className="font-semibold">{g.name}</div><div className="text-sm text-mute">{g.why || 'Pourquoi non renseigné — ouvrez l’objectif pour l’ajouter.'}</div></Link></li>))}</ul>
      )}
    </div>
  );
}
