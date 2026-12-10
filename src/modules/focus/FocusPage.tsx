import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, Pause, Play } from 'lucide-react';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { Badge, Button, Card, Empty, PageHeader, SectionTitle } from '@/components/common/ui';
import { useToast } from '@/app/providers/feedback';
import { setTaskStatus } from '@/services/actions';
import { isoNow, formatShort, dayOfIso } from '@/utils/date';

const elapsed = (from: string, to: number) => { const m = Math.max(0, Math.floor((to - new Date(from).getTime()) / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

/** Mode Focus : un seul écran, sans distraction, sans minuteur imposé. Le temps écoulé est informatif. */
export function FocusPage() {
  const s = useSnapshot();
  const toast = useToast();
  const [taskId, setTaskId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [now, setNow] = useState(Date.now());
  const running = s.focusSessions.find((f) => f.status === 'running');
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState('');

  useEffect(() => { if (!running) return; setNotes(running.workNotes ?? ''); setResult(running.result ?? ''); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [running?.id]);
  useEffect(() => { if (!running) return; const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, [running]);
  // Enregistrement automatique des notes de travail (pas de perte si l'app est fermée)
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => { if (notes !== (running.workNotes ?? '') || result !== (running.result ?? '')) getDb().update('focusSessions', running.id, { workNotes: notes, result }); }, 600);
    return () => clearTimeout(t);
  }, [notes, result, running]);

  const openTasks = s.tasks.filter((t) => t.status !== 'done').sort((a, b) => a.priority - b.priority || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'));

  function start() {
    const t = s.tasks.find((x) => x.id === taskId);
    const pid = projectId || t?.projectId || undefined;
    getDb().insert('focusSessions', { taskId: taskId || undefined, projectId: pid, startedAt: isoNow(), status: 'running' } as never);
    if (t && t.status === 'todo') setTaskStatus(t, 'doing');
  }
  function finish(status: 'finished' | 'interrupted') {
    if (!running) return;
    getDb().update('focusSessions', running.id, { status, endedAt: isoNow(), workNotes: notes, result });
    toast(status === 'finished' ? 'Session terminée' : 'Session interrompue (notes conservées)');
  }

  if (running) {
    const task = s.tasks.find((t) => t.id === running.taskId);
    const project = s.projects.find((p) => p.id === running.projectId);
    const relNotes = s.notes.filter((n) => n.links?.some((l) => l.type === 'project' && l.id === project?.id));
    return (
      <div className="max-w-xl mx-auto">
        <div className="text-xs font-bold tracking-widest text-brand">MODE FOCUS · {elapsed(running.startedAt, now)}</div>
        <h1 className="text-2xl font-bold mt-1 break-words">{task?.title ?? project?.name ?? 'Session libre'}</h1>
        {task && project && <p className="text-sm text-mute">Projet : {project.name}</p>}
        <label className="label mt-5" htmlFor="fw">Notes de travail</label>
        <textarea id="fw" className="input" rows={7} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Idées, blocages, avancées…" />
        <label className="label mt-3" htmlFor="fr">Résultat (à saisir vous-même)</label>
        <textarea id="fr" className="input" rows={2} value={result} onChange={(e) => setResult(e.target.value)} placeholder="Ce qui a été accompli" />
        {(project?.resources.length || relNotes.length) ? <details className="mt-4"><summary className="text-sm cursor-pointer text-mute">Ressources et notes associées</summary>
          <ul className="mt-2 space-y-1 text-sm">{project?.resources.map((r) => <li key={r.id}>{r.url ? <a className="text-brand inline-flex items-center gap-1" href={r.url} target="_blank" rel="noreferrer noopener">{r.label}<ExternalLink size={12} /></a> : r.label}</li>)}
            {relNotes.map((n) => <li key={n.id}><Link className="text-brand" to={`/plus/notes/${n.id}`}>{n.title}</Link></li>)}</ul></details> : null}
        <div className="grid grid-cols-2 gap-2 mt-6">
          <Button variant="outline" icon={<Pause size={16} />} onClick={() => finish('interrupted')}>Interrompre</Button>
          <Button icon={<Check size={16} />} onClick={() => finish('finished')}>Terminer la session</Button></div>
        {task && task.status !== 'done' && <Button className="w-full mt-2" variant="soft" onClick={() => { setTaskStatus(task, 'done'); finish('finished'); }}>Terminer la session et la tâche</Button>}
      </div>
    );
  }

  const past = s.focusSessions.filter((f) => f.status !== 'running').sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 10);
  return (
    <div>
      <PageHeader title="Mode Focus" subtitle="Une chose à la fois. Aucun minuteur imposé." />
      <Card>
        <label className="label" htmlFor="ft">Tâche</label>
        <select id="ft" className="input" value={taskId} onChange={(e) => { setTaskId(e.target.value); const t = s.tasks.find((x) => x.id === e.target.value); if (t?.projectId) setProjectId(t.projectId); }}>
          <option value="">— Aucune tâche précise —</option>{openTasks.map((t) => <option key={t.id} value={t.id}>{t.title}{t.dueDate ? ` (${formatShort(t.dueDate)})` : ''}</option>)}</select>
        <label className="label mt-3" htmlFor="fp">Projet</label>
        <select id="fp" className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">— Aucun projet —</option>{s.projects.filter((p) => p.status !== 'done').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <Button className="w-full mt-4" icon={<Play size={16} />} onClick={start}>Commencer</Button>
        <p className="text-xs text-mute mt-2">Choisir une tâche ou un projet est facultatif. Les éléments non essentiels sont masqués pendant la session.</p>
      </Card>
      <SectionTitle>Sessions récentes</SectionTitle>
      {past.length === 0 ? <Empty title="Aucune session" /> : <ul className="space-y-2">{past.map((f) => {
        const t = s.tasks.find((x) => x.id === f.taskId); const p = s.projects.find((x) => x.id === f.projectId);
        return <li key={f.id} className="card-pad"><div className="flex justify-between gap-2"><span className="font-medium">{t?.title ?? p?.name ?? 'Session libre'}</span><Badge tone={f.status === 'finished' ? 'ok' : 'warn'}>{f.status === 'finished' ? 'Terminée' : 'Interrompue'}</Badge></div>
          <div className="text-xs text-mute">{formatShort(dayOfIso(f.startedAt))}{f.endedAt && ` · ${elapsed(f.startedAt, new Date(f.endedAt).getTime())}`}</div>{f.result && <p className="text-sm mt-1">{f.result}</p>}</li>; })}</ul>}
    </div>
  );
}
