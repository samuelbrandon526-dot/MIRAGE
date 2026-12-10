import type { Budget, Transaction } from '@/types';
import { monthKey } from '@/utils/date';
import { mean, round, sum } from '@/utils/text';

export const DEFAULT_CATEGORIES = ['Alimentation', 'Transport', 'Études', 'Logement', 'Loisirs', 'Santé', 'Vêtements', 'Communication', 'Épargne', 'Autres'];

export interface MonthSummary {
  income: number;
  expense: number;
  balance: number;
  byCategory: Record<string, number>;
}

export function monthSummary(txs: Transaction[], month: string): MonthSummary {
  const m = txs.filter((t) => monthKey(t.date) === month);
  const income = sum(m.filter((t) => t.type === 'income').map((t) => t.amount));
  const expenses = m.filter((t) => t.type === 'expense');
  const byCategory: Record<string, number> = {};
  for (const t of expenses) byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount;
  const expense = sum(expenses.map((t) => t.amount));
  return { income, expense, balance: income - expense, byCategory };
}

export interface BudgetStatus {
  budget: Budget;
  spent: number;
  ratio: number;
  level: 'ok' | 'warn' | 'over';
}

/** Alerte à 80 % du budget mensuel, dépassement à 100 %. */
export function budgetStatuses(budgets: Budget[], txs: Transaction[], month: string): BudgetStatus[] {
  const { byCategory } = monthSummary(txs, month);
  return budgets.map((budget) => {
    const spent = byCategory[budget.category] ?? 0;
    const ratio = budget.monthlyLimit > 0 ? spent / budget.monthlyLimit : 0;
    return { budget, spent, ratio, level: ratio > 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'ok' };
  });
}

function addMonthsKey(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export interface UnusualSpending {
  category: string;
  current: number;
  usual: number;
  ratio: number;
}

/**
 * Dépenses inhabituelles : une catégorie dont le total du mois dépasse de plus de 50 % sa moyenne
 * des 3 mois précédents (au moins 2 mois d'historique non nuls). Aucune donnée n'est inventée.
 */
export function unusualSpending(txs: Transaction[], month: string): UnusualSpending[] {
  const out: UnusualSpending[] = [];
  const cur = monthSummary(txs, month).byCategory;
  const prev = [1, 2, 3].map((n) => monthSummary(txs, addMonthsKey(month, -n)).byCategory);
  for (const [category, current] of Object.entries(cur)) {
    const history = prev.map((p) => p[category] ?? 0).filter((v) => v > 0);
    if (history.length < 2) continue;
    const usual = mean(history);
    if (usual > 0 && current > usual * 1.5) out.push({ category, current, usual: round(usual, 0), ratio: round(current / usual) });
  }
  return out.sort((a, b) => b.ratio - a.ratio);
}

export function monthlySeries(txs: Transaction[], months: string[]): { month: string; income: number; expense: number }[] {
  return months.map((m) => {
    const s = monthSummary(txs, m);
    return { month: m, income: s.income, expense: s.expense };
  });
}

export function lastMonths(current: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addMonthsKey(current, i - (n - 1)));
}
