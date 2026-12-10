import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { PersonalReview, ReviewKind } from '@/types';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Button, Card, Empty, Modal } from '@/components/common/ui';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { REVIEW_FIELDS, REVIEW_LABELS, generateReview, reviewPeriod } from '@/services/analytics/reviews';
import { formatShort } from '@/utils/date';

const KINDS: ReviewKind[] = ['daily', 'weekly', 'monthly', 'quarterly'];

/** Revues personnelles : générées depuis les données de la période, puis entièrement modifiables. */
export function ReviewsTab() {
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [kind, setKind] = useState<ReviewKind>('daily');
  const [draft, setDraft] = useState<{ id?: string; kind: ReviewKind; periodStart: string; periodEnd: string; fields: Record<string, string>; stats: Record<string, number | string> } | null>(null);
  const list = s.personalReviews.filter((r) => r.kind === kind).sort((a, b) => b.periodStart.localeCompare(a.periodStart));

  function create() {
    const { start } = reviewPeriod(kind, today, s.settings.weekStart);
    const existing = s.personalReviews.find((r) => r.kind === kind && r.periodStart === start);
    if (existing) return setDraft({ ...existing });
    setDraft(generateReview(s, kind, today));
  }
  function regenerate() {
    if (!draft) return;
    const g = generateReview(s, draft.kind, draft.periodStart);
    // Régénère uniquement les champs automatiques ; conserve ce que l'utilisateur a écrit dans les autres
    const fields = { ...draft.fields };
    for (const f of REVIEW_FIELDS[draft.kind]) if (f.auto) fields[f.key] = g.fields[f.key];
    setDraft({ ...draft, fields, stats: g.stats });
    toast('Champs automatiques actualisés');
  }
  function save() {
    if (!draft) return;
    const { id, ...data } = draft;
    if (id) getDb().update('personalReviews', id, data as Partial<PersonalReview>); else getDb().insert('personalReviews', data as never);
    toast('Revue enregistrée'); setDraft(null);
  }
  const title = (r: { kind: ReviewKind; periodStart: string; periodEnd: string }) => r.periodStart === r.periodEnd ? formatShort(r.periodStart) : `${formatShort(r.periodStart)} → ${formatShort(r.periodEnd)}`;

  return (
    <div>
      <div role="tablist" className="grid grid-cols-4 gap-1 mb-4">{KINDS.map((k) => <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={'h-10 text-xs font-bold rounded-[3px] border ' + (kind === k ? 'bg-brand text-white border-brand' : 'border-line text-mute')}>{REVIEW_LABELS[k]}</button>)}</div>
      <Button className="w-full" icon={<Plus size={18} />} onClick={create}>Revue {REVIEW_LABELS[kind].toLowerCase()} de la période en cours</Button>
      <p className="text-xs text-mute mt-2">Les champs sont pré-remplis à partir de vos données réelles ; vous pouvez tout modifier.</p>
      <div className="mt-4">
        {list.length === 0 ? <Empty title="Aucune revue de ce type" hint="Créez votre première revue pour faire le point." /> : (
          <ul className="space-y-2">{list.map((r) => <li key={r.id}><Card onClick={() => setDraft({ ...r })}><div className="font-semibold">{REVIEW_LABELS[r.kind]} — {title(r)}</div><div className="text-sm text-mute line-clamp-2">{Object.values(r.fields).filter(Boolean)[0]}</div></Card></li>)}</ul>
        )}
      </div>

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft ? `Revue ${REVIEW_LABELS[draft.kind].toLowerCase()} — ${title(draft)}` : ''} wide
        footer={<>{draft?.id && <button className="btn text-bad mr-auto" onClick={async () => { if (draft.id && await del('personalReviews', draft.id, 'cette revue')) setDraft(null); }}>Supprimer</button>}<Button variant="outline" onClick={regenerate}>Actualiser les données</Button><Button onClick={save}>Enregistrer</Button></>}>
        {draft && <div className="space-y-4">
          {REVIEW_FIELDS[draft.kind].map((f) => (
            <div key={f.key}><label className="label" htmlFor={`rv-${f.key}`}>{f.label}{f.auto && <span className="ml-2 chip">auto</span>}</label>
              <textarea id={`rv-${f.key}`} className="input" rows={4} placeholder={f.hint} value={draft.fields[f.key] ?? ''} onChange={(e) => setDraft({ ...draft, fields: { ...draft.fields, [f.key]: e.target.value } })} /></div>))}
        </div>}
      </Modal>
    </div>
  );
}
