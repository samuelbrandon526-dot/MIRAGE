import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { useDbVersion } from '@/hooks/useDb';
import { isNative, listenNotificationTaps, syncNotifications } from '@/services/notifications';

/**
 * Reprogramme les rappels : au lancement, au retour au premier plan, après un changement de fuseau
 * (détecté à la reprise) et — avec un délai — après toute modification des données.
 */
export function NotificationsBridge() {
  const nav = useNavigate();
  const version = useDbVersion();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!isNative()) return;
    void syncNotifications();
    let off: (() => void) | undefined;
    let resume: { remove: () => Promise<void> } | undefined;
    void listenNotificationTaps((r) => nav(r)).then((f) => (off = f));
    void CapApp.addListener('appStateChange', (s) => s.isActive && void syncNotifications()).then((h) => (resume = h));
    return () => { off?.(); void resume?.remove(); };
  }, [nav]);

  useEffect(() => {
    if (!isNative()) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void syncNotifications(), 4000);
    return () => clearTimeout(timer.current);
  }, [version]);

  return null;
}
