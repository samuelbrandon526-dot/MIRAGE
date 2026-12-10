import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { Button, Modal } from '@/components/common/ui';
import type { TableName } from '@/types';
import { getDb } from '@/database/database';

// ───── Toasts ─────
type ToastKind = 'ok' | 'error' | 'info';
interface ToastItem { id: number; msg: string; kind: ToastKind }
const ToastCtx = createContext<(msg: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

// ───── Confirmation ─────
export interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}
type ConfirmFn = (o: ConfirmOptions) => Promise<boolean>;
const ConfirmCtx = createContext<ConfirmFn>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const [dlg, setDlg] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

  const toast = useCallback((msg: string, kind: ToastKind = 'ok') => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3000);
  }, []);

  const confirm = useCallback<ConfirmFn>((o) => new Promise((resolve) => setDlg({ ...o, resolve })), []);
  const close = (v: boolean) => {
    dlg?.resolve(v);
    setDlg(null);
  };

  // Les échecs d'écriture ne sont jamais silencieux
  useEffect(() => {
    const h = (e: Event) => toast(`Échec d’enregistrement : ${(e as CustomEvent<string>).detail}`, 'error');
    window.addEventListener('mirage:write-error', h);
    return () => window.removeEventListener('mirage:write-error', h);
  }, [toast]);

  return (
    <ToastCtx.Provider value={toast}>
      <ConfirmCtx.Provider value={confirm}>
        {children}
        <div className="fixed left-0 right-0 bottom-24 lg:bottom-6 z-[60] flex flex-col items-center gap-2 px-4 pointer-events-none" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="pointer-events-auto flex items-center gap-2 bg-ink text-bg px-4 py-3 rounded-geo shadow-lg max-w-md animate-rise" role="status">
              {t.kind === 'ok' ? <CheckCircle2 size={18} /> : t.kind === 'error' ? <AlertTriangle size={18} /> : <Info size={18} />}
              <span className="text-sm font-medium">{t.msg}</span>
            </div>
          ))}
        </div>
        <Modal
          open={!!dlg}
          onClose={() => close(false)}
          title={dlg?.title ?? ''}
          footer={
            <>
              <Button variant="outline" onClick={() => close(false)}>Annuler</Button>
              <Button variant={dlg?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{dlg?.confirmLabel ?? 'Confirmer'}</Button>
            </>
          }
        >
          <div className="text-sm leading-relaxed">{dlg?.message}</div>
        </Modal>
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  );
}

/**
 * Suppression avec confirmation : affiche l'impact (éléments supprimés / détachés) avant d'agir.
 * Aucune donnée n'est jamais supprimée sans cette étape.
 */
export function useDeleter() {
  const confirm = useConfirm();
  const toast = useToast();
  return useCallback(
    async (table: TableName, id: string, label: string, extra?: string): Promise<boolean> => {
      const db = getDb();
      const impact = db.impact(table, id);
      const ok = await confirm({
        title: 'Supprimer définitivement ?',
        danger: true,
        confirmLabel: 'Supprimer',
        message: (
          <div className="space-y-2">
            <p>« <b>{label}</b> » sera supprimé(e). Cette action est irréversible.</p>
            {impact.deleted > 0 && <p>Éléments associés supprimés avec lui : <b>{impact.deleted}</b>.</p>}
            {impact.unlinked > 0 && <p>Éléments conservés mais détachés : <b>{impact.unlinked}</b>.</p>}
            {extra && <p className="text-mute">{extra}</p>}
          </div>
        ),
      });
      if (!ok) return false;
      try {
        db.remove(table, id);
        toast('Supprimé');
        return true;
      } catch (e) {
        toast(`Suppression impossible : ${e instanceof Error ? e.message : String(e)}`, 'error');
        return false;
      }
    },
    [confirm, toast],
  );
}

export const useMemoValue = <T,>(v: T) => useMemo(() => v, [v]);
