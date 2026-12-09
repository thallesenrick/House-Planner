import type { CasaState, Category, CreditCard, InstallmentPlan, NavTab, Transaction } from '../types';
import { HOUSE_PROVIDERS } from '../data/houseProviders';
import { dueDateForMonth } from './houseBills';
import { CATEGORY_COLORS, installmentAmountForMonth, remainingInstallmentAmount } from './format';
import {
  currentMonth,
  getStatements,
  statementBalance,
  statementPaidAmount,
  statementTotal,
} from './statements';

const toCents = (value: number) => Math.round(value * 100);
const fromCents = (value: number) => Math.round(value) / 100;

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  const nextYear = Math.floor(idx / 12);
  const nextMonth = ((idx % 12) + 12) % 12 + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

export function formatMonthLabel(month: string, style: 'short' | 'long' = 'long'): string {
  if (!/^\d{4}-\d{2}$/.test(month)) return month;
  const date = new Date(`${month}-02T12:00:00`);
  if (style === 'short') {
    return date
      .toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
      .replace('.', '')
      .replace(/^./, (c) => c.toUpperCase());
  }
  const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function getAvailableMonths(state: CasaState, nowMonth = currentMonth()): string[] {
  const months = new Set<string>([nowMonth]);
  state.transactions.forEach((t) => {
    const m = t.invoiceMonth ?? t.date.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(m)) months.add(m);
  });
  state.statements?.forEach((s) => {
    if (/^\d{4}-\d{2}$/.test(s.month)) months.add(s.month);
  });
  state.houseBills?.forEach((b) => {
    if (/^\d{4}-\d{2}$/.test(b.month)) months.add(b.month);
  });
  state.installments.forEach((p) => {
    p.invoiceEntries?.forEach((e) => {
      if (/^\d{4}-\d{2}$/.test(e.month)) months.add(e.month);
    });
  });
  return [...months].sort((a, b) => b.localeCompare(a));
}

export function getDefaultDashboardMonth(state: CasaState, nowMonth = currentMonth()): string {
  const hasNowData =
    state.transactions.some((t) => (t.invoiceMonth ?? t.date.slice(0, 7)) === nowMonth) ||
    Boolean(state.houseBills?.some((b) => b.month === nowMonth));
  if (hasNowData) return nowMonth;
  const txMonths = state.transactions
    .map((t) => t.invoiceMonth ?? t.date.slice(0, 7))
    .filter((m) => /^\d{4}-\d{2}$/.test(m))
    .sort((a, b) => b.localeCompare(a));
  return txMonths[0] ?? nowMonth;
}

export function isFixedTransaction(tx: Transaction): boolean {
  if (tx.category === 'Contas Fixas' || tx.category === 'Assinaturas Casa') return true;
  if (tx.id.startsWith('recurring:') || tx.id.startsWith('house-bill:')) return true;
  if (tx.notes?.includes('[mensalidade-recorrente]')) return true;
  return false;
}

/** Returns the installment charge for a specific month (including paid historical entries). */
export function installmentChargeForMonth(plan: InstallmentPlan, month: string): {
  amount: number;
  installmentNumber: number;
  paid: boolean;
} | null {
  const known = plan.invoiceEntries?.find((entry) => entry.month === month);
  if (known) {
    return {
      amount: known.amount,
      installmentNumber: known.installment,
      paid: Boolean(known.paid),
    };
  }
  const openAmt = installmentAmountForMonth(plan, month);
  if (openAmt <= 0) return null;
  const index = (value: string) => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7));
  const first = plan.invoiceEntries?.slice().sort((a, b) => a.month.localeCompare(b.month))[0];
  const curMonth = currentMonth();
  const installmentNumber = first
    ? first.installment + index(month) - index(first.month)
    : plan.paidInstallments + 1 + index(month) - index(curMonth);
  return {
    amount: openAmt,
    installmentNumber,
    paid: false,
  };
}

export function normalizeMerchantName(title: string, store?: string): string {
  const raw = (title || store || 'Outros').trim();
  if (/uber|uberrides/i.test(raw)) return 'Uber';
  if (/^ifd\*|ifood/i.test(raw)) return 'iFood';
  if (/99\s*food|99food/i.test(raw)) return '99 Food';
  if (/99\s*(ride|app|pop|taxi|corrida)|\b99\*|\b99pop\b|\b99app\b/i.test(raw)) return '99 Corridas';
  if (/shopee/i.test(raw)) return 'Shopee';
  if (/shein/i.test(raw)) return 'Shein';
  if (/^google/i.test(raw)) return 'Google';
  if (/microsoft\*xbox|\bxbox\b/i.test(raw)) return 'Xbox / Microsoft';
  if (/enelce|\benel\b/i.test(raw)) return 'Enel';
  if (/^mob\s*·/i.test(raw)) return 'Mob / Giga+';
  if (/cagece/i.test(raw)) return 'Cagece';
  if (/plano de sa[uú]de|hapvida/i.test(raw)) return 'Plano de Saúde';
  if (/das\s*mei/i.test(raw)) return 'DAS MEI';
  if (/^fies\b/i.test(raw)) return 'FIES';
  if (/boticario/i.test(raw)) return 'O Boticário';
  if (/carajas/i.test(raw)) return 'Carajás';
  if (/riachuelo/i.test(raw)) return 'Riachuelo';

  const cleaned = raw
    .replace(/^Pix no Cr[eé]dito\s*-\s*/i, '')
    .replace(/\s*-\s*Parcela\s+\d+\/\d+\s*$/i, '')
    .trim();

  if (cleaned.length > 0) return cleaned;
  return store?.trim() || 'Outros';
}

export interface MonthSummary {
  month: string;
  directExpenses: number;
  incomes: number;
  fixedTotal: number;
  variableTotal: number;
  installmentsTotal: number;
  openInstallmentsTotal: number;
  activePlansCount: number;
  totalCommitted: number;
  budgetBase: number;
  freeBalance: number;
  budgetPercent: number;
  hasBudgetConfigured: boolean;
  paidTotal: number;
  pendingTotal: number;
  txCount: number;
  avgTicket: number;
  dailyAverage: number;
  largestPurchase: { title: string; amount: number; date: string; category: Category } | null;
  prevMonth: string;
  prevMonthTotal: number;
  deltaAmount: number;
  deltaPct: number | null;
  remainingInstallmentsTotal: number;
  totalInstallmentOriginal: number;
  installmentProgressPct: number;
  wishlistTotal: number;
  wishlistPixTotal: number;
  wishlistPixSavings: number;
  wishlistPixSavingsPct: number;
  activeWishCount: number;
  boughtWishCount: number;
  wishlistHighCount: number;
}

export function computeMonthSummary(state: CasaState, month: string): MonthSummary {
  const monthTxs = state.transactions.filter(
    (t) => (t.invoiceMonth ?? t.date.slice(0, 7)) === month
  );
  const directExpenseTxs = monthTxs.filter((t) => t.type === 'expense' && !t.installmentRef);
  const incomes = fromCents(
    monthTxs.filter((t) => t.type === 'income').reduce((sum, t) => sum + toCents(t.amount), 0)
  );

  let fixedCents = 0;
  let variableCents = 0;
  let paidCents = 0;
  let pendingCents = 0;
  let largestPurchase: MonthSummary['largestPurchase'] = null;

  for (const tx of directExpenseTxs) {
    const c = toCents(tx.amount);
    if (isFixedTransaction(tx)) fixedCents += c;
    else variableCents += c;
    if (tx.status === 'pago') paidCents += c;
    else pendingCents += c;
    if (!largestPurchase || tx.amount > largestPurchase.amount) {
      largestPurchase = {
        title: normalizeMerchantName(tx.title, tx.store),
        amount: tx.amount,
        date: tx.date,
        category: tx.category,
      };
    }
  }

  let installmentsCents = 0;
  let openInstallmentsCents = 0;
  let activePlansCount = 0;

  for (const plan of state.installments) {
    const charge = installmentChargeForMonth(plan, month);
    if (!charge || charge.amount <= 0) continue;
    const c = toCents(charge.amount);
    installmentsCents += c;
    activePlansCount += 1;
    if (charge.paid) {
      paidCents += c;
    } else {
      openInstallmentsCents += c;
      pendingCents += c;
    }
  }

  const directExpenses = fromCents(fixedCents + variableCents);
  const fixedTotal = fromCents(fixedCents);
  const variableTotal = fromCents(variableCents);
  const installmentsTotal = fromCents(installmentsCents);
  const openInstallmentsTotal = fromCents(openInstallmentsCents);
  const totalCommitted = fromCents(fixedCents + variableCents + installmentsCents);

  const hasBudgetConfigured =
    state.settings.monthlyHomeBudget > 0 || state.settings.monthlyIncome > 0 || incomes > 0;
  const budgetBase = Math.max(
    state.settings.monthlyHomeBudget,
    state.settings.monthlyIncome,
    incomes
  );
  const freeBalance = fromCents(toCents(budgetBase) - toCents(totalCommitted));
  const budgetPercent =
    budgetBase > 0 ? Math.min(100, (totalCommitted / budgetBase) * 100) : 0;

  const txCount = directExpenseTxs.length + activePlansCount;
  const avgTicket = txCount > 0 ? fromCents(Math.round(toCents(totalCommitted) / txCount)) : 0;

  // Daily average based on distinct span of days in the month (at least 1)
  const [yr, mo] = month.split('-').map(Number);
  const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;
  const todayIso = new Date().toLocaleDateString('sv-SE');
  const elapsedDays =
    month === todayIso.slice(0, 7)
      ? Math.max(1, Number(todayIso.slice(8, 10)))
      : daysInMonth;
  const dailyAverage =
    totalCommitted > 0 ? fromCents(Math.round(toCents(totalCommitted) / elapsedDays)) : 0;

  // Previous month total for MoM comparison
  const prevMonth = shiftMonth(month, -1);
  const prevDirectCents = state.transactions
    .filter(
      (t) =>
        t.type === 'expense' &&
        !t.installmentRef &&
        (t.invoiceMonth ?? t.date.slice(0, 7)) === prevMonth
    )
    .reduce((sum, t) => sum + toCents(t.amount), 0);
  const prevInstCents = state.installments.reduce((sum, plan) => {
    const c = installmentChargeForMonth(plan, prevMonth);
    return sum + (c ? toCents(c.amount) : 0);
  }, 0);
  const prevMonthTotal = fromCents(prevDirectCents + prevInstCents);
  const deltaAmount = fromCents(toCents(totalCommitted) - toCents(prevMonthTotal));
  const deltaPct =
    prevMonthTotal > 0 ? Number(((deltaAmount / prevMonthTotal) * 100).toFixed(1)) : null;

  const remainingInstallmentsTotal = fromCents(
    state.installments.reduce((sum, p) => sum + toCents(remainingInstallmentAmount(p)), 0)
  );
  const totalInstallmentOriginal = fromCents(
    state.installments.reduce((sum, p) => sum + toCents(p.totalAmount), 0)
  );
  const installmentProgressPct =
    totalInstallmentOriginal > 0
      ? Math.max(
          0,
          Math.min(
            100,
            ((totalInstallmentOriginal - remainingInstallmentsTotal) / totalInstallmentOriginal) *
              100
          )
        )
      : 0;

  const activeWish = state.wishlist.filter((w) => w.status !== 'comprado');
  const boughtWishCount = state.wishlist.length - activeWish.length;
  const wishlistTotal = fromCents(
    activeWish.reduce((sum, w) => sum + toCents(w.estimatedPrice), 0)
  );
  const wishlistPixTotal = fromCents(
    activeWish.reduce((sum, w) => sum + toCents(w.targetPrice ?? w.estimatedPrice), 0)
  );
  const wishlistPixSavings = Math.max(0, fromCents(toCents(wishlistTotal) - toCents(wishlistPixTotal)));
  const wishlistPixSavingsPct =
    wishlistTotal > 0 ? Number(((wishlistPixSavings / wishlistTotal) * 100).toFixed(1)) : 0;
  const wishlistHighCount = activeWish.filter((w) => w.priority === 'alta').length;

  return {
    month,
    directExpenses,
    incomes,
    fixedTotal,
    variableTotal,
    installmentsTotal,
    openInstallmentsTotal,
    activePlansCount,
    totalCommitted,
    budgetBase,
    freeBalance,
    budgetPercent,
    hasBudgetConfigured,
    paidTotal: fromCents(paidCents),
    pendingTotal: fromCents(pendingCents),
    txCount,
    avgTicket,
    dailyAverage,
    largestPurchase,
    prevMonth,
    prevMonthTotal,
    deltaAmount,
    deltaPct,
    remainingInstallmentsTotal,
    totalInstallmentOriginal,
    installmentProgressPct,
    wishlistTotal,
    wishlistPixTotal,
    wishlistPixSavings,
    wishlistPixSavingsPct,
    activeWishCount: activeWish.length,
    boughtWishCount,
    wishlistHighCount,
  };
}

export interface CardSnapshot {
  card: CreditCard;
  invoiceTotal: number;
  paidAmount: number;
  openBalance: number;
  status: 'paid' | 'partial' | 'open' | 'empty';
  utilizationPct: number;
  availableLimit: number;
  lineCount: number;
  installmentPortion: number;
  directPortion: number;
}

export function computeCardSnapshots(state: CasaState, month: string): {
  cards: CardSnapshot[];
  totalLimit: number;
  totalUsedOnCredit: number;
  totalOpenBalance: number;
  overallUtilizationPct: number;
} {
  const cards: CardSnapshot[] = state.cards.map((card) => {
    const statements = getStatements(state, card);
    const statement = statements.find((s) => s.month === month);
    const invoiceTotal = statement ? statementTotal(statement) : 0;
    const paidAmount = statement ? statementPaidAmount(statement) : 0;
    const openBalance = statement ? statementBalance(statement) : 0;
    const installmentPortion = statement
      ? fromCents(
          statement.lines
            .filter((l) => l.kind === 'installment')
            .reduce((sum, l) => sum + toCents(l.amount), 0)
        )
      : 0;
    const directPortion = statement
      ? fromCents(
          statement.lines
            .filter((l) => l.kind === 'purchase' || l.kind === 'credit')
            .reduce((sum, l) => sum + toCents(l.amount), 0)
        )
      : 0;
    const lineCount = statement
      ? statement.lines.filter((l) => l.kind !== 'payment').length
      : 0;

    // For credit cards with a limit, total committed across unpaid future installments also consumes limit
    const futureOpenInstallmentsCents =
      card.limit > 0
        ? state.installments
            .filter((p) => p.card === card.name)
            .reduce((sum, p) => {
              const rem = remainingInstallmentAmount(p);
              const thisMonth = installmentAmountForMonth(p, month);
              return sum + Math.max(0, toCents(rem) - toCents(thisMonth));
            }, 0)
        : 0;

    const totalLimitUsed =
      card.limit > 0
        ? fromCents(toCents(openBalance) + futureOpenInstallmentsCents)
        : invoiceTotal;
    const utilizationPct =
      card.limit > 0 ? Math.min(100, Number(((totalLimitUsed / card.limit) * 100).toFixed(1))) : 0;
    const availableLimit = card.limit > 0 ? Math.max(0, fromCents(toCents(card.limit) - toCents(totalLimitUsed))) : 0;

    const status: CardSnapshot['status'] =
      invoiceTotal <= 0
        ? 'empty'
        : statement?.status === 'paid' || openBalance <= 0
        ? 'paid'
        : statement?.status === 'partial' || paidAmount > 0
        ? 'partial'
        : 'open';

    return {
      card,
      invoiceTotal,
      paidAmount,
      openBalance,
      status,
      utilizationPct,
      availableLimit,
      lineCount,
      installmentPortion,
      directPortion,
    };
  });

  const creditCards = cards.filter((c) => c.card.limit > 0);
  const totalLimit = fromCents(
    creditCards.reduce((sum, c) => sum + toCents(c.card.limit), 0)
  );
  const totalUsedOnCredit = fromCents(
    creditCards.reduce(
      (sum, c) => sum + Math.max(0, toCents(c.card.limit) - toCents(c.availableLimit)),
      0
    )
  );
  const totalOpenBalance = fromCents(
    cards.reduce((sum, c) => sum + toCents(c.openBalance), 0)
  );
  const overallUtilizationPct =
    totalLimit > 0 ? Math.min(100, Number(((totalUsedOnCredit / totalLimit) * 100).toFixed(1))) : 0;

  return {
    cards,
    totalLimit,
    totalUsedOnCredit,
    totalOpenBalance,
    overallUtilizationPct,
  };
}

export interface UpcomingDueItem {
  id: string;
  kind: 'card' | 'house-bill';
  title: string;
  subtitle: string;
  dueDate: string; // YYYY-MM-DD or ''
  dueDay: number;
  amount: number;
  isEstimated: boolean;
  status: 'paid' | 'partial' | 'open' | 'unbilled';
  daysUntil: number | null;
  overdue: boolean;
  color: string;
  targetTab: NavTab;
}

export function computeUpcomingDueItems(
  state: CasaState,
  month: string,
  todayIso = new Date().toLocaleDateString('sv-SE')
): UpcomingDueItem[] {
  const items: UpcomingDueItem[] = [];
  const todayMs = new Date(`${todayIso}T12:00:00Z`).getTime();
  const calcDays = (iso: string) => {
    if (!iso) return null;
    const ms = new Date(`${iso}T12:00:00Z`).getTime();
    if (!Number.isFinite(ms)) return null;
    return Math.round((ms - todayMs) / (1000 * 60 * 60 * 24));
  };

  const { cards } = computeCardSnapshots(state, month);
  for (const snap of cards) {
    if (snap.invoiceTotal <= 0 && !snap.card.dueDay && !(snap.card.monthlyFee ?? 0)) continue;
    const dueDate = snap.card.dueDay ? dueDateForMonth(month, snap.card.dueDay) : '';
    const daysUntil = calcDays(dueDate);
    const amount =
      snap.status === 'paid'
        ? snap.invoiceTotal
        : snap.openBalance > 0
        ? snap.openBalance
        : snap.card.monthlyFee ?? 0;
    const status: UpcomingDueItem['status'] =
      snap.status === 'paid'
        ? 'paid'
        : snap.status === 'partial'
        ? 'partial'
        : snap.invoiceTotal > 0
        ? 'open'
        : 'unbilled';

    items.push({
      id: `due-card-${snap.card.id}`,
      kind: 'card',
      title: snap.card.label,
      subtitle:
        snap.card.issuer === 'health'
          ? snap.card.planLabel || 'Mensalidade'
          : snap.card.issuer === 'mei'
          ? snap.card.memberNumber
            ? `CNPJ ${snap.card.memberNumber}`
            : 'Guia Mensal · MEI'
          : snap.card.last4
          ? `Fatura •••• ${snap.card.last4}`
          : 'Fatura mensal',
      dueDate,
      dueDay: snap.card.dueDay || 31,
      amount,
      isEstimated: snap.invoiceTotal <= 0,
      status,
      daysUntil,
      overdue: status !== 'paid' && daysUntil !== null && daysUntil < 0,
      color: snap.card.color || '#2563EB',
      targetTab: 'cards',
    });
  }

  for (const account of state.houseAccounts ?? []) {
    const provider = HOUSE_PROVIDERS[account.provider];
    const bill = (state.houseBills ?? []).find(
      (b) => b.accountId === account.id && b.month === month
    );
    // Also detect if already paid/recorded directly in transactions (e.g. "Mob · 12/2026" or "Flexpag*Enelce")
    const matchingTx = !bill
      ? state.transactions.find(
          (tx) =>
            tx.type === 'expense' &&
            (tx.invoiceMonth ?? tx.date.slice(0, 7)) === month &&
            new RegExp(provider.name, 'i').test(tx.title)
        )
      : undefined;

    const dueDate = bill?.dueDate || (account.dueDay ? dueDateForMonth(month, account.dueDay) : '');
    const daysUntil = calcDays(dueDate);
    const amount = bill?.amount ?? matchingTx?.amount ?? account.defaultAmount ?? 0;
    const status: UpcomingDueItem['status'] = bill
      ? bill.status === 'paid'
        ? 'paid'
        : 'open'
      : matchingTx
      ? matchingTx.status === 'pago'
        ? 'paid'
        : 'open'
      : 'unbilled';

    items.push({
      id: `due-bill-${account.id}`,
      kind: 'house-bill',
      title: provider.name,
      subtitle: provider.service,
      dueDate,
      dueDay: account.dueDay || 32,
      amount,
      isEstimated: !bill && !matchingTx,
      status,
      daysUntil,
      overdue: status !== 'paid' && daysUntil !== null && daysUntil < 0,
      color: provider.color,
      targetTab: 'house-bills',
    });
  }

  return items.sort((a, b) => {
    if (a.status === 'paid' && b.status !== 'paid') return 1;
    if (a.status !== 'paid' && b.status === 'paid') return -1;
    return a.dueDay - b.dueDay;
  });
}

export interface MerchantRankItem {
  name: string;
  total: number;
  count: number;
  avgTicket: number;
  sharePct: number;
  category: Category;
}

export function computeTopMerchants(
  state: CasaState,
  month: string,
  limit = 6
): MerchantRankItem[] {
  const map = new Map<
    string,
    { cents: number; count: number; categoryCounts: Map<Category, number> }
  >();

  const add = (name: string, amount: number, category: Category) => {
    if (amount <= 0) return;
    const entry = map.get(name) ?? { cents: 0, count: 0, categoryCounts: new Map() };
    entry.cents += toCents(amount);
    entry.count += 1;
    entry.categoryCounts.set(category, (entry.categoryCounts.get(category) ?? 0) + 1);
    map.set(name, entry);
  };

  state.transactions
    .filter(
      (t) =>
        t.type === 'expense' &&
        !t.installmentRef &&
        (t.invoiceMonth ?? t.date.slice(0, 7)) === month
    )
    .forEach((t) => {
      add(normalizeMerchantName(t.title, t.store), t.amount, t.category);
    });

  state.installments.forEach((plan) => {
    const charge = installmentChargeForMonth(plan, month);
    if (charge && charge.amount > 0) {
      add(normalizeMerchantName(plan.title, plan.store), charge.amount, plan.category);
    }
  });

  const totalCents = [...map.values()].reduce((sum, v) => sum + v.cents, 0);

  return [...map.entries()]
    .map(([name, info]) => {
      const topCategory =
        [...info.categoryCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Outros';
      const total = fromCents(info.cents);
      return {
        name,
        total,
        count: info.count,
        avgTicket: fromCents(Math.round(info.cents / info.count)),
        sharePct: totalCents > 0 ? Number(((info.cents / totalCents) * 100).toFixed(1)) : 0,
        category: topCategory,
      };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export interface SpendingRhythmData {
  daily: { day: string; date: string; spent: number; cumulative: number; count: number }[];
  peakDay: { day: string; date: string; spent: number } | null;
  byWeekday: { day: string; total: number; count: number; avg: number }[];
  peakWeekday: { day: string; total: number } | null;
  monthlyHistory: {
    month: string;
    label: string;
    fixed: number;
    variable: number;
    installments: number;
    total: number;
  }[];
}

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function computeSpendingRhythm(state: CasaState, month: string): SpendingRhythmData {
  const monthExpenses = state.transactions
    .filter(
      (t) =>
        t.type === 'expense' &&
        !t.installmentRef &&
        t.amount > 0 &&
        (t.invoiceMonth ?? t.date.slice(0, 7)) === month
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const dayMap = new Map<string, { cents: number; count: number }>();
  const weekdayMap = Array.from({ length: 7 }, () => ({ cents: 0, count: 0 }));

  for (const tx of monthExpenses) {
    const c = toCents(tx.amount);
    const existing = dayMap.get(tx.date) ?? { cents: 0, count: 0 };
    existing.cents += c;
    existing.count += 1;
    dayMap.set(tx.date, existing);

    const parsed = new Date(`${tx.date}T12:00:00Z`);
    if (Number.isFinite(parsed.getTime())) {
      const wd = parsed.getUTCDay();
      weekdayMap[wd].cents += c;
      weekdayMap[wd].count += 1;
    }
  }

  let runningCents = 0;
  let peakDay: SpendingRhythmData['peakDay'] = null;
  const daily = [...dayMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, info]) => {
      runningCents += info.cents;
      const spent = fromCents(info.cents);
      const dayLabel = `${date.slice(8, 10)}/${date.slice(5, 7)}`;
      if (!peakDay || spent > peakDay.spent) {
        peakDay = { day: dayLabel, date, spent };
      }
      return {
        day: dayLabel,
        date,
        spent,
        cumulative: fromCents(runningCents),
        count: info.count,
      };
    });

  // Order weekdays Mon..Sun for intuitive Brazilian week view
  const orderedIndices = [1, 2, 3, 4, 5, 6, 0];
  let peakWeekday: SpendingRhythmData['peakWeekday'] = null;
  const byWeekday = orderedIndices.map((idx) => {
    const info = weekdayMap[idx];
    const total = fromCents(info.cents);
    const label = WEEKDAY_LABELS[idx];
    if (total > 0 && (!peakWeekday || total > peakWeekday.total)) {
      peakWeekday = { day: label, total };
    }
    return {
      day: label,
      total,
      count: info.count,
      avg: info.count > 0 ? fromCents(Math.round(info.cents / info.count)) : 0,
    };
  });

  // Monthly comparison across available months (chronological, up to 6 months)
  const months = getAvailableMonths(state, month).slice(0, 6).reverse();
  const monthlyHistory = months.map((m) => {
    const summary = computeMonthSummary(state, m);
    return {
      month: m,
      label: formatMonthLabel(m, 'short'),
      fixed: summary.fixedTotal,
      variable: summary.variableTotal,
      installments: summary.installmentsTotal,
      total: summary.totalCommitted,
    };
  });

  return {
    daily,
    peakDay,
    byWeekday,
    peakWeekday,
    monthlyHistory,
  };
}

export interface EnhancedForecastPoint {
  monthKey: string;
  month: string;
  installments: number;
  recurring: number;
  total: number;
  activeCount: number;
  endingCount: number;
}

export interface EnhancedForecastResult {
  points: EnhancedForecastPoint[];
  endingThisMonth: { id: string; title: string; amount: number; card: string }[];
  endingThisMonthTotal: number;
  recurringBaseline: number;
  reliefMonthLabel: string | null;
  reliefDropAmount: number;
}

export function computeEnhancedForecast(
  state: CasaState,
  baseMonth: string,
  months = 8
): EnhancedForecastResult {
  const cardRecurringCents = state.cards
    .filter((c) => (c.monthlyFee ?? 0) > 0)
    .reduce((sum, c) => sum + toCents(c.monthlyFee ?? 0), 0);
  const houseRecurringCents = (state.houseAccounts ?? [])
    .filter((a) => (a.defaultAmount ?? 0) > 0)
    .reduce((sum, a) => sum + toCents(a.defaultAmount ?? 0), 0);
  const recurringBaseline = fromCents(cardRecurringCents + houseRecurringCents);

  const endingThisMonth: EnhancedForecastResult['endingThisMonth'] = [];
  const points: EnhancedForecastPoint[] = [];

  for (let i = 0; i < months; i++) {
    const m = shiftMonth(baseMonth, i);
    const nextM = shiftMonth(baseMonth, i + 1);
    let instCents = 0;
    let activeCount = 0;
    let endingCount = 0;

    for (const plan of state.installments) {
      const charge = installmentChargeForMonth(plan, m);
      if (!charge || charge.amount <= 0) continue;
      instCents += toCents(charge.amount);
      activeCount += 1;
      const nextCharge = installmentChargeForMonth(plan, nextM);
      if (!nextCharge || nextCharge.amount <= 0) {
        endingCount += 1;
        if (i === 0) {
          endingThisMonth.push({
            id: plan.id,
            title: normalizeMerchantName(plan.title, plan.store),
            amount: charge.amount,
            card: plan.card,
          });
        }
      }
    }

    const installments = fromCents(instCents);
    points.push({
      monthKey: m,
      month: formatMonthLabel(m, 'short').toUpperCase(),
      installments,
      recurring: recurringBaseline,
      total: fromCents(instCents + cardRecurringCents + houseRecurringCents),
      activeCount,
      endingCount,
    });
  }

  const endingThisMonthTotal = fromCents(
    endingThisMonth.reduce((sum, p) => sum + toCents(p.amount), 0)
  );

  // Find earliest future month with significant drop (>= 30% or >= R$100 less than base month)
  const baseInst = points[0]?.installments ?? 0;
  let reliefMonthLabel: string | null = null;
  let reliefDropAmount = 0;
  if (baseInst > 0) {
    for (let i = 1; i < points.length; i++) {
      const drop = fromCents(toCents(baseInst) - toCents(points[i].installments));
      if (drop >= 100 || (baseInst > 0 && drop / baseInst >= 0.35)) {
        reliefMonthLabel = formatMonthLabel(points[i].monthKey, 'short');
        reliefDropAmount = drop;
        break;
      }
    }
    if (!reliefMonthLabel && points.length > 1) {
      const lastPoint = points[points.length - 1];
      const drop = fromCents(toCents(baseInst) - toCents(lastPoint.installments));
      if (drop > 0) {
        reliefMonthLabel = formatMonthLabel(lastPoint.monthKey, 'short');
        reliefDropAmount = drop;
      }
    }
  }

  return {
    points,
    endingThisMonth,
    endingThisMonthTotal,
    recurringBaseline,
    reliefMonthLabel,
    reliefDropAmount,
  };
}

export interface SmartInsight {
  id: string;
  tag: string;
  title: string;
  highlight: string;
  detail: string;
  tone: 'accent' | 'green' | 'amber' | 'blue' | 'berry';
  targetTab?: NavTab;
}

export function computeSmartInsights(
  state: CasaState,
  month: string,
  summary = computeMonthSummary(state, month),
  forecast = computeEnhancedForecast(state, month, 8)
): SmartInsight[] {
  const insights: SmartInsight[] = [];

  // 1. Top category / spending concentration
  const catMap = new Map<string, number>();
  state.transactions
    .filter(
      (t) =>
        t.type === 'expense' &&
        !t.installmentRef &&
        (t.invoiceMonth ?? t.date.slice(0, 7)) === month
    )
    .forEach((t) => catMap.set(t.category, (catMap.get(t.category) ?? 0) + toCents(t.amount)));
  state.installments.forEach((p) => {
    const c = installmentChargeForMonth(p, month);
    if (c && c.amount > 0) {
      catMap.set(p.category, (catMap.get(p.category) ?? 0) + toCents(c.amount));
    }
  });
  const topCat = [...catMap.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topCat && summary.totalCommitted > 0) {
    const topVal = fromCents(topCat[1]);
    const share = ((topVal / summary.totalCommitted) * 100).toFixed(0);
    insights.push({
      id: 'top-category',
      tag: 'Maior peso do mês',
      title: topCat[0],
      highlight: `${share}% do total`,
      detail: `Soma R$ ${topVal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · Ticket médio R$ ${summary.avgTicket.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      tone: 'accent',
      targetTab: 'cards',
    });
  }

  // 2. Installment relief / ending soon
  if (forecast.endingThisMonth.length > 0) {
    insights.push({
      id: 'ending-installments',
      tag: 'Alívio chegando',
      title: `${forecast.endingThisMonth.length} ${forecast.endingThisMonth.length === 1 ? 'parcela encerra' : 'parcelas encerram'}`,
      highlight: `-R$ ${forecast.endingThisMonthTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mês`,
      detail: forecast.reliefMonthLabel
        ? `Até ${forecast.reliefMonthLabel} o alívio acumula R$ ${forecast.reliefDropAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mês`
        : 'Última parcela cobrada nesta competência',
      tone: 'green',
      targetTab: 'cards',
    });
  } else if (forecast.reliefMonthLabel && forecast.reliefDropAmount > 0) {
    insights.push({
      id: 'future-relief',
      tag: 'Alívio de parcelas',
      title: `Queda em ${forecast.reliefMonthLabel}`,
      highlight: `-R$ ${forecast.reliefDropAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mês`,
      detail: `Total restante em aberto: R$ ${summary.remainingInstallmentsTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      tone: 'green',
      targetTab: 'cards',
    });
  }

  // 3. PIX savings on Wishlist
  if (summary.wishlistPixSavings > 0) {
    insights.push({
      id: 'pix-savings',
      tag: 'Economia no PIX',
      title: `${summary.activeWishCount} desejos ativos`,
      highlight: `R$ ${summary.wishlistPixSavings.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      detail: `${summary.wishlistPixSavingsPct}% a menos pagando à vista no PIX vs. a prazo`,
      tone: 'blue',
      targetTab: 'wishlist',
    });
  } else if (summary.activeWishCount > 0) {
    insights.push({
      id: 'wishlist-focus',
      tag: 'Prioridade alta',
      title: `${summary.wishlistHighCount} ${summary.wishlistHighCount === 1 ? 'item prioritário' : 'itens prioritários'}`,
      highlight: `${summary.boughtWishCount}/${state.wishlist.length} concluídos`,
      detail: 'Acompanhe promoções para reduzir o custo total do lar',
      tone: 'blue',
      targetTab: 'wishlist',
    });
  }

  // 4. Emergency reserve runway / goal coverage
  const reserve = state.settings.emergencyReserve;
  const goal = state.settings.reserveGoal ?? 0;
  const fixedBase = Math.max(summary.fixedTotal, forecast.recurringBaseline);
  if (goal > 0) {
    const pct = Math.min(100, (reserve / goal) * 100);
    const missing = Math.max(0, goal - reserve);
    const monthsCovered = fixedBase > 0 ? (reserve / fixedBase).toFixed(1) : null;
    insights.push({
      id: 'reserve-coverage',
      tag: 'Fôlego da reserva',
      title: `${pct.toFixed(1)}% da meta`,
      highlight: monthsCovered ? `${monthsCovered} meses fixos` : `Falta R$ ${missing.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
      detail:
        missing > 0
          ? `Faltam R$ ${missing.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} para R$ ${goal.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
          : 'Meta da reserva do lar atingida!',
      tone: pct >= 50 ? 'green' : 'amber',
    });
  } else if (fixedBase > 0) {
    const monthsCovered = (reserve / fixedBase).toFixed(1);
    insights.push({
      id: 'reserve-runway',
      tag: 'Fôlego da reserva',
      title: `${monthsCovered} meses de fixos`,
      highlight: `R$ ${reserve.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      detail: `Base fixa estimada em R$ ${fixedBase.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mês`,
      tone: 'amber',
    });
  }

  return insights.slice(0, 4);
}


export interface CardSpendBreakdownItem {
  id: string;
  name: string;
  label: string;
  issuer: CreditCard['issuer'] | 'other';
  color: string;
  direct: number;
  installments: number;
  total: number;
  paidAmount: number;
  openBalance: number;
  limit: number;
  utilizationPct: number;
  sharePct: number;
  lineCount: number;
  status: 'paid' | 'partial' | 'open' | 'empty';
}

export function computeSpendByCard(state: CasaState, month: string): {
  items: CardSpendBreakdownItem[];
  totalSpent: number;
} {
  const { cards } = computeCardSnapshots(state, month);
  const cardNames = new Set(state.cards.map((c) => c.name));

  const items: CardSpendBreakdownItem[] = cards.map((snap) => ({
    id: snap.card.id,
    name: snap.card.name,
    label: snap.card.label,
    issuer: snap.card.issuer,
    color: snap.card.color || '#2563EB',
    direct: snap.directPortion,
    installments: snap.installmentPortion,
    total: snap.invoiceTotal,
    paidAmount: snap.paidAmount,
    openBalance: snap.openBalance,
    limit: snap.card.limit,
    utilizationPct: snap.utilizationPct,
    sharePct: 0,
    lineCount: snap.lineCount,
    status: snap.status,
  }));

  // Also include non-card payment methods used in this month (PIX, Boleto, Débito, Dinheiro)
  const otherMap = new Map<
    string,
    { directCents: number; paidCents: number; count: number }
  >();
  state.transactions
    .filter(
      (t) =>
        t.type === 'expense' &&
        !t.installmentRef &&
        !cardNames.has(t.paymentMethod) &&
        (t.invoiceMonth ?? t.date.slice(0, 7)) === month
    )
    .forEach((t) => {
      const key = t.paymentMethod || 'Outros';
      const cur = otherMap.get(key) ?? { directCents: 0, paidCents: 0, count: 0 };
      const c = toCents(t.amount);
      cur.directCents += c;
      if (t.status === 'pago') cur.paidCents += c;
      cur.count += 1;
      otherMap.set(key, cur);
    });

  const OTHER_COLORS: Record<string, string> = {
    PIX: '#0D9488',
    Boleto: '#D97706',
    Débito: '#2563EB',
    Dinheiro: '#16A34A',
  };

  for (const [method, info] of otherMap.entries()) {
    const total = fromCents(info.directCents);
    const paidAmount = fromCents(info.paidCents);
    const openBalance = Math.max(0, fromCents(info.directCents - info.paidCents));
    items.push({
      id: `method-${method}`,
      name: method,
      label: method,
      issuer: 'other',
      color: OTHER_COLORS[method] ?? '#64748B',
      direct: total,
      installments: 0,
      total,
      paidAmount,
      openBalance,
      limit: 0,
      utilizationPct: 0,
      sharePct: 0,
      lineCount: info.count,
      status:
        total <= 0
          ? 'empty'
          : openBalance <= 0
          ? 'paid'
          : paidAmount > 0
          ? 'partial'
          : 'open',
    });
  }

  const totalCents = items.reduce((sum, i) => sum + toCents(i.total), 0);
  const totalSpent = fromCents(totalCents);

  items.forEach((item) => {
    item.sharePct =
      totalCents > 0 ? Number(((toCents(item.total) / totalCents) * 100).toFixed(1)) : 0;
  });

  items.sort((a, b) => b.total - a.total);
  return { items, totalSpent };
}

export interface HouseBillItemSnapshot {
  id: string;
  kind: 'utility' | 'fixed';
  provider?: 'enel' | 'cagece' | 'mob';
  name: string;
  service: string;
  amount: number;
  isEstimated: boolean;
  dueDate: string;
  dueDay?: number;
  status: 'paid' | 'pending' | 'overdue' | 'unbilled';
  color: string;
  logo?: string;
  logoBackground?: string;
}

export function computeHouseBillsOverview(
  state: CasaState,
  month: string,
  todayIso = new Date().toLocaleDateString('sv-SE')
): {
  utilities: HouseBillItemSnapshot[];
  fixedCommitments: HouseBillItemSnapshot[];
  allItems: HouseBillItemSnapshot[];
  utilitiesTotal: number;
  utilitiesPaid: number;
  utilitiesPending: number;
  fixedCommitmentsTotal: number;
  totalHomeFixed: number;
  monthlyHistory: { month: string; label: string; utilities: number; fixed: number; total: number }[];
} {
  const buildForMonth = (targetMonth: string) => {
    const matchedTxIds = new Set<string>();
    const utilities: HouseBillItemSnapshot[] = (state.houseAccounts ?? []).map((account) => {
      const provider = HOUSE_PROVIDERS[account.provider];
      const bill = (state.houseBills ?? []).find(
        (b) => b.accountId === account.id && b.month === targetMonth
      );
      if (bill) matchedTxIds.add(`house-bill:${bill.id}`);

      const matchingTx = !bill
        ? state.transactions.find(
            (tx) =>
              tx.type === 'expense' &&
              (tx.invoiceMonth ?? tx.date.slice(0, 7)) === targetMonth &&
              new RegExp(provider.name, 'i').test(tx.title)
          )
        : undefined;
      if (matchingTx) matchedTxIds.add(matchingTx.id);

      const dueDate =
        bill?.dueDate || (account.dueDay ? dueDateForMonth(targetMonth, account.dueDay) : '');
      const amount = bill?.amount ?? matchingTx?.amount ?? account.defaultAmount ?? 0;
      const isEstimated = !bill && !matchingTx;
      const isPaid = bill ? bill.status === 'paid' : matchingTx ? matchingTx.status === 'pago' : false;
      const status: HouseBillItemSnapshot['status'] = isPaid
        ? 'paid'
        : isEstimated
        ? 'unbilled'
        : dueDate && dueDate < todayIso
        ? 'overdue'
        : 'pending';

      return {
        id: account.id,
        kind: 'utility',
        provider: account.provider,
        name: provider.name,
        service: provider.service,
        amount,
        isEstimated,
        dueDate,
        dueDay: account.dueDay,
        status,
        color: provider.color,
        logo: provider.logo,
        logoBackground: provider.logoBackground,
      };
    });

    const fixedCommitments: HouseBillItemSnapshot[] = state.transactions
      .filter(
        (tx) =>
          tx.type === 'expense' &&
          !tx.installmentRef &&
          !matchedTxIds.has(tx.id) &&
          (tx.invoiceMonth ?? tx.date.slice(0, 7)) === targetMonth &&
          isFixedTransaction(tx)
      )
      .map((tx) => {
        const cleanName = normalizeMerchantName(tx.title, tx.store);
        const isPaid = tx.status === 'pago';
        return {
          id: tx.id,
          kind: 'fixed' as const,
          name: cleanName,
          service: tx.category,
          amount: tx.amount,
          isEstimated: false,
          dueDate: tx.date,
          status: (isPaid ? 'paid' : 'pending') as HouseBillItemSnapshot['status'],
          color: CATEGORY_COLORS[tx.category] || '#2c5aa0',
        };
      });

    const utilitiesTotal = fromCents(utilities.reduce((s, u) => s + toCents(u.amount), 0));
    const utilitiesPaid = fromCents(
      utilities.filter((u) => u.status === 'paid').reduce((s, u) => s + toCents(u.amount), 0)
    );
    const utilitiesPending = Math.max(0, fromCents(toCents(utilitiesTotal) - toCents(utilitiesPaid)));
    const fixedCommitmentsTotal = fromCents(
      fixedCommitments.reduce((s, f) => s + toCents(f.amount), 0)
    );

    return {
      utilities,
      fixedCommitments,
      utilitiesTotal,
      utilitiesPaid,
      utilitiesPending,
      fixedCommitmentsTotal,
      totalHomeFixed: fromCents(toCents(utilitiesTotal) + toCents(fixedCommitmentsTotal)),
    };
  };

  const current = buildForMonth(month);
  const allItems = [...current.utilities, ...current.fixedCommitments].sort(
    (a, b) => b.amount - a.amount
  );

  const months = getAvailableMonths(state, month).slice(0, 6).reverse();
  const monthlyHistory = months.map((m) => {
    const snap = buildForMonth(m);
    return {
      month: m,
      label: formatMonthLabel(m, 'short'),
      utilities: snap.utilitiesTotal,
      fixed: snap.fixedCommitmentsTotal,
      total: snap.totalHomeFixed,
    };
  });

  return {
    ...current,
    allItems,
    monthlyHistory,
  };
}

export interface CategorySpendRankItem {
  category: Category;
  total: number;
  count: number;
  avgTicket: number;
  sharePct: number;
  color: string;
  topItemTitle: string;
  topItemAmount: number;
}

export function computeTopCategoriesForMonth(
  state: CasaState,
  month: string
): {
  items: CategorySpendRankItem[];
  totalSpent: number;
} {
  const map = new Map<
    Category,
    { cents: number; count: number; topTitle: string; topAmount: number }
  >();

  const add = (category: Category, amount: number, title: string) => {
    if (amount <= 0) return;
    const entry = map.get(category) ?? { cents: 0, count: 0, topTitle: '', topAmount: 0 };
    entry.cents += toCents(amount);
    entry.count += 1;
    if (amount > entry.topAmount) {
      entry.topAmount = amount;
      entry.topTitle = normalizeMerchantName(title);
    }
    map.set(category, entry);
  };

  state.transactions
    .filter(
      (t) =>
        t.type === 'expense' &&
        !t.installmentRef &&
        (t.invoiceMonth ?? t.date.slice(0, 7)) === month
    )
    .forEach((t) => add(t.category, t.amount, t.title));

  state.installments.forEach((plan) => {
    const charge = installmentChargeForMonth(plan, month);
    if (charge && charge.amount > 0) {
      add(plan.category, charge.amount, plan.title);
    }
  });

  const totalCents = [...map.values()].reduce((sum, v) => sum + v.cents, 0);
  const items: CategorySpendRankItem[] = [...map.entries()]
    .map(([category, info]) => ({
      category,
      total: fromCents(info.cents),
      count: info.count,
      avgTicket: fromCents(Math.round(info.cents / info.count)),
      sharePct: totalCents > 0 ? Number(((info.cents / totalCents) * 100).toFixed(1)) : 0,
      color: CATEGORY_COLORS[category] || '#64748b',
      topItemTitle: info.topTitle,
      topItemAmount: info.topAmount,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    items,
    totalSpent: fromCents(totalCents),
  };
}
