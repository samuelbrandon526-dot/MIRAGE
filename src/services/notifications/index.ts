import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { getDb } from '@/database/database';
import { takeSnapshot } from '../analytics/snapshot';
import { buildNotificationPlan, type PlannedNotification } from './plan';
import { metaRepo } from '@/database/repositories';

export type NotifStatus = 'granted' | 'denied' | 'prompt' | 'unsupported';

export const isNative = () => Capacitor.isNativePlatform();

const CHANNEL = 'mirage-reminders';

export async function getPermission(): Promise<NotifStatus> {
  if (!isNative()) return 'unsupported';
  try {
    const r = await LocalNotifications.checkPermissions();
    return r.display === 'granted' ? 'granted' : r.display === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'unsupported';
  }
}

export async function requestPermission(): Promise<NotifStatus> {
  if (!isNative()) return 'unsupported';
  try {
    const r = await LocalNotifications.requestPermissions();
    return r.display === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

/** Alarmes exactes (Android 12+) : accordées uniquement si l'utilisateur l'autorise dans les réglages système. */
export async function getExactAlarmStatus(): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
  if (!isNative()) return 'unsupported';
  try {
    const r = await LocalNotifications.checkExactNotificationSetting();
    return r.exact_alarm === 'granted' ? 'granted' : r.exact_alarm === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'unsupported';
  }
}
export async function openExactAlarmSettings(): Promise<void> {
  if (!isNative()) return;
  try {
    await LocalNotifications.changeExactNotificationSetting();
  } catch (e) {
    console.warn('[MIRAGE] réglage alarmes exactes indisponible', e);
  }
}

export interface SyncResult {
  scheduled: number;
  status: NotifStatus;
  exact: boolean;
  message: string;
}

let syncing: Promise<SyncResult> | null = null;

/**
 * Annule puis reprogramme toutes les notifications d'après les données actuelles.
 * À appeler au lancement, à la reprise de l'application et après toute modification des réglages ou des données.
 * Android et certains fabricants peuvent retarder ou bloquer les notifications : aucun fonctionnement n'est garanti.
 */
export function syncNotifications(now = new Date()): Promise<SyncResult> {
  if (syncing) return syncing;
  syncing = doSync(now).finally(() => {
    syncing = null;
  });
  return syncing;
}

async function doSync(now: Date): Promise<SyncResult> {
  const snap = takeSnapshot(getDb());
  if (!isNative()) {
    return { scheduled: 0, status: 'unsupported', exact: false, message: 'Les rappels en arrière-plan nécessitent l’application Android.' };
  }
  const status = await getPermission();
  try {
    // Nettoyage : on annule uniquement nos notifications en attente
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  } catch (e) {
    console.warn('[MIRAGE] annulation des notifications échouée', e);
  }
  if (!snap.settings.notifEnabled) return { scheduled: 0, status, exact: false, message: 'Notifications désactivées.' };
  if (status !== 'granted') return { scheduled: 0, status, exact: false, message: status === 'denied' ? 'Permission refusée : activez les notifications dans les réglages Android.' : 'Permission non accordée.' };

  const plan = buildNotificationPlan(snap, now);
  const exact = (await getExactAlarmStatus()) === 'granted';
  try {
    await LocalNotifications.createChannel({ id: CHANNEL, name: 'Rappels MIRAGE', description: 'Révisions, devoirs, examens, habitudes', importance: 4, visibility: 1 });
  } catch {
    /* le canal existe déjà */
  }
  if (!plan.length) return { scheduled: 0, status, exact, message: 'Aucun rappel à programmer.' };
  try {
    await LocalNotifications.schedule({ notifications: plan.map(toNative(exact)) });
    await metaRepo.set('notifLastSync', now.toISOString());
    return { scheduled: plan.length, status, exact, message: `${plan.length} rappels programmés${exact ? '' : ' (heure approximative : alarmes exactes non autorisées)'}.` };
  } catch (e) {
    console.error('[MIRAGE] programmation impossible', e);
    return { scheduled: 0, status, exact, message: `Programmation impossible : ${e instanceof Error ? e.message : String(e)}` };
  }
}

const toNative = (exact: boolean) => (n: PlannedNotification) => ({
  id: n.id,
  title: n.title,
  body: n.body,
  channelId: CHANNEL,
  smallIcon: 'ic_stat_mirage',
  schedule: { at: n.at, allowWhileIdle: true },
  isExactNotification: exact,
  extra: { route: n.route, kind: n.kind },
});

/** Ouvre l'écran visé quand l'utilisateur touche une notification. */
export async function listenNotificationTaps(navigate: (route: string) => void): Promise<() => void> {
  if (!isNative()) return () => {};
  const h = await LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
    const route = a.notification.extra?.route as string | undefined;
    if (route) navigate(route);
  });
  return () => void h.remove();
}
