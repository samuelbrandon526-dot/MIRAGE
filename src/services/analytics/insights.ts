import { addDays, dayOfIso, diffDays, monthKey } from '@/utils/date';
import type { Snapshot } from './snapshot';
import { dueStatus } from './srs';
import { isAbandoned } from './habits';
import { isGoalStagnant, projectLastActivity, goalLastActivity } from './goals';
import { unusualSpending } from './finance';
import { isSleepRegularlyShort, sleepSummary } from './health';
import { formatMoney } from '@/utils/text';

export type Severity = 'info' | 'warn' | 'alert';
export interface Insight {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  /** Proposition d'action concrète. */
  action: string;
  route?: string;
}

export function overdueRevisionCount(s: Snapshot, today: string): number {
  return (
    s.chapters.filter((c) => dueStatus(c, today) === 'overdue').length +
    s.flashcards.filter((c) => dueStatus(c, today) === 'overdue').length
  );
}
export function dueRevisionCount(s: Snapshot, today: string): number {
  return (
    s.chapters.filter((c) => dueStatus(c, today) === 'today').length +
    s.flashcards.filter((c) => dueStatus(c, today) === 'today').length
  );
}

/** Nombre d'actions « utiles » réalisées chaque jour (révisions, tâches terminées, habitudes, lecture, focus). */
export function activityByDay(s: Snapshot, from: string, to: string): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (d: string | undefined) => {
    if (d && d >= from && d <= to) out[d] = (out[d] ?? 0) + 1;
  };
  s.revisions.forEach((r) => add(r.date));
  s.tasks.forEach((t) => t.completedAt && add(dayOfIso(t.completedAt)));
  s.habitLogs.forEach((h) => add(h.date));
  s.readingLogs.forEach((r) => add(r.date));
  s.focusSessions.forEach((f) => f.status === 'finished' && add(dayOfIso(f.endedAt ?? f.startedAt)));
  s.skillLogs.forEach((l) => add(l.date));
  return out;
}

/**
 * Moteur local de détection des déséquilibres. Règles déterministes appliquées uniquement aux données
 * saisies : aucune donnée n'est inventée et aucune tendance n'est présentée comme un diagnostic médical.
 */
export function detectImbalances(s: Snapshot, today: string): Insight[] {
  const out: Insight[] = [];
  const stag = s.settings.stagnationDays;

  // 1. Révisions accumulées
  const overdue = overdueRevisionCount(s, today);
  if (overdue >= 5) {
    out.push({
      id: 'reviews-backlog',
      severity: overdue >= 15 ? 'alert' : 'warn',
      title: `${overdue} révisions en retard`,
      detail: 'Les révisions s’accumulent : plus elles attendent, plus les notions s’effacent.',
      action: 'Traiter les 10 plus anciennes aujourd’hui.',
      route: '/etudier/revisions',
    });
  }

  // 2. Projets sans activité
  for (const p of s.projects) {
    if (p.status === 'done' || p.status === 'idea') continue;
    const d = diffDays(projectLastActivity(p, s.tasks), today);
    if (d >= 14) {
      out.push({
        id: `project-idle-${p.id}`,
        severity: d >= 30 ? 'warn' : 'info',
        title: `Projet « ${p.name} » sans activité`,
        detail: `Aucune activité depuis ${d} jours.`,
        action: 'Définir la prochaine petite étape ou mettre le projet en pause.',
        route: '/plus/projets',
      });
    }
  }

  // 3. Objectifs stagnants
  for (const g of s.goals) {
    if (isGoalStagnant(g, s.milestones, s.tasks, s.projects, today, stag)) {
      out.push({
        id: `goal-stagnant-${g.id}`,
        severity: 'warn',
        title: `Objectif stagnant : ${g.name}`,
        detail: `Aucun jalon, tâche ou projet lié n’a avancé depuis ${diffDays(goalLastActivity(g, s.milestones, s.tasks, s.projects), today)} jours.`,
        action: 'Ajouter un jalon ou une tâche concrète, ou réviser la priorité.',
        route: '/vision/objectifs',
      });
    }
  }

  // 4. Habitudes abandonnées
  for (const h of s.habits) {
    if (isAbandoned(h, s.habitLogs, today)) {
      out.push({
        id: `habit-abandoned-${h.id}`,
        severity: 'info',
        title: `Habitude délaissée : ${h.name}`,
        detail: 'Aucune réalisation enregistrée depuis au moins 14 jours.',
        action: h.minimalVersion ? `Reprendre par la version minimale : « ${h.minimalVersion} ».` : 'Reprendre avec une version minimale de 2 minutes.',
        route: '/progres/habitudes',
      });
    }
  }

  // 5. Domaines personnels négligés (domaines ayant des objectifs actifs)
  const domains = new Map<string, string>();
  for (const g of s.goals.filter((g) => g.status === 'active')) {
    const last = goalLastActivity(g, s.milestones, s.tasks, s.projects);
    const cur = domains.get(g.domain);
    if (!cur || last > cur) domains.set(g.domain, last);
  }
  for (const [domain, last] of domains) {
    const d = diffDays(last, today);
    if (d >= stag * 1.5) {
      out.push({
        id: `domain-neglected-${domain}`,
        severity: 'info',
        title: `Domaine négligé : ${domain}`,
        detail: `Aucune avancée dans ce domaine depuis ${d} jours.`,
        action: 'Choisir une seule action de 20 minutes dans ce domaine cette semaine.',
        route: '/vision/objectifs',
      });
    }
  }
  for (const sk of s.skills) {
    const last = s.skillLogs.filter((l) => l.skillId === sk.id).map((l) => l.date).sort().pop() ?? dayOfIso(sk.createdAt);
    if (diffDays(last, today) >= 45) {
      out.push({
        id: `skill-idle-${sk.id}`,
        severity: 'info',
        title: `Compétence non pratiquée : ${sk.name}`,
        detail: `Dernière mise à jour il y a ${diffDays(last, today)} jours.`,
        action: 'Planifier une session de pratique et noter le temps passé.',
        route: '/plus/competences',
      });
    }
  }

  // 6. Dépenses inhabituelles
  for (const u of unusualSpending(s.transactions, monthKey(today))) {
    out.push({
      id: `spending-${u.category}`,
      severity: 'warn',
      title: `Dépenses inhabituelles : ${u.category}`,
      detail: `${formatMoney(u.current, s.settings.currency)} ce mois, soit ×${u.ratio} par rapport à votre moyenne habituelle (${formatMoney(u.usual, s.settings.currency)}).`,
      action: 'Vérifier ces dépenses et ajuster le budget si nécessaire.',
      route: '/plus/finances',
    });
  }

  // 7. Progression irrégulière
  const from = addDays(today, -13);
  const act = activityByDay(s, from, today);
  const activeDays = Object.keys(act).length;
  const earlier = activityByDay(s, addDays(today, -60), addDays(today, -14));
  const hadEarlier = Object.keys(earlier).length >= 5;
  if (hadEarlier && activeDays <= 5) {
    out.push({
      id: 'irregular',
      severity: activeDays === 0 ? 'warn' : 'info',
      title: 'Progression irrégulière',
      detail: `${activeDays} jour(s) actif(s) sur les 14 derniers, contre une activité plus soutenue avant.`,
      action: 'Fixer un minimum quotidien réaliste (une révision, une habitude).',
      route: '/progres/statistiques',
    });
  }

  // 8. Sommeil (indicatif, jamais un diagnostic)
  if (isSleepRegularlyShort(s.sleep, today)) {
    const sm = sleepSummary(s.sleep, today, 7);
    out.push({
      id: 'sleep-short',
      severity: 'info',
      title: 'Nuits courtes enregistrées',
      detail: `${sm.short} nuits sous 6 h sur les 7 derniers jours (moyenne ${sm.average} h). Simple tendance issue de vos saisies, pas un avis médical.`,
      action: 'Essayer de décaler le coucher de 30 minutes ; consulter un professionnel de santé en cas de gêne persistante.',
      route: '/plus/sante',
    });
  }

  const order: Record<Severity, number> = { alert: 0, warn: 1, info: 2 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}

/** Indicateur global d'équilibre (0–100) basé sur la régularité des 14 derniers jours. Aucune donnée → null. */
export function consistencyScore(s: Snapshot, today: string): number | null {
  const act = activityByDay(s, addDays(today, -13), today);
  const vals = Object.values(act);
  if (!vals.length) return null;
  return Math.round((Object.keys(act).length / 14) * 100);
}
