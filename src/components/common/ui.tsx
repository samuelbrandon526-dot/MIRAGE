import { type ButtonHTMLAttributes, type ReactNode, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { clamp } from '@/utils/text';

export function cx(...a: (string | false | null | undefined)[]): string {
  return a.filter(Boolean).join(' ');
}

type Variant = 'primary' | 'soft' | 'ghost' | 'danger' | 'outline';
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: ReactNode;
  small?: boolean;
}
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-brand-ink hover:opacity-90',
  soft: 'bg-brand-soft text-brand hover:opacity-90',
  ghost: 'text-ink hover:bg-surface2',
  outline: 'border border-line text-ink hover:bg-surface2',
  danger: 'bg-bad text-white hover:opacity-90',
};
export function Button({ variant = 'primary', icon, small, className, children, type = 'button', ...rest }: BtnProps) {
  return (
    <button type={type} className={cx('btn', VARIANTS[variant], small && '!min-h-[36px] !px-3 text-sm', className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function IconButton({ label, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx('inline-flex items-center justify-center w-11 h-11 rounded-geo text-mute hover:text-ink hover:bg-surface2 transition', className)} {...rest}>
      {children}
    </button>
  );
}

export function Card({ children, className, onClick, accent }: { children: ReactNode; className?: string; onClick?: () => void; accent?: boolean }) {
  const Cmp = onClick ? 'button' : 'div';
  return (
    <Cmp onClick={onClick} className={cx('card-pad text-left w-full', accent && 'corner', onClick && 'hover:border-brand transition', className)}>
      {children}
    </Cmp>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-2 mt-5 first:mt-0">
      <h2 className="section-title">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <div className="text-mute text-sm mt-0.5">{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ title, hint, action, icon }: { title: string; hint?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="border border-dashed border-line rounded-geo p-6 text-center">
      {icon && <div className="mx-auto mb-2 w-fit text-mute">{icon}</div>}
      <div className="font-semibold">{title}</div>
      {hint && <p className="text-mute text-sm mt-1">{hint}</p>}
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}

export function ProgressBar({ value, color, label }: { value: number; color?: string; label?: string }) {
  const v = clamp(value, 0, 100);
  return (
    <div role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 bg-surface2 rounded-[2px] overflow-hidden">
      <div className="h-full transition-all duration-500" style={{ width: `${v}%`, background: color ?? 'rgb(var(--brand))' }} />
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'brand' | 'ok' | 'warn' | 'bad' }) {
  const t = { neutral: 'bg-surface2 text-mute', brand: 'bg-brand-soft text-brand', ok: 'bg-ok/15 text-ok', warn: 'bg-warn/15 text-warn', bad: 'bg-bad/15 text-bad' }[tone];
  return <span className={cx('chip', t)}>{children}</span>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: 'ok' | 'warn' | 'bad' }) {
  return (
    <div className="card-pad">
      <div className="text-xs font-semibold text-mute">{label}</div>
      <div className={cx('text-2xl font-extrabold mt-1', tone === 'ok' && 'text-ok', tone === 'warn' && 'text-warn', tone === 'bad' && 'text-bad')}>{value}</div>
      {hint && <div className="text-xs text-mute mt-0.5">{hint}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cx('relative w-12 h-7 rounded-[4px] transition-colors shrink-0', checked ? 'bg-brand' : 'bg-line')}>
      <span className={cx('absolute top-1 w-5 h-5 bg-white rounded-[2px] transition-all', checked ? 'left-6' : 'left-1')} />
    </button>
  );
}

export function SubNav<T extends string>({ items, value, onChange }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto -mx-4 px-4 pb-1 mb-4 border-b border-line">
      {items.map((it) => (
        <button key={it.id} role="tab" aria-selected={value === it.id} onClick={() => onChange(it.id)}
          className={cx('shrink-0 px-3 h-11 text-sm font-semibold border-b-2 -mb-[1px] transition', value === it.id ? 'border-brand text-brand' : 'border-transparent text-mute hover:text-ink')}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="presentation">
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={cx('bg-surface w-full max-h-[92vh] flex flex-col rounded-t-[10px] sm:rounded-geo border border-line animate-sheet outline-none', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between px-4 h-14 border-b border-line shrink-0">
          <h2 className="font-bold text-lg truncate">{title}</h2>
          <IconButton label="Fermer" onClick={onClose}><X size={20} /></IconButton>
        </div>
        <div className="p-4 overflow-y-auto grow">{children}</div>
        {footer && <div className="p-4 border-t border-line flex gap-2 justify-end shrink-0 pb-safe">{footer}</div>}
      </div>
    </div>
  );
}

export function ColorDot({ color, size = 10 }: { color?: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-[2px]" style={{ width: size, height: size, background: color ?? 'rgb(var(--brand))' }} />;
}

export function Spinner() {
  return <div className="w-6 h-6 border-2 border-line border-t-brand rounded-full animate-spin" aria-label="Chargement" />;
}
