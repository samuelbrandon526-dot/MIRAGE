import { useEffect, useState, type ReactNode } from 'react';
import { initDatabase } from '@/database/database';
import { Logo } from '@/components/common/Logo';
import { Button, Spinner } from '@/components/common/ui';

/** Ouvre la base locale au premier rendu. Aucun écran ne s'affiche tant qu'elle n'est pas prête. */
export function BootProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'ready' | { error: string }>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    initDatabase()
      .then(() => {
        if (live) setState('ready');
        // Demande un stockage persistant (évite l'éviction par le navigateur) — sans effet bloquant
        void navigator.storage?.persist?.().catch(() => undefined);
      })
      .catch((e) => live && setState({ error: e instanceof Error ? e.message : String(e) }));
    return () => { live = false; };
  }, [attempt]);

  if (state === 'ready') return <>{children}</>;
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo size={64} />
      {state === 'loading' ? <Spinner /> : (
        <div role="alert" className="max-w-sm space-y-3">
          <h1 className="font-bold text-lg">Impossible d’ouvrir la base de données</h1>
          <p className="text-sm text-mute">{state.error}</p>
          <p className="text-sm text-mute">Vos données ne sont pas supprimées. Vérifiez l’espace de stockage et que le navigateur autorise le stockage local (hors navigation privée).</p>
          <Button onClick={() => setAttempt((a) => a + 1)}>Réessayer</Button>
        </div>
      )}
    </div>
  );
}
