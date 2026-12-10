import { useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react';
import type { Due, SavingsGoal } from '@/types';
import { getDb } from '@/database/database';
import { useSnapshot } from '@/hooks/useSnapshot';
import { useToday } from '@/hooks/useToday';
import { Badge, Button, Card, Empty, Modal, PageHeader, ProgressBar, SectionTitle, Stat, SubNav } from '@/components/common/ui';
import { FormModal, type FieldDef } from '@/components/forms/FormModal';
import { Breakdown, BarChart } from '@/components/charts/charts';
import { useDeleter, useToast } from '@/app/providers/feedback';
import { DEFAULT_CATEGORIES, budgetStatuses, lastMonths, monthSummary, monthlySeries, unusualSpending } from '@/services/analytics/finance';
import { diffDays, formatShort, monthKey, monthName } from '@/utils/date';
import { formatMoney } from '@/utils/text';

type Tab = 'apercu' | 'operations' | 'budgets' | 'souhaits' | 'epargne' | 'echeances';
const TABS: { id: Tab; label: string }[] = [{ id: 'apercu', label: 'Aperçu' }, { id: 'operations', label: 'Opérations' }, { id: 'budgets', label: 'Budgets' }, { id: 'souhaits', label: 'Souhaits' }, { id: 'epargne', label: 'Épargne' }, { id: 'echeances', label: 'Échéances' }];
const PALETTE = ['#2563EB', '#0EA5E9', '#8B5CF6', '#EC4899', '#EF4444', '#F59E0B', '#10B981', '#64748B', '#14B8A6', '#A855F7'];
const monthLabel = (k: string) => `${monthName(Number(k.slice(5, 7)) - 1)} ${k.slice(0, 4)}`;
const shiftMonth = (k: string, n: number): string => { const d = new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

type FormKind = 'tx' | 'budget' | 'wish' | 'saving' | 'due';

export function FinancePage() {
  const s = useSnapshot();
  const today = useToday();
  const toast = useToast();
  const del = useDeleter();
  const cur = s.settings.currency || 'FCFA';
  const money = (n: number) => formatMoney(n, cur);
  const [tab, setTab] = useState<Tab>('apercu');
  const [month, setMonth] = useState(monthKey(today));
  const [form, setForm] = useState<{ kind: FormKind; row?: Record<string, unknown> } | null>(null);
  const [addTo, setAddTo] = useState<SavingsGoal | null>(null);
  const [amount, setAmount] = useState('');

  const categories = [...new Set([...DEFAULT_CATEGORIES, ...s.transactions.map((t) => t.category), ...s.budgets.map((b) => b.category)])];
  const catOptions = categories.map((c) => ({ value: c, label: c }));
  const sum = monthSummary(s.transactions, month);
  const statuses = budgetStatuses(s.budgets, s.transactions, month);
  const unusual = unusualSpending(s.transactions, month);
  const series = monthlySeries(s.transactions, lastMonths(month, 6));
  const dues = [...s.dues].sort((a, b) => Number(!!a.paid) - Number(!!b.paid) || a.date.localeCompare(b.date));

  const FORMS: Record<FormKind, { title: string; table: 'transactions' | 'budgets' | 'wishes' | 'savingsGoals' | 'dues'; fields: FieldDef[]; initial: Record<string, unknown> }> = {
    tx: { title: 'Opération', table: 'transactions', initial: { type: 'expense', date: today, category: 'Alimentation' }, fields: [
      { name: 'type', label: 'Type', type: 'select', required: true, options: [{ value: 'expense', label: 'Dépense' }, { value: 'income', label: 'Revenu' }] },
      { name: 'amount', label: `Montant (${cur})`, type: 'number', required: true, min: 0, step: 1, half: true },
      { name: 'date', label: 'Date', type: 'date', required: true, half: true },
      { name: 'category', label: 'Catégorie', type: 'text', required: true, hint: `Suggestions : ${DEFAULT_CATEGORIES.slice(0, 6).join(', ')}…` },
      { name: 'reason', label: 'Motif', type: 'text' }] },
    budget: { title: 'Budget mensuel', table: 'budgets', initial: {}, fields: [
      { name: 'category', label: 'Catégorie', type: 'select', required: true, options: catOptions },
      { name: 'monthlyLimit', label: `Plafond mensuel (${cur})`, type: 'number', required: true, min: 1 }] },
    wish: { title: 'Achat souhaité', table: 'wishes', initial: { priority: '2' }, fields: [
      { name: 'name', label: 'Article', type: 'text', required: true }, { name: 'price', label: `Prix (${cur})`, type: 'number', required: true, min: 0, half: true },
      { name: 'priority', label: 'Priorité', type: 'select', required: true, half: true, options: [{ value: '1', label: 'Haute' }, { value: '2', label: 'Moyenne' }, { value: '3', label: 'Basse' }] },
      { name: 'note', label: 'Note', type: 'text' }, { name: 'bought', label: 'Acheté', type: 'checkbox', placeholder: 'Marquer comme acheté' }] },
    saving: { title: 'Objectif d’épargne', table: 'savingsGoals', initial: { saved: 0 }, fields: [
      { name: 'name', label: 'Objectif', type: 'text', required: true }, { name: 'target', label: `Montant cible (${cur})`, type: 'number', required: true, min: 1, half: true },
      { name: 'saved', label: `Déjà épargné (${cur})`, type: 'number', min: 0, half: true }, { name: 'deadline', label: 'Échéance', type: 'date' }] },
    due: { title: 'Échéance', table: 'dues', initial: { date: today, recurring: 'none' }, fields: [
      { name: 'title', label: 'Intitulé', type: 'text', required: true }, { name: 'amount', label: `Montant (${cur})`, type: 'number', required: true, min: 0, half: true },
      { name: 'date', label: 'Date', type: 'date', required: true, half: true },
      { name: 'recurring', label: 'Récurrence', type: 'select', options: [{ value: 'none', label: 'Ponctuelle' }, { value: 'monthly', label: 'Chaque mois' }] }, { name: 'paid', label: 'Payée', type: 'checkbox', placeholder: 'Marquer comme payée' }] },
  };
  const open = (kind: FormKind, row?: Record<string, unknown>) => setForm({ kind, row });
  const cfg = form ? FORMS[form.kind] : null;
  const labelOf = (r: Record<string, unknown>) => String(r.reason || r.category || r.name || r.title || 'élément');

  function payDue(d: Due) {
    const db = getDb();
    db.batch(() => {
      db.update('dues', d.id, { paid: true });
      if (d.recurring === 'monthly') {
        const next = new Date(d.date + 'T12:00:00'); next.setMonth(next.getMonth() + 1);
        db.insert('dues', { title: d.title, amount: d.amount, date: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(Math.min(next.getDate(), 28)).padStart(2, '0')}`, recurring: 'monthly', paid: false });
      }
    });
    toast(d.recurring === 'monthly' ? 'Payée — échéance du mois suivant créée' : 'Marquée comme payée');
  }

  const monthTxs = s.transactions.filter((t) => monthKey(t.date) === month).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const MonthNav = (
    <div className="flex items-center justify-between mb-3"><button aria-label="Mois précédent" className="p-2" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft /></button>
      <div className="font-bold">{monthLabel(month)}</div><button aria-label="Mois suivant" className="p-2" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight /></button></div>
  );

  return (
    <div>
      <PageHeader title="Finances" subtitle={`Données locales · devise : ${cur}`} />
      <SubNav items={TABS} value={tab} onChange={setTab} />

      {tab === 'apercu' && <>
        {MonthNav}
        <div className="grid grid-cols-3 gap-2"><Stat label="Revenus" value={money(sum.income)} tone="ok" /><Stat label="Dépenses" value={money(sum.expense)} /><Stat label="Solde" value={money(sum.balance)} tone={sum.balance < 0 ? 'bad' : undefined} /></div>
        {(statuses.some((x) => x.level !== 'ok') || unusual.length > 0) && <div className="mt-4 space-y-2" role="region" aria-label="Alertes financières">
          {statuses.filter((x) => x.level !== 'ok').map((x) => <div key={x.budget.id} className={'flex gap-2 p-3 border rounded-geo text-sm ' + (x.level === 'over' ? 'border-bad bg-bad/10' : 'border-warn bg-warn/10')}><AlertTriangle size={18} className="shrink-0" /><span>Budget « {x.budget.category} » : {Math.round(x.ratio * 100)} % utilisé ({money(x.spent)} / {money(x.budget.monthlyLimit)}).</span></div>)}
          {unusual.map((u) => <div key={u.category} className="flex gap-2 p-3 border border-warn bg-warn/10 rounded-geo text-sm"><AlertTriangle size={18} className="shrink-0" /><span>Dépenses inhabituelles en « {u.category} » : {money(u.current)} contre ~{money(u.usual)} en moyenne ces derniers mois.</span></div>)}</div>}
        <SectionTitle>Dépenses par catégorie</SectionTitle>
        {Object.keys(sum.byCategory).length === 0 ? <Empty title="Aucune dépense ce mois-ci" /> : <Card><Breakdown items={Object.entries(sum.byCategory).sort((a, b) => b[1] - a[1]).map(([label, value], i) => ({ label: `${label} (${money(value)})`, value, color: PALETTE[i % PALETTE.length] }))} /></Card>}
        <SectionTitle>6 derniers mois</SectionTitle>
        <Card><div className="text-sm font-semibold">Dépenses</div><BarChart bars={series.map((x) => ({ label: monthName(Number(x.month.slice(5)) - 1).slice(0, 3), value: x.expense }))} ariaLabel="Dépenses mensuelles" unit={` ${cur}`} />
          <div className="text-sm font-semibold mt-3">Revenus</div><BarChart bars={series.map((x) => ({ label: monthName(Number(x.month.slice(5)) - 1).slice(0, 3), value: x.income }))} color="rgb(var(--ok))" ariaLabel="Revenus mensuels" unit={` ${cur}`} /></Card>
      </>}

      {tab === 'operations' && <>
        {MonthNav}
        <Button className="w-full mb-3" icon={<Plus size={18} />} onClick={() => open('tx')}>Ajouter une opération</Button>
        {monthTxs.length === 0 ? <Empty title="Aucune opération ce mois-ci" /> : <ul className="space-y-1">{monthTxs.map((t) => (
          <li key={t.id} className="flex items-center gap-2 border border-line rounded-geo px-3 min-h-12"><div className="grow min-w-0"><div className="truncate">{t.reason || t.category}</div><div className="text-xs text-mute">{formatShort(t.date)} · {t.category}</div></div>
            <b className={t.type === 'income' ? 'text-ok' : ''}>{t.type === 'income' ? '+' : '−'}{money(t.amount)}</b>
            <button aria-label="Modifier l’opération" className="p-2 text-mute hover:text-ink" onClick={() => open('tx', t as unknown as Record<string, unknown>)}><Pencil size={16} /></button></li>))}</ul>}
      </>}

      {tab === 'budgets' && <>
        {MonthNav}
        <Button className="w-full mb-3" icon={<Plus size={18} />} onClick={() => open('budget')}>Définir un budget</Button>
        {statuses.length === 0 ? <Empty title="Aucun budget" hint="Fixez un plafond mensuel par catégorie : une alerte apparaît à 80 % puis au dépassement." /> : <ul className="space-y-3">{statuses.map((x) => (
          <li key={x.budget.id} className="card-pad"><div className="flex justify-between items-center"><span className="font-semibold">{x.budget.category}</span>
            <button aria-label={`Modifier le budget ${x.budget.category}`} className="p-1 text-mute hover:text-ink" onClick={() => open('budget', x.budget as unknown as Record<string, unknown>)}><Pencil size={16} /></button></div>
            <ProgressBar value={Math.min(100, Math.round(x.ratio * 100))} color={x.level === 'over' ? 'rgb(var(--bad))' : x.level === 'warn' ? 'rgb(var(--warn))' : undefined} label={`Budget ${x.budget.category}`} />
            <div className="text-xs text-mute mt-1">{money(x.spent)} / {money(x.budget.monthlyLimit)} · {x.level === 'over' ? `dépassé de ${money(x.spent - x.budget.monthlyLimit)}` : `reste ${money(x.budget.monthlyLimit - x.spent)}`}</div></li>))}</ul>}
      </>}

      {tab === 'souhaits' && <>
        <Button className="w-full mb-3" icon={<Plus size={18} />} onClick={() => open('wish')}>Ajouter un souhait</Button>
        {s.wishes.length === 0 ? <Empty title="Aucun achat souhaité" /> : <><ul className="space-y-2">{[...s.wishes].sort((a, b) => Number(!!a.bought) - Number(!!b.bought) || a.priority - b.priority).map((w) => (
          <li key={w.id} className="card-pad flex items-center gap-2"><div className="grow min-w-0"><div className={'font-semibold ' + (w.bought ? 'line-through text-mute' : '')}>{w.name}</div><div className="text-xs text-mute">{money(w.price)} · priorité {w.priority === 1 ? 'haute' : w.priority === 2 ? 'moyenne' : 'basse'}{w.note ? ` · ${w.note}` : ''}</div></div>
            {w.bought && <Badge tone="ok">Acheté</Badge>}<button aria-label={`Modifier ${w.name}`} className="p-2 text-mute hover:text-ink" onClick={() => open('wish', w as unknown as Record<string, unknown>)}><Pencil size={16} /></button></li>))}</ul>
          <p className="text-sm text-mute mt-3">Total restant à acheter : <b>{money(s.wishes.filter((w) => !w.bought).reduce((a, w) => a + w.price, 0))}</b></p></>}
      </>}

      {tab === 'epargne' && <>
        <Button className="w-full mb-3" icon={<Plus size={18} />} onClick={() => open('saving')}>Nouvel objectif d’épargne</Button>
        {s.savingsGoals.length === 0 ? <Empty title="Aucun objectif d’épargne" /> : <ul className="space-y-3">{s.savingsGoals.map((g) => { const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
          const months = g.deadline ? Math.max(1, Math.ceil(diffDays(today, g.deadline) / 30)) : 0;
          return <li key={g.id} className="card-pad"><div className="flex justify-between items-center"><span className="font-semibold">{g.name}</span><button aria-label={`Modifier ${g.name}`} className="p-1 text-mute hover:text-ink" onClick={() => open('saving', g as unknown as Record<string, unknown>)}><Pencil size={16} /></button></div>
            <ProgressBar value={pct} label={`Épargne ${g.name}`} /><div className="text-xs text-mute mt-1">{money(g.saved)} / {money(g.target)} ({pct} %){g.deadline && g.saved < g.target ? ` · pour le ${formatShort(g.deadline)} : ${money(Math.ceil((g.target - g.saved) / months))} / mois` : ''}</div>
            <Button small variant="soft" className="mt-2" onClick={() => { setAddTo(g); setAmount(''); }}>Verser</Button></li>; })}</ul>}
      </>}

      {tab === 'echeances' && <>
        <Button className="w-full mb-3" icon={<Plus size={18} />} onClick={() => open('due')}>Ajouter une échéance</Button>
        {dues.length === 0 ? <Empty title="Aucune échéance" hint="Loyer, abonnements, frais de scolarité…" /> : <ul className="space-y-2">{dues.map((d) => { const late = !d.paid && d.date < today; const soon = !d.paid && !late && diffDays(today, d.date) <= 7;
          return <li key={d.id} className="card-pad flex items-center gap-2"><div className="grow min-w-0"><div className={'font-semibold ' + (d.paid ? 'line-through text-mute' : '')}>{d.title}</div><div className="text-xs text-mute">{formatShort(d.date)} · {money(d.amount)}{d.recurring === 'monthly' ? ' · mensuelle' : ''}</div></div>
            {late && <Badge tone="bad">En retard</Badge>}{soon && <Badge tone="warn">Bientôt</Badge>}{!d.paid && <Button small variant="soft" onClick={() => payDue(d)}>Payée</Button>}
            <button aria-label={`Modifier ${d.title}`} className="p-2 text-mute hover:text-ink" onClick={() => open('due', d as unknown as Record<string, unknown>)}><Pencil size={16} /></button></li>; })}</ul>}
      </>}

      {cfg && form && <FormModal open title={form.row ? `Modifier : ${cfg.title}` : cfg.title} fields={cfg.fields} initial={{ ...cfg.initial, ...(form.row ? { ...form.row, priority: form.row.priority !== undefined ? String(form.row.priority) : undefined } : {}) }} onClose={() => setForm(null)}
        extraActions={form.row ? <button type="button" className="btn text-bad mr-auto" onClick={async () => { if (await del(cfg.table, String(form.row!.id), labelOf(form.row!))) setForm(null); }}>Supprimer</button> : undefined}
        onSubmit={(v) => {
          const data: Record<string, unknown> = { ...v };
          if (form.kind === 'wish') data.priority = Number(v.priority);
          if (form.row) getDb().update(cfg.table, String(form.row.id), data as never); else getDb().insert(cfg.table, data as never);
          toast('Enregistré'); setForm(null);
        }} />}

      <Modal open={!!addTo} onClose={() => setAddTo(null)} title={addTo ? `Verser vers « ${addTo.name} »` : ''}
        footer={<><Button variant="outline" onClick={() => setAddTo(null)}>Annuler</Button><Button onClick={() => { const n = Number(amount); if (!addTo || !Number.isFinite(n) || n <= 0) return toast('Montant invalide', 'error'); getDb().update('savingsGoals', addTo.id, { saved: addTo.saved + n }); toast('Versement ajouté'); setAddTo(null); }}>Ajouter</Button></>}>
        <label className="label" htmlFor="sv">Montant ({cur})</label><input id="sv" className="input" type="number" inputMode="numeric" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <p className="text-xs text-mute mt-2">Ce versement met à jour la somme épargnée de l’objectif ; il n’ajoute pas de dépense.</p>
      </Modal>
    </div>
  );

}
