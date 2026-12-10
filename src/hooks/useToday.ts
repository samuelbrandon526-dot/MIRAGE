import { useEffect, useState } from 'react';
import { todayStr } from '@/utils/date';

/** Date du jour, mise à jour automatiquement à minuit et à la reprise de l'application. */
export function useToday(): string {
  const [today, setToday] = useState(todayStr());
  useEffect(() => {
    const tick = () => setToday((t) => (t === todayStr() ? t : todayStr()));
    const id = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return today;
}
