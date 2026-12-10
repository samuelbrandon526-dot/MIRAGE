import { useState } from 'react';
import { ExternalLink, Pencil, Plus, Wrench } from 'lucide-react';
import type { Skill } from '@/types';
import { getDb } from '@/database/database';
import { uid } from '@/utils/id';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Button, Card, Empty, Modal, PageHeader, ProgressBar } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { LineChart } from '@/components/charts/charts';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { logSkill } from '@/services/actions';
import { formatShort } from '@/utils/date';

const SUGGESTED = ['Python', 'Arduino', 'Automatisme', 'Électricité', 'Anglais'];

export function SkillsPage() {
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [editing, setEditing] = useState<Skill | undefined>();
  const [open, setOpen] = useState(false);
  const [logFor, setLogFor] = useState<Skill | null>(null);
  const [lv, setLv] = useState(0);
  const [hrs, setHrs] = useState('');
  const [lnote, setLnote] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [res, setRes] = useState({ label: '', url: '' });

  const fields: FieldDef[] = [
    { name: 'name', label: 'Compétence', type: 'text', required: true, placeholder: SUGGESTED.join(', ') + '…' },
    { name: 'level', label: 'Niveau (0–100)', type: 'number', min: 0, max: 100, required: true, half: true },
    { name: 'hours', label: 'Heures de pratique', type: 'number', min: 0, step: 0.5, half: true, hint: 'Saisies par vous, jamais estimées.' },
    { name: 'description', label: 'Description', type: 'textarea' },
  ];

  const current = openId ? s.skills.find((k) => k.id === openId) : undefined;
  return (
    <div>
      <PageHeader title="Compétences" subtitle="Niveau ajustable à la main, heures saisies par vous." action={<Button icon={<Plus size={18} />} onClick={() => { setEditing(undefined); setOpen(true); }}>Compétence</Button>} />
      {s.skills.length === 0 ? <Empty icon={<Wrench />} title="Aucune compétence" hint={`Suggestions : ${SUGGESTED.join(', ')}.`} /> : (
        <ul className="space-y-3">{[...s.skills].sort((a, b) => b.level - a.level).map((k) => (
          <li key={k.id} className="card-pad">
            <div className="flex items-center gap-2"><button className="font-semibold grow text-left" onClick={() => setOpenId(k.id)}>{k.name}</button><span className="font-bold text-brand">{k.level}/100</span>
              <button aria-label={`Modifier ${k.name}`} className="p-2 text-mute hover:text-ink" onClick={() => { setEditing(k); setOpen(true); }}><Pencil size={16} /></button></div>
            <ProgressBar value={k.level} label={`Niveau de ${k.name}`} />
            <div className="flex justify-between items-center mt-2 text-xs text-mute"><span>{k.hours} h de pratique</span><Button small variant="soft" onClick={() => { setLogFor(k); setLv(k.level); setHrs(''); setLnote(''); }}>Enregistrer une séance</Button></div>
          </li>))}</ul>)}

      <FormModal open={open} title={editing ? 'Modifier la compétence' : 'Nouvelle compétence'} fields={fields} initial={{ level: 0, hours: 0, ...(editing ?? {}) }} onClose={() => setOpen(false)}
        extraActions={editing ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('skills', editing.id, editing.name, 'Son historique est supprimé aussi.')) setOpen(false); }}>Supprimer</button> : undefined}
        onSubmit={(v) => {
          if (editing) {
            if (Number(v.level) !== editing.level) logSkill(editing.id, Number(v.level), 0, 'Niveau ajusté', today);
            getDb().update('skills', editing.id, { name: v.name, description: v.description, hours: Number(v.hours ?? 0) });
          } else getDb().insert('skills', { name: v.name, description: v.description, level: Number(v.level), hours: Number(v.hours ?? 0), resources: [], projectIds: [] } as never);
          toast('Compétence enregistrée'); setOpen(false);
        }} />

      <Modal open={!!logFor} onClose={() => setLogFor(null)} title={logFor ? `Séance : ${logFor.name}` : ''}
        footer={<><Button variant="outline" onClick={() => setLogFor(null)}>Annuler</Button><Button onClick={() => { if (!logFor) return; const h = hrs === '' ? 0 : Number(hrs); if (!Number.isFinite(h) || h < 0) return toast('Heures invalides', 'error'); logSkill(logFor.id, lv, h, lnote || undefined, today); toast('Séance enregistrée'); setLogFor(null); }}>Enregistrer</Button></>}>
        <label className="label" htmlFor="sl">Niveau actuel : {lv}/100</label><input id="sl" type="range" min={0} max={100} value={lv} onChange={(e) => setLv(Number(e.target.value))} className="w-full accent-[rgb(var(--brand))]" />
        <label className="label mt-3" htmlFor="sh">Heures pratiquées (facultatif)</label><input id="sh" className="input" type="number" min={0} step={0.5} inputMode="decimal" value={hrs} onChange={(e) => setHrs(e.target.value)} />
        <label className="label mt-3" htmlFor="sn">Note</label><input id="sn" className="input" value={lnote} onChange={(e) => setLnote(e.target.value)} />
      </Modal>

      <Modal open={!!current} onClose={() => setOpenId(null)} title={current?.name ?? ''} wide>
        {current && (() => {
          const logs = s.skillLogs.filter((l) => l.skillId === current.id).sort((a, b) => a.date.localeCompare(b.date));
          const projects = s.projects;
          const linked = new Set(current.projectIds ?? []);
          return <div className="space-y-4 text-sm">
            <Card>{logs.length >= 2 ? <LineChart points={logs.map((l) => ({ label: formatShort(l.date), value: l.level }))} max={100} ariaLabel={`Courbe de ${current.name}`} /> : <p className="text-mute">La courbe apparaît après deux enregistrements de niveau.</p>}</Card>
            <div><div className="font-bold mb-1">Projets associés</div>{projects.length === 0 ? <p className="text-mute">Aucun projet.</p> : <div className="flex flex-wrap gap-2">{projects.map((p) => <button key={p.id} aria-pressed={linked.has(p.id)} className={'chip ' + (linked.has(p.id) ? 'bg-brand text-white' : '')} onClick={() => { const n = new Set(linked); n.has(p.id) ? n.delete(p.id) : n.add(p.id); getDb().update('skills', current.id, { projectIds: [...n] }); }}>{p.name}</button>)}</div>}</div>
            <div><div className="font-bold mb-1">Ressources</div>
              <ul className="space-y-1">{current.resources.map((r) => <li key={r.id} className="flex gap-2 items-center"><span className="grow truncate">{r.label}</span>{r.url && <a href={r.url} target="_blank" rel="noreferrer noopener" aria-label={`Ouvrir ${r.label}`} className="text-brand"><ExternalLink size={14} /></a>}<button className="text-mute hover:text-bad" aria-label={`Retirer ${r.label}`} onClick={() => getDb().update('skills', current.id, { resources: current.resources.filter((x) => x.id !== r.id) })}>✕</button></li>)}</ul>
              <form className="flex gap-2 mt-2 flex-wrap" onSubmit={(e) => { e.preventDefault(); if (!res.label.trim()) return; getDb().update('skills', current.id, { resources: [...current.resources, { id: uid(), label: res.label.trim(), url: res.url.trim() || undefined }] }); setRes({ label: '', url: '' }); }}>
                <input className="input grow min-w-[8rem]" aria-label="Nom de la ressource" placeholder="Ressource" value={res.label} onChange={(e) => setRes({ ...res, label: e.target.value })} />
                <input className="input grow min-w-[8rem]" type="url" aria-label="Lien" placeholder="https://… (facultatif)" value={res.url} onChange={(e) => setRes({ ...res, url: e.target.value })} /><Button type="submit" variant="soft">Ajouter</Button></form></div>
            <div><div className="font-bold mb-1">Historique</div>{logs.length === 0 ? <p className="text-mute">Aucun enregistrement.</p> : <ul>{[...logs].reverse().map((l) => <li key={l.id}>{formatShort(l.date)} : niveau {l.level}{l.hoursAdded ? `, +${l.hoursAdded} h` : ''}{l.note ? ` — ${l.note}` : ''}</li>)}</ul>}</div>
          </div>;
        })()}
      </Modal>
    </div>
  );
}
