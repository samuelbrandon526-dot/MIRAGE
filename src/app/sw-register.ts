import { Capacitor } from '@capacitor/core';

/**
 * Service worker : met l'application en cache pour un usage Web hors ligne.
 * Inutile (et désactivé) dans l'application Android : les fichiers y sont déjà embarqués.
 */
export function registerServiceWorker() {
  if (Capacitor.isNativePlatform() || !('serviceWorker' in navigator) || import.meta.env.DEV) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('[MIRAGE] service worker non enregistré', e));
  });
}
