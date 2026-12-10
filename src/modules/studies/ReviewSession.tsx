import { useMemo, useState } from 'react';
import { Check, Eye, RotateCcw } from 'lucide-react';
import { getDb } from '@/database/database';
import { Button, Card, Modal, ProgressBar, cx } from '@/components/common/ui';
import { RATING_LABELS, previewIntervals } from '@/services/analytics/srs';
import { reviewItem } from '@/services/actions';
import { useToday } from '@/hooks/useToday';
import type { Rating } from '@/types';

export interface ReviewRef { type: 'chapter' | 'flashcard'; id: string }

const TONES: Record<Rating, string> = { easy: 'bg-ok text-white', medium: 'bg-brand text-white', hard: 'bg-warn text-white', forgot: 'bg-bad text-white' };

/** Session de révision : on teste d'abord sa mémoire, on révèle ensuite, puis on évalue (Facile / Moyen / Difficile / Oublié). */
export function ReviewSession({ open, items, onClose, title = 'Session de révision' }: { open: boolean; items: ReviewRef[]; onClose: () => void; title?: string }) {
  const today = useToday();
  const queue = useMemo(() => items, [items]);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [tally, setTally] = useState<Record<Rating, number>>({ easy: 0, medium: 0, hard: 0, forgot: 0 });

  const finished = i >= queue.length;
  const ref = queue[i];
  const db = getDb();
  const item = ref ? (ref.type === 'chapter' ? db.get('chapters', ref.id) : db.get('flashcards', ref.id)) : undefined;
  const subject = item ? db.get('subjects', item.subjectId)?.name : undefined;

  function close() { setI(0); setShown(false); setTally({ easy: 0, medium: 0, hard: 0, forgot: 0 }); onClose(); }
  function rate(r: Rating) {
    if (!ref) return;
    reviewItem(ref.type, ref.id, r, today);
    setTally((t) => ({ ...t, [r]: t[r] + 1 }));
    setShown(false);
    setI((x) => x + 1);
  }
  const preview = item ? previewIntervals(item, today) : undefined;

  return (
    <Modal open={open} onClose={close} title={title} wide>
      {queue.length === 0 ? <p className="text-mute">Rien à réviser pour le moment.</p> : finished ? (
        <div className="text-center py-6">
          <Check className="mx-auto text-ok mb-2" size={40} />
          <h3 className="text-xl font-extrabold mb-1">Session terminée</h3>
          <p className="text-mute mb-4">{queue.length} élément(s) révisé(s).</p>
          <div className="grid grid-cols-4 gap-2 mb-5 text-sm">{(Object.keys(RATING_LABELS) as Rating[]).map((r) => <div key={r} className="card-pad !p-2"><div className="text-lg font-extrabold">{tally[r]}</div><div className="text-xs text-mute">{RATING_LABELS[r]}</div></div>)}</div>
          <Button onClick={close}>Fermer</Button>
        </div>
      ) : !item ? (
        <div><p className="text-mute mb-3">Cet élément n’existe plus.</p><Button onClick={() => setI(i + 1)}>Suivant</Button></div>
      ) : (
        <div>
          <div className="flex items-center justify-between text-xs text-mute mb-1"><span>{i + 1} / {queue.length}</span>{subject && <span>{subject}</span>}</div>
          <ProgressBar value={(i / queue.length) * 100} label="Avancement de la session" />
          <Card className="mt-4 min-h-[180px]">
            {ref.type === 'flashcard' ? (
              <>
                <div className="section-title mb-2">Question</div>
                <p className="text-xl font-bold whitespace-pre-wrap">{(item as { question: string }).question}</p>
                {shown ? <div className="mt-4 pt-4 border-t border-line"><div className="section-title mb-2">Réponse</div><p className="text-lg whitespace-pre-wrap">{(item as { answer: string }).answer}</p></div>
                  : <p className="text-sm text-mute mt-4">Essayez de répondre de mémoire, puis révélez la réponse.</p>}
              </>
            ) : (
              <ChapterFace id={ref.id} shown={shown} />
            )}
          </Card>
          {!shown ? (
            <Button className="w-full mt-4" icon={<Eye size={18} />} onClick={() => setShown(true)}>Révéler</Button>
          ) : (
            <div className="grid grid-cols-2 gap-2 mt-4">
              {(Object.keys(RATING_LABELS) as Rating[]).map((r) => (
                <button key={r} onClick={() => rate(r)} className={cx('btn flex-col !h-auto py-2', TONES[r])}>
                  <span>{RATING_LABELS[r]}</span><span className="text-xs font-normal opacity-90">revu dans J+{preview?.[r]}</span>
                </button>
              ))}
            </div>
          )}
          {shown && <p className="text-xs text-mute mt-3 flex items-center gap-1"><RotateCcw size={12} />« Oublié » reprogramme l’élément dès demain et recule dans le cycle.</p>}
        </div>
      )}
    </Modal>
  );
}

function ChapterFace({ id, shown }: { id: string; shown: boolean }) {
  const c = getDb().get('chapters', id);
  if (!c) return null;
  return (
    <>
      <div className="section-title mb-2">Chapitre</div>
      <p className="text-xl font-bold">{c.title}</p>
      {c.description && <p className="text-sm text-mute mt-1">{c.description}</p>}
      {!!c.recallQuestions?.length && <div className="mt-3"><div className="text-sm font-semibold mb-1">Questions de rappel</div><ul className="list-disc pl-5 text-sm space-y-1">{c.recallQuestions.map((q, k) => <li key={k}>{q}</li>)}</ul></div>}
      {!shown && <p className="text-sm text-mute mt-4">Rappelez-vous l’essentiel du chapitre, puis révélez le contenu pour vous évaluer.</p>}
      {shown && (
        <div className="mt-4 pt-4 border-t border-line space-y-3 text-sm">
          {c.summary && <div><div className="font-semibold">Résumé</div><p className="whitespace-pre-wrap">{c.summary}</p></div>}
          {!!c.keyPoints?.length && <div><div className="font-semibold">Points essentiels</div><ul className="list-disc pl-5">{c.keyPoints.map((p, k) => <li key={k}>{p}</li>)}</ul></div>}
          {!!c.formulas?.length && <div><div className="font-semibold">Formules</div><ul className="font-mono space-y-1">{c.formulas.map((p, k) => <li key={k}>{p}</li>)}</ul></div>}
          {!c.summary && !c.keyPoints?.length && !c.formulas?.length && <p className="text-mute">Aucun contenu enregistré : complétez le chapitre pour enrichir vos révisions.</p>}
        </div>
      )}
    </>
  );
}
