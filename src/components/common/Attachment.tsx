import { useEffect, useState } from 'react';
import { FileText, X, Download } from 'lucide-react';
import { attachmentsRepo } from '@/database/repositories';
import { getDb } from '@/database/database';
import { useTable } from '@/hooks/useDb';

/** Affiche une image stockée localement (aucun réseau). */
export function AttachmentImage({ id, className, alt = '' }: { id?: string; className?: string; alt?: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let live = true;
    if (!id) return setUrl(undefined);
    attachmentsRepo.url(id).then((u) => live && setUrl(u));
    return () => { live = false; };
  }, [id]);
  if (!url) return <div className={className} style={{ background: 'rgb(var(--surface2))' }} aria-hidden />;
  return <img src={url} alt={alt} className={className} loading="lazy" />;
}

export function AttachmentList({ ids, onRemove }: { ids: string[]; onRemove?: (id: string) => void }) {
  const atts = useTable('attachments');
  if (!ids.length) return null;
  return (
    <ul className="space-y-2">
      {ids.map((id) => {
        const a = atts.find((x) => x.id === id);
        if (!a) return null;
        const isImg = a.mime.startsWith('image/');
        return (
          <li key={id} className="flex items-center gap-3 border border-line rounded-geo p-2">
            {isImg ? <AttachmentImage id={id} className="w-12 h-12 object-cover rounded-[3px]" alt={a.name} /> : <FileText className="text-brand shrink-0" size={28} />}
            <div className="min-w-0 grow">
              <div className="text-sm font-semibold truncate">{a.name}</div>
              <div className="text-xs text-mute">{(a.size / 1024).toFixed(0)} Ko</div>
            </div>
            <button type="button" aria-label={`Ouvrir ${a.name}`} className="p-2 text-mute hover:text-ink" onClick={() => openAttachment(id, a.name)}><Download size={18} /></button>
            {onRemove && <button type="button" aria-label={`Retirer ${a.name}`} className="p-2 text-mute hover:text-bad" onClick={() => onRemove(id)}><X size={18} /></button>}
          </li>
        );
      })}
    </ul>
  );
}

export async function openAttachment(id: string, name: string) {
  const blob = await getDb().driver.getBlob(id);
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  if (blob.type === 'application/pdf' || blob.type.startsWith('image/')) a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
