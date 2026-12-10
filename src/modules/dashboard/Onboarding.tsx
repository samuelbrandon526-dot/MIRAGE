import { useState } from 'react';
import { Button, Card } from '@/components/common/ui';
import { settingsRepo } from '@/database/repositories';
import { seedDemo } from '@/services/demo';
import { useToast } from '@/app/providers/feedback';

/** Premier lancement : identité minimale, puis départ vide ou avec le jeu de démonstration (supprimable). */
export function Onboarding() {
  const s = settingsRepo.get();
  const [name, setName] = useState(s.name);
  const [track, setTrack] = useState(s.track);
  const toast = useToast();
  const finish = (demo: boolean) => {
    settingsRepo.save({ name: name.trim(), track: track.trim(), onboarded: true });
    if (demo) toast(`Jeu de démonstration chargé (${seedDemo()} éléments). Supprimable depuis Profil.`);
  };
  return (
    <Card className="mb-4 !border-brand">
      <h2 className="font-extrabold text-lg">Bienvenue dans MIRAGE</h2>
      <p className="text-sm text-mute mt-1 mb-3">Vos données restent sur cet appareil, sans compte ni connexion. Deux informations pour personnaliser l’accueil (facultatif) :</p>
      <label className="label" htmlFor="ob-name">Votre prénom</label>
      <input id="ob-name" className="input mb-3" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
      <label className="label" htmlFor="ob-track">Filière / parcours</label>
      <input id="ob-track" className="input mb-4" value={track} onChange={(e) => setTrack(e.target.value)} placeholder="Ex. : L1 Ingénieur généraliste" />
      <div className="flex gap-2 flex-wrap">
        <Button onClick={() => finish(false)}>Commencer</Button>
        <Button variant="outline" onClick={() => finish(true)}>Explorer avec des exemples</Button>
      </div>
      <p className="text-xs text-mute mt-3">Les exemples sont clairement marqués « (exemple) » et se suppriment en un clic.</p>
    </Card>
  );
}
