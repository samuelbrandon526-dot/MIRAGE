import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Trash2 } from 'lucide-react';
import { Button } from '@/components/common/ui';
import { attachmentsRepo } from '@/database/repositories';
import { useToast } from '@/app/providers/feedback';

/** Enregistrement audio facultatif (microphone). Le fichier est stocké localement comme pièce jointe. */
export function AudioRecorder({ value, onChange }: { value?: string; onChange: (id?: string) => void }) {
  const toast = useToast();
  const [rec, setRec] = useState(false);
  const [url, setUrl] = useState<string>();
  const mr = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  useEffect(() => {
    let live = true;
    if (value) attachmentsRepo.url(value).then((u) => live && setUrl(u));
    else setUrl(undefined);
    return () => { live = false; };
  }, [value]);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return toast('Enregistrement audio non pris en charge sur cet appareil.', 'error');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' });
        const att = await attachmentsRepo.add(blob, `audio-${Date.now()}.webm`);
        if (value) attachmentsRepo.remove(value);
        onChange(att.id);
      };
      r.start();
      mr.current = r;
      setRec(true);
    } catch {
      toast('Accès au microphone refusé. Autorisez-le dans les réglages Android pour enregistrer.', 'error');
    }
  }
  function stop() { mr.current?.stop(); setRec(false); }

  return (
    <div className="space-y-2">
      {url && <audio controls src={url} className="w-full" />}
      <div className="flex gap-2">
        {!rec ? <Button variant="outline" icon={<Mic size={18} />} onClick={start}>{value ? 'Réenregistrer' : 'Enregistrer un audio'}</Button>
          : <Button variant="danger" icon={<Square size={16} />} onClick={stop}>Arrêter</Button>}
        {value && !rec && <Button variant="ghost" icon={<Trash2 size={16} />} onClick={() => { attachmentsRepo.remove(value); onChange(undefined); }}>Retirer</Button>}
      </div>
    </div>
  );
}
