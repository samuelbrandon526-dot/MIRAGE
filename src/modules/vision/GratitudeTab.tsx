import { useState } from 'react';
import { ChevronLeft, ChevronRight, Dices } from 'lucide-react';
import type { GratitudeEntry } from '@/types';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { Button, Card, cx, Empty, IconButton, SectionTitle } from '@/components/common/ui';
import { AttachmentImage } from '@/components/common/Attachment';
import { FormModal } from '@/components/forms/FormModal';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { addDays, addMonths, daysInRange, endOfMonth, formatLong, formatMonth, startOfMonth, startOfWeek, parseDate, DAY_SHORT } from '@/utils/date';

/** Une entrée de gratitude par jour (modifiable), calendrier, historique et relecture aléatoire. */
export function GratitudeTab() {
  const entries = useTable('gratitude');
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const [month, setMonth] = useState(today);
  const [dayOpen, setDayOpen] = useState<string | null>(null);
  const [random, setRandom] = useState<GratitudeEntry | null>(null);
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const cur = dayOpen ? byDate.get(dayOpen) : undefined;
  const first = startOfMonth(month);
  const days = daysInRange(startOfWeek(first, 1), addDays(startOfWeek(first, 1), 41));
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
  const streak = (() => { let n = 0; let d = byDate.has(today) ? today : addDays(today, -1); while (byDate.has(d)) { n++; d = addDays(d, -1); } return n; })();

  return (
    <div>
      <Card accent>
        <div className="flex justify-between items-center gap-2">
          <div><div className="font-bold">{byDate.has(today) ? 'Gratitude du jour enregistrée ✓' : 'De quoi êtes-vous reconnaissant aujourd’hui ?'}</div><div className="text-xs text-mute">{streak > 0 ? `${streak} jour(s) d’affilée` : 'Une entrée par jour'}</div></div>
          <Button onClick={() => setDayOpen(today)}>{byDate.has(today) ? 'Modifier' : 'Écrire'}</Button>
        </div>
      </Card>

      <SectionTitle>Calendrier</SectionTitle>
      <div className="flex items-center justify-between mb-2"><IconButton label="Mois précédent" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft /></IconButton><b className="capitalize">{formatMonth(month)}</b><IconButton label="Mois suivant" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight /></IconButton></div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-mute mb-1">{DAY_SHORT.map((d) => <div key={d}>{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const inMonth = d >= first && d <= endOfMonth(first);
          const has = byDate.has(d);
          const future = d > today;
          return <button key={d} disabled={future} aria-label={`${formatLong(d)}${has ? ' : entrée enregistrée' : ''}`} onClick={() => setDayOpen(d)}
            className={cx('h-10 text-sm rounded-[3px] border transition', !inMonth && 'opacity-30', has ? 'bg-brand text-white border-brand font-bold' : 'border-line hover:bg-surface2', d === today && !has && 'border-brand', future && 'opacity-30 cursor-not-allowed')}>{parseDate(d).getDate()}</button>;
        })}
      </div>

      <SectionTitle action={entries.length > 0 ? <Button small variant="soft" icon={<Dices size={16} />} onClick={() => setRandom(entries[Math.floor(Math.random() * entries.length)])}>Relire au hasard</Button> : undefined}>Historique</SectionTitle>
      {random && <Card className="mb-3 !border-brand"><div className="text-xs text-mute mb-1">{formatLong(random.date)}</div><p className="whitespace-pre-wrap">{random.text}</p>{random.photoId && <AttachmentImage id={random.photoId} className="mt-2 w-full max-h-60 object-cover rounded-geo" />}</Card>}
      {sorted.length === 0 ? <Empty title="Aucune entrée" hint="Notez chaque jour une chose pour laquelle vous êtes reconnaissant." /> : (
        <ul className="space-y-2">{sorted.slice(0, 30).map((e) => <li key={e.id}><Card onClick={() => setDayOpen(e.date)}><div className="text-xs text-mute">{formatLong(e.date)}</div><p className="whitespace-pre-wrap line-clamp-3">{e.text}</p></Card></li>)}</ul>
      )}

      <FormModal open={!!dayOpen} title={dayOpen ? `Gratitude — ${formatLong(dayOpen)}` : ''} fields={[{ name: 'text', label: 'Je suis reconnaissant pour…', type: 'textarea', required: true }, { name: 'photoId', label: 'Photo (facultatif)', type: 'image' }]}
        initial={cur ?? {}} onClose={() => setDayOpen(null)}
        extraActions={cur ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del('gratitude', cur.id, `Gratitude du ${cur.date}`)) setDayOpen(null); }}>Supprimer</button> : undefined}
        onSubmit={(v) => { const db = getDb(); if (cur) db.update('gratitude', cur.id, v as Partial<GratitudeEntry>); else db.insert('gratitude', { ...v, date: dayOpen! } as never); toast('Gratitude enregistrée'); setDayOpen(null); }} />
    </div>
  );
}
