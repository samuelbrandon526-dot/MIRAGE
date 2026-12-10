import { useEffect } from 'react';
import { useSettings } from '@/hooks/useDb';

/** Applique le thème (clair / sombre / système) et le met à jour si le système change. */
export function useApplyTheme() {
  const { theme } = useSettings();
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && !!mq?.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#060a13' : '#ffffff');
    };
    apply();
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [theme]);
}
