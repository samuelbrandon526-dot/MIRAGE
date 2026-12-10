import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Camera, ChevronRight, Download, Info, Upload } from 'lucide-react';
import type { Settings } from '@/types';
import { settingsRepo, attachmentsRepo } from '@/database/repositories';
import { useSettings } from '@/hooks/useDb';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Button, Card, Modal, PageHeader, SectionTitle, Stat, Toggle } from '@/components/common/ui';
import { AttachmentImage } from '@/components/common/Attachment';
import { useConfirm, useToast } from '@/app/providers/feedback';
import { computeRecords, computeStats } from '@/services/analytics/stats';
import { analyzeConflicts, exportBackup, parseBackupText, restoreBackup, type ConflictReport, type ValidationResult } from '@/services/backup';
import { clearDemo, hasDemo, seedDemo } from '@/services/demo';
import { getExactAlarmStatus, getPermission, isNative, openExactAlarmSettings, requestPermission, syncNotifications, type NotifStatus } from '@/services/notifications';
import { APP } from '@/config/app';
import { formatShort, dayOfIso } from '@/utils/date';

/** Motif géométrique déterministe, utilisé quand aucune photo n'est choisie. */
function Pattern({ seed, size = 72 }: { seed: string; size?: number }) {
  let h = 0; for (const c of seed || 'M') h = (h * 31 + c.charCodeAt(0)) | 0;
  const cells = Array.from({ length: 9 }, (_, i) => ((h >> i) & 3));
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" role="img" aria-label="Motif géométrique de profil"><rect width="60" height="60" fill="rgb(var(--brand))" />
      {cells.map((c, i) => { const x = (i % 3) * 20, y = Math.floor(i / 3) * 20;
        return c === 0 ? null : c === 1 ? <rect key={i} x={x + 4} y={y + 4} width="12" height="12" fill="#fff" fillOpacity=".85" /> : c === 2 ? <polygon key={i} points={`${x + 10},${y + 3} ${x + 17},${y + 17} ${x + 3},${y + 17}`} fill="#fff" fillOpacity=".6" /> : <rect key={i} x={x + 2} y={y + 2} width="16" height="16" fill="none" stroke="#fff" strokeOpacity=".5" />; })}
    </svg>
  );
}

function Field({ label, children, id }: { label: string; children: ReactNode; id: string }) {
  return <div><label className="label" htmlFor={id}>{label}</label>{children}</div>;
}

export function ProfilePage() {
  const st = useSettings();
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const confirm = useConfirm();
  const save = (p: Partial<Settings>) => settingsRepo.save(p);
  const stats = computeStats(s);
  const rec = computeRecords(s, today);
  const photo = useRef<HTMLInputElement>(null);

  // Texte : enregistrement à la sortie du champ (évite une écriture à chaque frappe)
  const text = (k: 'name' | 'track' | 'year' | 'identityPhrase' | 'personalGoals' | 'academicGoals', multi = false, label = '') => {
    const props = { id: `p-${k}`, className: 'input', defaultValue: st[k] ?? '', key: st[k] ?? '', onBlur: (e: { target: { value: string } }) => e.target.value !== (st[k] ?? '') && save({ [k]: e.target.value } as Partial<Settings>) };
    return <Field id={`p-${k}`} label={label}>{multi ? <textarea rows={3} {...props} /> : <input {...props} />}</Field>;
  };
  const num = (k: 'age' | 'heightCm' | 'targetAverage' | 'stagnationDays', label: string, min: number, max: number, step = 1) => (
    <Field id={`p-${k}`} label={label}><input id={`p-${k}`} className="input" type="number" min={min} max={max} step={step} inputMode="decimal" key={String(st[k])} defaultValue={st[k] ?? ''}
      onBlur={(e) => { const v = e.target.value === '' ? undefined : Number(e.target.value); if (v !== undefined && (!Number.isFinite(v) || v < min || v > max)) { toast(`${label} : valeur entre ${min} et ${max}`, 'error'); e.target.value = String(st[k] ?? ''); return; } save({ [k]: v } as Partial<Settings>); }} /></Field>
  );

  // ───── Notifications ─────
  const [perm, setPerm] = useState<NotifStatus>('unsupported');
  const [exact, setExact] = useState<string>('unsupported');
  const [syncMsg, setSyncMsg] = useState('');
  const refresh = async () => { setPerm(await getPermission()); setExact(await getExactAlarmStatus()); };
  useEffect(() => { void refresh(); }, []);
  const resync = async () => { const r = await syncNotifications(); setSyncMsg(r.message); void refresh(); };
  const setNotif = (p: Partial<Settings>) => { save(p); void resync(); };

  // ───── Sauvegarde ─────
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ v: ValidationResult; c: ConflictReport; name: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function doExport() {
    setBusy(true);
    try { const r = await exportBackup(); toast(r.method === 'share' ? 'Sauvegarde prête à être enregistrée ou partagée' : `Sauvegarde téléchargée : ${r.fileName}`); }
    catch (e) { toast(`Export impossible : ${e instanceof Error ? e.message : String(e)}`, 'error'); }
    finally { setBusy(false); }
  }
  async function onPick(f?: File) {
    if (!f) return;
    const v = parseBackupText(await f.text());
    if (!v.ok || !v.file) { setPending({ v, c: { conflicts: 0, added: 0, same: 0 }, name: f.name }); return; }
    setPending({ v, c: analyzeConflicts(v.file), name: f.name });
  }
  async function doRestore(mode: 'merge' | 'replace') {
    if (!pending?.v.file) return;
    if (mode === 'replace') {
      const ok = await confirm({ title: 'Remplacer toutes vos données ?', danger: true, confirmLabel: 'Remplacer',
        message: <div className="space-y-2"><p>Toutes les données actuelles de cet appareil seront <b>supprimées et remplacées</b> par la sauvegarde ({pending.v.totalRows} enregistrements).</p><p className="text-mute">Conseil : exportez d’abord une sauvegarde de vos données actuelles.</p></div> });
      if (!ok) return;
    }
    setBusy(true);
    try { const r = await restoreBackup(pending.v.file, mode); toast(mode === 'merge' ? `Fusion : ${r.added} ajouté(s), ${r.updated} mis à jour, ${r.keptLocal} conservé(s)` : `Restauré : ${r.added} enregistrements`); setPending(null); void resync(); }
    catch (e) { toast(`Restauration impossible : ${e instanceof Error ? e.message : String(e)}`, 'error'); }
    finally { setBusy(false); }
  }

  // ───── Démo ─────
  const [demo, setDemo] = useState(hasDemo());
  useEffect(() => setDemo(hasDemo()), [s]);

  const nativeNote = !isNative() ? 'Les rappels en arrière-plan nécessitent l’application Android. Dans le navigateur, ils ne sont pas envoyés.' : '';

  return (
    <div>
      <PageHeader title="Profil" />
      <Card>
        <div className="flex items-center gap-4">
          <div className="relative w-[72px] h-[72px] shrink-0 overflow-hidden rounded-geo">{st.photoId ? <AttachmentImage id={st.photoId} className="w-full h-full object-cover" alt="Photo de profil" /> : <Pattern seed={st.name} />}</div>
          <div className="min-w-0"><div className="text-lg font-bold truncate">{st.name || 'Votre nom'}</div><div className="text-sm text-mute truncate">{[st.track, st.year].filter(Boolean).join(' · ') || 'Filière et année à renseigner'}</div>
            {st.identityPhrase && <div className="text-sm italic mt-1">« {st.identityPhrase} »</div>}</div>
        </div>
        <div className="flex gap-2 mt-3">
          <input ref={photo} type="file" accept="image/*" className="hidden" aria-label="Choisir une photo" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const a = await attachmentsRepo.add(f, f.name); if (st.photoId) attachmentsRepo.remove(st.photoId); save({ photoId: a.id }); toast('Photo enregistrée'); } catch (err) { toast(`Photo impossible : ${err instanceof Error ? err.message : String(err)}`, 'error'); } }} />
          <Button small variant="outline" icon={<Camera size={14} />} onClick={() => photo.current?.click()}>Choisir une photo</Button>
          {st.photoId && <Button small variant="outline" onClick={() => { attachmentsRepo.remove(st.photoId!); save({ photoId: undefined }); toast('Motif géométrique rétabli'); }}>Utiliser le motif</Button>}
        </div>
      </Card>

      <SectionTitle>Identité</SectionTitle>
      <div className="space-y-3">{text('name', false, 'Nom ou prénom')}{text('track', false, 'Filière')}{text('year', false, 'Année d’étude')}{text('identityPhrase', false, 'Phrase d’identité')}{text('personalGoals', true, 'Objectifs personnels')}{text('academicGoals', true, 'Objectifs académiques')}</div>

      <SectionTitle>Statistiques cumulées</SectionTitle>
      <div className="grid grid-cols-3 gap-2"><Stat label="Révisions" value={stats.revisions} /><Stat label="Tâches faites" value={stats.tasksDone} /><Stat label="Habitudes" value={stats.habitsDone} /><Stat label="Pages lues" value={stats.pagesRead} /><Stat label="Projets achevés" value={stats.projectsDone} /><Stat label="Objectifs atteints" value={stats.goalsDone} /></div>
      <SectionTitle>Records</SectionTitle>
      <ul className="text-sm space-y-1">
        <li>Plus longue chaîne d’habitude : <b>{rec.longestHabitStreak ? `${rec.longestHabitStreak.days} j (${rec.longestHabitStreak.name})` : '—'}</b></li>
        <li>Meilleur jour de révisions : <b>{rec.bestDayRevisions ? `${rec.bestDayRevisions.count} le ${formatShort(rec.bestDayRevisions.date)}` : '—'}</b></li>
        <li>Meilleur score TOEIC : <b>{rec.bestToeic ?? '—'}{rec.bestToeic ? ' / 990' : ''}</b></li>
        <li>Plus long livre terminé : <b>{rec.longestBook ? `${rec.longestBook.title} (${rec.longestBook.pages} p.)` : '—'}</b></li></ul>

      <SectionTitle>Préférences</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        <Field id="p-theme" label="Thème"><select id="p-theme" className="input" value={st.theme} onChange={(e) => save({ theme: e.target.value as Settings['theme'] })}><option value="system">Système</option><option value="light">Clair</option><option value="dark">Sombre</option></select></Field>
        <Field id="p-week" label="Début de semaine"><select id="p-week" className="input" value={st.weekStart} onChange={(e) => save({ weekStart: Number(e.target.value) as 1 | 7 })}><option value={1}>Lundi</option><option value={7}>Dimanche</option></select></Field>
        <Field id="p-cur" label="Devise"><input id="p-cur" className="input" key={st.currency} defaultValue={st.currency} maxLength={8} onBlur={(e) => { const v = e.target.value.trim(); if (!v) { e.target.value = st.currency; return toast('La devise ne peut pas être vide', 'error'); } if (v !== st.currency) save({ currency: v }); }} /></Field>
        {num('targetAverage', 'Moyenne cible (/20)', 0, 20, 0.5)}
        {num('stagnationDays', 'Stagnation après (jours)', 3, 365)}
      </div>
      <details className="mt-3"><summary className="text-sm font-semibold cursor-pointer">Paramètres de santé (estimations)</summary>
        <div className="grid grid-cols-2 gap-3 mt-3">
          {num('age', 'Âge', 10, 110)}{num('heightCm', 'Taille (cm)', 100, 250)}
          <Field id="p-sex" label="Sexe (formule)"><select id="p-sex" className="input" value={st.sex} onChange={(e) => save({ sex: e.target.value as Settings['sex'] })}><option value="na">Non précisé</option><option value="m">Homme</option><option value="f">Femme</option></select></Field>
          <Field id="p-act" label="Activité"><select id="p-act" className="input" value={st.activity} onChange={(e) => save({ activity: e.target.value as Settings['activity'] })}><option value="low">Faible</option><option value="moderate">Modérée</option><option value="high">Élevée</option></select></Field></div></details>

      <SectionTitle>Notifications et rappels</SectionTitle>
      <Card>
        <Toggle label="Activer les rappels" checked={st.notifEnabled} onChange={async (v) => { if (v && perm !== 'granted') { const r = await requestPermission(); setPerm(r); if (r === 'denied') toast('Permission refusée : autorisez les notifications dans les réglages Android.', 'error'); } setNotif({ notifEnabled: v }); }} />
        <p className="text-xs text-mute mt-2">{nativeNote || (perm === 'granted' ? 'Autorisation accordée.' : perm === 'denied' ? 'Autorisation refusée : ouvrez Réglages Android › Applications › MIRAGE › Notifications.' : 'Autorisation non demandée.')}</p>
        {st.notifEnabled && <div className="mt-3 space-y-3">
          <Field id="p-daily" label="Rappel quotidien (briefing)"><input id="p-daily" type="time" className="input" value={st.dailyTime} onChange={(e) => e.target.value && setNotif({ dailyTime: e.target.value })} /></Field>
          <Toggle label="Révisions" checked={st.notifReviews} onChange={(v) => setNotif({ notifReviews: v })} />
          <Toggle label="Devoirs (TD)" checked={st.notifHomework} onChange={(v) => setNotif({ notifHomework: v })} />
          <Toggle label="Examens (J-7, J-3, J-1)" checked={st.notifExams} onChange={(v) => setNotif({ notifExams: v })} />
          <Toggle label="Habitudes" checked={st.notifHabits} onChange={(v) => setNotif({ notifHabits: v })} />
          <Toggle label="Relecture des résumés de livres" checked={st.notifBooks} onChange={(v) => setNotif({ notifBooks: v })} />
          <div><div className="label">Pause (vacances)</div><div className="grid grid-cols-2 gap-2"><input type="date" aria-label="Début des vacances" className="input" value={st.vacationStart ?? ''} onChange={(e) => setNotif({ vacationStart: e.target.value || undefined })} /><input type="date" aria-label="Fin des vacances" className="input" value={st.vacationEnd ?? ''} min={st.vacationStart} onChange={(e) => setNotif({ vacationEnd: e.target.value || undefined })} /></div>
            <p className="text-xs text-mute mt-1">Aucun rappel n’est envoyé entre ces deux dates.</p></div>
          {isNative() && <div className="text-sm"><b>Alarmes exactes :</b> {exact === 'granted' ? 'autorisées' : 'non autorisées — les rappels peuvent arriver avec quelques minutes de décalage.'}
            {exact !== 'granted' && exact !== 'unsupported' && <Button small variant="outline" className="ml-2" onClick={() => openExactAlarmSettings()}>Réglages Android</Button>}</div>}
          <Button small variant="soft" onClick={resync}>Reprogrammer maintenant</Button>
          {syncMsg && <p className="text-xs text-mute" role="status">{syncMsg}</p>}
          <p className="text-xs text-mute">Android et certains fabricants (économie de batterie) peuvent retarder ou bloquer des notifications : MIRAGE ne peut pas garantir leur réception. Si besoin, désactivez l’optimisation de batterie pour MIRAGE.</p>
        </div>}
      </Card>

      <SectionTitle>Sauvegarde et restauration</SectionTitle>
      <Card>
        <p className="text-sm text-mute">Vos données restent sur cet appareil. Exportez régulièrement un fichier de sauvegarde (données et pièces jointes).{st.lastBackupAt && <> Dernière sauvegarde : <b>{formatShort(dayOfIso(st.lastBackupAt))}</b>.</>}</p>
        <div className="grid grid-cols-2 gap-2 mt-3"><Button icon={<Download size={16} />} disabled={busy} onClick={doExport}>Exporter</Button>
          <Button variant="outline" icon={<Upload size={16} />} disabled={busy} onClick={() => fileRef.current?.click()}>Importer</Button></div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Fichier de sauvegarde" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void onPick(f); }} />
      </Card>

      <SectionTitle>Données de démonstration</SectionTitle>
      <Card><p className="text-sm text-mute">Un petit jeu d’exemples (marqués « exemple ») pour découvrir MIRAGE. Il se supprime en un clic sans toucher à vos propres données.</p>
        {demo ? <Button className="mt-3" variant="outline" onClick={async () => { if (await confirm({ title: 'Supprimer les exemples ?', confirmLabel: 'Supprimer', danger: true, message: 'Seules les données marquées « exemple » seront supprimées.' })) { const n = clearDemo(); toast(`${n} élément(s) supprimé(s)`); void resync(); } }}>Supprimer les données de démonstration</Button>
          : <Button className="mt-3" variant="outline" onClick={() => { const n = seedDemo(today); toast(n ? `${n} exemples ajoutés` : 'Déjà présents'); }}>Charger des exemples</Button>}</Card>

      <SectionTitle>Application</SectionTitle>
      <Link to="/apropos" className="card-pad flex items-center gap-3 hover:border-brand transition"><Info size={20} className="text-brand" /><span className="grow font-semibold">À propos de MIRAGE</span><span className="text-xs text-mute">v{APP.version}</span><ChevronRight size={18} className="text-mute" /></Link>
      <p className="text-center text-xs text-mute mt-6">© {APP.creator} — {APP.name}</p>

      <Modal open={!!pending} onClose={() => setPending(null)} title="Importer une sauvegarde"
        footer={pending?.v.ok ? <><Button variant="outline" onClick={() => setPending(null)}>Annuler</Button><Button variant="soft" disabled={busy} onClick={() => doRestore('merge')}>Fusionner</Button><Button disabled={busy} onClick={() => doRestore('replace')}>Remplacer tout</Button></> : <Button onClick={() => setPending(null)}>Fermer</Button>}>
        {pending && (pending.v.ok ? <div className="text-sm space-y-2">
          <p>Fichier : <b>{pending.name}</b></p><p>{pending.v.totalRows} enregistrement(s) et {pending.v.attachments} pièce(s) jointe(s) — sauvegarde du {pending.v.file ? formatShort(dayOfIso(pending.v.file.exportedAt)) : ''}.</p>
          <p>Par rapport à cet appareil : <b>{pending.c.added}</b> nouveaux, <b>{pending.c.conflicts}</b> en conflit (contenu différent), <b>{pending.c.same}</b> identiques.</p>
          {pending.v.warnings.map((w) => <p key={w} className="text-warn">⚠ {w}</p>)}
          <p className="text-mute"><b>Fusionner</b> garde vos données et ajoute celles du fichier ; en cas de conflit, la version la plus récente l’emporte. <b>Remplacer tout</b> efface les données actuelles (confirmation demandée).</p></div>
          : <div className="text-sm space-y-1"><p className="font-bold text-bad">Ce fichier ne peut pas être importé :</p><ul className="list-disc pl-5">{pending.v.errors.map((e) => <li key={e}>{e}</li>)}</ul><p className="text-mute">Aucune donnée n’a été modifiée.</p></div>)}
      </Modal>
    </div>
  );
}
