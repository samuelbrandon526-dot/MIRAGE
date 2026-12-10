import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ImagePlus, Paperclip, X } from 'lucide-react';
import { Button, Modal } from '@/components/common/ui';
import { attachmentsRepo } from '@/database/repositories';
import { useToast } from '@/app/providers/feedback';
import { AttachmentImage, AttachmentList } from '@/components/common/Attachment';

export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'time' | 'select' | 'color' | 'checkbox' | 'tags' | 'lines' | 'image' | 'files' | 'url';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
  /** Affiche le champ seulement si la condition est vraie. */
  showIf?: (values: Values) => boolean;
  half?: boolean;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Values = Record<string, any>;

export const COLORS = ['#2563EB', '#0EA5E9', '#8B5CF6', '#EC4899', '#EF4444', '#F59E0B', '#10B981', '#64748B'];

interface Props {
  open: boolean;
  title: string;
  fields: FieldDef[];
  initial?: Values;
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (values: Values) => void | Promise<void>;
  validate?: (values: Values) => string | null;
  extraActions?: ReactNode;
}

function isEmpty(v: unknown): boolean {
  return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0) || (typeof v === 'number' && Number.isNaN(v));
}

/** Formulaire générique piloté par configuration : validation, valeurs initiales, pièces jointes. */
export function FormModal({ open, title, fields, initial, submitLabel = 'Enregistrer', onClose, onSubmit, validate, extraActions }: Props) {
  const [values, setValues] = useState<Values>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open && !wasOpen.current) {
      setValues({ ...(initial ?? {}) });
      setError(null);
    }
    wasOpen.current = open;
  }, [open, initial]);

  const set = (name: string, v: unknown) => setValues((p) => ({ ...p, [name]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    for (const f of fields) {
      if (f.showIf && !f.showIf(values)) continue;
      if (f.required && isEmpty(values[f.name])) return setError(`Le champ « ${f.label} » est obligatoire.`);
    }
    const custom = validate?.(values);
    if (custom) return setError(custom);
    setBusy(true);
    try {
      const out: Values = {};
      for (const f of fields) {
        if (f.showIf && !f.showIf(values)) continue;
        const v = values[f.name];
        out[f.name] = typeof v === 'string' && f.type !== 'textarea' ? v.trim() : v;
      }
      await onSubmit(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <Modal open={open} onClose={onClose} title={title} wide
      footer={<>{extraActions}<Button variant="outline" onClick={onClose}>Annuler</Button><Button type="submit" form="mirage-form" disabled={busy}>{submitLabel}</Button></>}>
      <form id="mirage-form" onSubmit={submit} className="grid grid-cols-2 gap-x-3 gap-y-4" noValidate>
        {fields.map((f) =>
          f.showIf && !f.showIf(values) ? null : (
            <div key={f.name} className={f.half ? 'col-span-1' : 'col-span-2'}>
              <label className="label" htmlFor={`f-${f.name}`}>
                {f.label}
                {f.required && <span className="text-bad"> *</span>}
              </label>
              <FieldInput f={f} value={values[f.name]} onChange={(v) => set(f.name, v)} />
              {f.hint && <p className="text-xs text-mute mt-1">{f.hint}</p>}
            </div>
          ),
        )}
        {error && (
          <div role="alert" className="col-span-2 text-sm text-bad bg-bad/10 border border-bad/30 rounded-geo px-3 py-2">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}

function FieldInput({ f, value, onChange }: { f: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  const id = `f-${f.name}`;
  switch (f.type) {
    case 'textarea':
      return <textarea id={id} className="input" placeholder={f.placeholder} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'number':
      return (
        <input id={id} type="number" inputMode="decimal" className="input" placeholder={f.placeholder} min={f.min} max={f.max} step={f.step ?? 'any'}
          value={value === undefined || value === null || Number.isNaN(value) ? '' : String(value)}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
      );
    case 'date':
    case 'time':
      return <input id={id} type={f.type} className="input" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />;
    case 'select':
      return (
        <select id={id} className="input" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
          {!f.required && <option value="">—</option>}
          {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    case 'color':
      return (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={f.label}>
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={c} onClick={() => onChange(c)}
              className="w-9 h-9 rounded-[3px] border-2" style={{ background: c, borderColor: value === c ? 'rgb(var(--ink))' : 'transparent' }} />
          ))}
        </div>
      );
    case 'checkbox':
      return (
        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
          <input id={id} type="checkbox" className="w-5 h-5 accent-[rgb(var(--brand))]" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          <span className="text-sm">{f.placeholder ?? 'Activé'}</span>
        </label>
      );
    case 'tags':
      return <input id={id} className="input" placeholder={f.placeholder ?? 'mot1, mot2, mot3'} value={Array.isArray(value) ? (value as string[]).join(', ') : ''}
        onChange={(e) => onChange(e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} />;
    case 'lines':
      return <LinesInput id={id} value={value as string[] | undefined} onChange={onChange} placeholder={f.placeholder} />;
    case 'image':
      return <ImageField value={value as string | undefined} onChange={onChange} />;
    case 'files':
      return <FilesField value={value as string[] | undefined} onChange={onChange} />;
    case 'url':
      return <input id={id} type="url" inputMode="url" className="input" placeholder={f.placeholder ?? 'https://…'} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />;
    default:
      return <input id={id} className="input" placeholder={f.placeholder} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />;
  }
}

/** Une ligne = un élément. On garde le texte brut pendant la saisie pour ne pas perdre les retours à la ligne. */
function LinesInput({ id, value, onChange, placeholder }: { id: string; value?: string[]; onChange: (v: unknown) => void; placeholder?: string }) {
  const [text, setText] = useState((value ?? []).join('\n'));
  return <textarea id={id} className="input" placeholder={placeholder ?? 'Un élément par ligne'} value={text}
    onChange={(e) => { setText(e.target.value); onChange(e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)); }} />;
}

function ImageField({ value, onChange }: { value?: string; onChange: (v: unknown) => void }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  async function pick(file?: File) {
    if (!file) return;
    try {
      const att = await attachmentsRepo.add(file, file.name);
      if (value) attachmentsRepo.remove(value);
      onChange(att.id);
    } catch (e) {
      toast(`Image non enregistrée : ${e instanceof Error ? e.message : String(e)}`, 'error');
    }
  }
  return (
    <div className="flex items-center gap-3">
      {value && <AttachmentImage id={value} className="w-20 h-20 object-cover rounded-geo border border-line" />}
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <Button variant="outline" icon={<ImagePlus size={18} />} onClick={() => ref.current?.click()}>{value ? 'Changer' : 'Ajouter une image'}</Button>
      {value && <Button variant="ghost" icon={<X size={16} />} onClick={() => { attachmentsRepo.remove(value); onChange(undefined); }}>Retirer</Button>}
    </div>
  );
}

function FilesField({ value, onChange }: { value?: string[]; onChange: (v: unknown) => void }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const ids = value ?? [];
  async function pick(files: FileList | null) {
    if (!files) return;
    const added: string[] = [];
    for (const f of Array.from(files)) {
      try {
        added.push((await attachmentsRepo.add(f, f.name)).id);
      } catch (e) {
        toast(`« ${f.name} » non enregistré : ${e instanceof Error ? e.message : String(e)}`, 'error');
      }
    }
    onChange([...ids, ...added]);
  }
  return (
    <div className="space-y-2">
      <AttachmentList ids={ids} onRemove={(id) => { attachmentsRepo.remove(id); onChange(ids.filter((x) => x !== id)); }} />
      <input ref={ref} type="file" multiple accept="image/*,application/pdf,.pdf,.txt,.md,.doc,.docx" hidden onChange={(e) => pick(e.target.files)} />
      <Button variant="outline" icon={<Paperclip size={18} />} onClick={() => ref.current?.click()}>Ajouter des fichiers (PDF, images…)</Button>
    </div>
  );
}

