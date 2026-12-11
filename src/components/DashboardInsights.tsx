import React, { useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard as CreditCardIcon,
  Flame,
  HeartPulse,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CasaState, NavTab } from '../types';
import {
  computeCardSnapshots,
  computeEnhancedForecast,
  computeMonthSummary,
  computeSmartInsights,
  computeSpendingRhythm,
  computeTopMerchants,
  computeUpcomingDueItems,
  formatMonthLabel,
  normalizeMerchantName,
} from '../utils/dashboardMetrics';
import { CATEGORY_COLORS, formatDateBR } from '../utils/format';
import { usePrivacy } from '../contexts/PrivacyContext';
import { BankLogo } from './BankLogo';
import { CategoryVisualMark } from './BrandMark';
import { SpotlightCard } from './reactbits';
import { StatusBadge } from './StatusBadge';
import type { SystemStatusKey } from '../utils/status';

const TOOLTIP_STYLE: React.CSSProperties = {
  background: 'var(--lg-sidebar-bg, var(--glass-bg-strong))',
  backdropFilter: 'blur(28px) saturate(210%)',
  WebkitBackdropFilter: 'blur(28px) saturate(210%)',
  border: '1px solid var(--glass-border)',
  borderRadius: '16px',
  boxShadow: 'var(--lg-sidebar-shadow, 0 16px 38px -12px rgba(15, 23, 42, 0.22))',
  fontFamily: 'var(--font-sans)',
  fontSize: '12px',
  fontWeight: 600,
  padding: '10px 14px',
  color: 'var(--ink-primary)',
};

const TONE_MAP = {
  accent: {
    color: 'var(--accent-primary)',
    bg: 'var(--accent-tint-10)',
    border: 'var(--accent-border-30)',
  },
  green: {
    color: 'var(--accent-green)',
    bg: 'rgba(22, 163, 74, 0.11)',
    border: 'rgba(22, 163, 74, 0.28)',
  },
  blue: {
    color: 'var(--accent-blue)',
    bg: 'rgba(37, 99, 235, 0.11)',
    border: 'rgba(37, 99, 235, 0.26)',
  },
  amber: {
    color: 'var(--accent-amber)',
    bg: 'rgba(217, 119, 6, 0.12)',
    border: 'rgba(217, 119, 6, 0.28)',
  },
  berry: {
    color: 'var(--accent-berry)',
    bg: 'rgba(239, 68, 68, 0.11)',
    border: 'rgba(239, 68, 68, 0.28)',
  },
} as const;

export const SmartInsightsStrip: React.FC<{
  state: CasaState;
  activeMonth: string;
  onNavigate: (tab: NavTab) => void;
  onOpenBudget: () => void;
}> = React.memo(({ state, activeMonth, onNavigate, onOpenBudget }) => {
  const { maskText } = usePrivacy();
  const insights = useMemo(() => {
    const summary = computeMonthSummary(state, activeMonth);
    const forecast = computeEnhancedForecast(state, activeMonth, 8);
    return computeSmartInsights(state, activeMonth, summary, forecast);
  }, [state, activeMonth]);

  if (insights.length === 0) return null;

  const iconFor = (id: string) => {
    if (id === 'top-category') return Flame;
    if (id === 'ending-installments' || id === 'future-relief') return TrendingDown;
    if (id === 'pix-savings' || id === 'wishlist-focus') return Sparkles;
    return ShieldCheck;
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {insights.map((item) => {
        const tone = TONE_MAP[item.tone];
        const Icon = iconFor(item.id);
        const clickable = Boolean(item.targetTab) || item.id.startsWith('reserve');
        return (
          <SpotlightCard key={item.id} interactive={clickable} className="p-4">
            <button
              type="button"
              onClick={() => {
                if (item.targetTab) onNavigate(item.targetTab);
                else if (item.id.startsWith('reserve')) onOpenBudget();
              }}
              className="flex h-full w-full cursor-pointer flex-col justify-between text-left"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    color: tone.color,
                    backgroundColor: tone.bg,
                    borderColor: tone.border,
                  }}
                >
                  <Icon className="h-3 w-3" />
                  {item.tag}
                </span>
                <span
                  className="font-mono text-xs font-extrabold tabular-nums"
                  style={{ color: tone.color }}
                >
                  {maskText(item.highlight)}
                </span>
              </div>

              <div className="mt-2.5">
                <div className="flex items-center gap-2">
                  {item.id === 'top-category' && (
                    <CategoryVisualMark category={item.title} size="sm" />
                  )}
                  <p className="truncate font-display text-sm font-bold tracking-tight">
                    {item.title}
                  </p>
                </div>
                <p
                  className="mt-0.5 line-clamp-2 font-mono text-[10px] leading-relaxed"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {maskText(item.detail)}
                </p>
              </div>
            </button>
          </SpotlightCard>
        );
      })}
    </div>
  );
});

export const CardsAndDueRadar: React.FC<{
  state: CasaState;
  activeMonth: string;
  onNavigate: (tab: NavTab) => void;
}> = React.memo(({ state, activeMonth, onNavigate }) => {
  const { fmt: formatBRL } = usePrivacy();
  const cardData = useMemo(
    () => computeCardSnapshots(state, activeMonth),
    [state, activeMonth]
  );
  const dueItems = useMemo(
    () => computeUpcomingDueItems(state, activeMonth),
    [state, activeMonth]
  );

  const openDueCount = dueItems.filter((d) => d.status !== 'paid').length;
  const totalOpenDue = dueItems
    .filter((d) => d.status !== 'paid')
    .reduce((sum, d) => sum + d.amount, 0);

  return (
    <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
      {/* Left: Cartões, Faturas & Limites */}
      <SpotlightCard interactive={false} className="h-full p-5">
        <div className="flex h-full flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                style={{
                  backgroundColor: 'var(--accent-tint-10)',
                  color: 'var(--accent-primary)',
                }}
              >
                <CreditCardIcon className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-[15.5px] font-semibold tracking-[-0.02em] leading-tight">
                  Cartões, Faturas &amp; Limites
                </h3>
                <p className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-secondary)' }}>
                  Competência {formatMonthLabel(activeMonth, 'short')} · Em aberto:{' '}
                  <strong className="font-semibold tabular-nums" style={{ color: 'var(--ink-primary)' }}>
                    {formatBRL(cardData.totalOpenBalance)}
                  </strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('cards')}
              className="apple-pill-tinted shrink-0 rounded-full px-3.5 py-1.5 text-[11.5px] font-semibold"
            >
              Gerenciar Cartões →
            </button>
          </div>

          {/* Overall credit limit utilization strip */}
          {cardData.totalLimit > 0 && (
            <div
              className="rounded-2xl border p-3.5"
              style={{
                borderColor: 'var(--border-soft)',
                backgroundColor: 'var(--bg-surface-alt)',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  Uso consolidado do limite ({cardData.overallUtilizationPct.toFixed(1)}%)
                </span>
                <span className="font-semibold tabular-nums">
                  {formatBRL(cardData.totalUsedOnCredit)}{' '}
                  <span className="font-medium" style={{ color: 'var(--ink-muted)' }}>
                    / {formatBRL(cardData.totalLimit)}
                  </span>
                </span>
              </div>
              <div
                className="mt-2.5 h-2 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--bg-inset)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.max(cardData.overallUtilizationPct > 0 ? 3 : 0, cardData.overallUtilizationPct)}%`,
                    backgroundColor:
                      cardData.overallUtilizationPct > 80
                        ? 'var(--accent-berry)'
                        : cardData.overallUtilizationPct > 50
                        ? 'var(--accent-amber)'
                        : 'var(--accent-primary)',
                  }}
                />
              </div>
            </div>
          )}

          {/* Individual cards / entities */}
          <div className="space-y-2.5">
            {cardData.cards.length === 0 ? (
              <div
                className="rounded-2xl border border-dashed p-5 text-center text-xs"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-muted)',
                }}
              >
                Nenhum cartão cadastrado ainda.
              </div>
            ) : (
              cardData.cards.map((snap) => {
                const isHealth = snap.card.issuer === 'health';
                const isMei = snap.card.issuer === 'mei';
                const cardBrand = isHealth ? '#0e7490' : isMei ? '#0f766e' : snap.card.color || '#007AFF';

                return (
                  <div
                    key={snap.card.id}
                    onClick={() => onNavigate('cards')}
                    className="cursor-pointer rounded-2xl border p-3.5 transition-all hover:-translate-y-0.5"
                    style={{
                      borderColor: 'var(--border-soft)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="relative flex h-8 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[9px] text-white"
                          style={{
                            background: `linear-gradient(135deg, color-mix(in srgb, ${cardBrand} 88%, #ffffff 12%) 0%, color-mix(in srgb, ${cardBrand} 82%, #0c1020 18%) 100%)`,
                            border: '0.5px solid rgba(255,255,255,0.34)',
                            boxShadow: `0 6px 14px -6px color-mix(in srgb, ${cardBrand} 65%, transparent), inset 0 1px 0 rgba(255,255,255,0.42)`,
                          }}
                        >
                          {isHealth ? (
                            <HeartPulse className="h-4 w-4" />
                          ) : isMei ? (
                            <Building2 className="h-4 w-4" />
                          ) : (
                            <BankLogo
                              issuer={snap.card.issuer}
                              color={snap.card.issuer === 'bb' ? '#F7D117' : '#FFFFFF'}
                              className="h-4 w-6"
                            />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">{snap.card.label}</p>
                            {isMei && snap.card.memberNumber ? (
                              <span
                                className="truncate text-[11px] tabular-nums"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                CNPJ {snap.card.memberNumber}
                              </span>
                            ) : (
                              snap.card.last4 && (
                                <span
                                  className="text-[11px] tabular-nums"
                                  style={{ color: 'var(--ink-muted)' }}
                                >
                                  •••• {snap.card.last4}
                                </span>
                              )
                            )}
                          </div>
                          <p
                            className="mt-0.5 text-[11.5px] tabular-nums"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {snap.card.dueDay > 0 ? `Vence dia ${snap.card.dueDay}` : 'Recorrente'}
                            {snap.lineCount > 0 ? ` · ${snap.lineCount} lanç.` : ''}
                            {snap.installmentPortion > 0
                              ? ` · Parcelas ${formatBRL(snap.installmentPortion)}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-[14.5px] font-bold tracking-[-0.02em] tabular-nums">
                          {formatBRL(snap.invoiceTotal)}
                        </p>
                        <div className="mt-1">
                          <StatusBadge status={snap.status} compact />
                        </div>
                      </div>
                    </div>

                    {snap.card.limit > 0 && (
                      <div className="mt-2.5">
                        <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
                          <span style={{ color: 'var(--ink-muted)' }}>
                            Limite usado: {snap.utilizationPct.toFixed(1)}%
                          </span>
                          <span style={{ color: 'var(--ink-secondary)' }}>
                            Disp. <strong>{formatBRL(snap.availableLimit)}</strong>
                          </span>
                        </div>
                        <div
                          className="h-1.5 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: 'var(--bg-inset)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${Math.max(snap.utilizationPct > 0 ? 2 : 0, snap.utilizationPct)}%`,
                              backgroundColor: snap.card.color || 'var(--accent-primary)',
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </SpotlightCard>

      {/* Right: Agenda de Vencimentos & Contas da Casa */}
      <SpotlightCard interactive={false} className="h-full p-5">
        <div className="flex h-full flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                style={{
                  backgroundColor: 'var(--accent-tint-10)',
                  color: 'var(--accent-primary)',
                }}
              >
                <CalendarClock className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold leading-tight">
                  Agenda de Vencimentos &amp; Contas
                </h3>
                <p className="font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {openDueCount > 0
                    ? `${openDueCount} pendente(s) · Soma prevista ${formatBRL(totalOpenDue)}`
                    : 'Tudo em dia para esta competência!'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('house-bills')}
              className="retro-btn shrink-0 rounded-full px-3 py-1 font-mono text-[10px] font-bold"
              style={{
                backgroundColor: 'var(--accent-tint-15)',
                color: 'var(--accent-primary)',
              }}
            >
              Contas de Casa →
            </button>
          </div>

          <div className="flex-1 space-y-2">
            {dueItems.length === 0 ? (
              <div
                className="flex h-full items-center justify-center rounded-2xl border border-dashed p-6 text-center font-mono text-xs"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
              >
                Configure cartões ou contas de casa para acompanhar os vencimentos.
              </div>
            ) : (
              dueItems.map((item) => {
                const statusKey: SystemStatusKey =
                  item.status === 'paid'
                    ? 'paid'
                    : item.overdue
                    ? 'overdue'
                    : item.status === 'unbilled'
                    ? 'unbilled'
                    : item.status === 'partial'
                    ? 'partial'
                    : 'open';
                const customLabel =
                  item.status === 'paid'
                    ? undefined
                    : item.overdue
                    ? `Vencido há ${Math.abs(item.daysUntil ?? 0)}d`
                    : item.status === 'unbilled'
                    ? item.dueDate
                      ? `Dia ${item.dueDay} · A lançar`
                      : 'A configurar'
                    : item.daysUntil === 0
                    ? 'Vence hoje'
                    : item.daysUntil !== null && item.daysUntil > 0 && item.daysUntil <= 7
                    ? `Vence em ${item.daysUntil}d`
                    : undefined;

                return (
                  <div
                    key={item.id}
                    onClick={() => onNavigate(item.targetTab)}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-all hover:-translate-y-0.5"
                    style={{
                      borderColor: item.overdue
                        ? 'rgba(239, 68, 68, 0.35)'
                        : 'var(--border-soft)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: `${item.color}1a`,
                          color: item.color,
                        }}
                      >
                        {item.status === 'paid' ? (
                          <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-green)' }} />
                        ) : item.kind === 'house-bill' ? (
                          <ReceiptText className="h-4 w-4" />
                        ) : (
                          <CreditCardIcon className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold">{item.title}</p>
                        <p
                          className="truncate font-mono text-[10px]"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          {item.subtitle}
                          {item.dueDate ? ` · ${formatDateBR(item.dueDate)}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-mono text-xs font-bold tabular-nums">
                        {item.amount > 0 ? (
                          <>
                            {item.isEstimated ? '~' : ''}
                            {formatBRL(item.amount)}
                          </>
                        ) : (
                          <span style={{ color: 'var(--ink-muted)' }}>Definir</span>
                        )}
                      </span>
                      <StatusBadge status={statusKey} label={customLabel} compact />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
});

export const SpendingBehaviorRow: React.FC<{
  state: CasaState;
  activeMonth: string;
  accentColor: string;
  onNavigate: (tab: NavTab) => void;
}> = React.memo(({ state, activeMonth, accentColor, onNavigate }) => {
  const reducedMotion = useReducedMotion();
  const { fmt: formatBRL, fmtAxis } = usePrivacy();
  const [rhythmMode, setRhythmMode] = useState<'daily' | 'weekday' | 'monthly'>('daily');
  const [rankMode, setRankMode] = useState<'merchants' | 'largest' | 'recent'>('merchants');

  const rhythm = useMemo(
    () => computeSpendingRhythm(state, activeMonth),
    [state, activeMonth]
  );
  const summary = useMemo(
    () => computeMonthSummary(state, activeMonth),
    [state, activeMonth]
  );
  const topMerchants = useMemo(
    () => computeTopMerchants(state, activeMonth, 6),
    [state, activeMonth]
  );

  const largestExpenses = useMemo(() => {
    return state.transactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          !t.installmentRef &&
          (t.invoiceMonth ?? t.date.slice(0, 7)) === activeMonth
      )
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [state.transactions, activeMonth]);

  const recentTxs = useMemo(() => {
    return [...state.transactions]
      .filter((t) => (t.invoiceMonth ?? t.date.slice(0, 7)) === activeMonth)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [state.transactions, activeMonth]);

  const maxMerchantValue = topMerchants[0]?.total || 1;

  return (
    <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
      {/* Left: Ritmo de Gastos (Dia a Dia / Dia da Semana / Mês a Mês) */}
      <SpotlightCard interactive={false} className="dashboard-chart h-full p-5">
        <div className="flex h-full flex-col justify-between gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                style={{
                  backgroundColor: 'var(--accent-tint-10)',
                  color: 'var(--accent-primary)',
                }}
              >
                <TrendingUp className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold leading-tight">
                  {rhythmMode === 'daily'
                    ? 'Ritmo Diário & Acumulado'
                    : rhythmMode === 'weekday'
                    ? 'Gastos por Dia da Semana'
                    : 'Evolução Mês a Mês'}
                </h3>
                <p className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {rhythmMode === 'daily' && rhythm.peakDay
                    ? `Pico em ${rhythm.peakDay.day} (${formatBRL(rhythm.peakDay.spent)}) · Média ${formatBRL(summary.dailyAverage)}/dia`
                    : rhythmMode === 'weekday' && rhythm.peakWeekday
                    ? `Dia de maior gasto: ${rhythm.peakWeekday.day} (${formatBRL(rhythm.peakWeekday.total)})`
                    : 'Comparativo entre gastos fixos, variáveis e parcelas.'}
                </p>
              </div>
            </div>

            <div className="apple-segmented">
              {(
                [
                  { id: 'daily', label: 'Diário' },
                  { id: 'weekday', label: 'Semana' },
                  { id: 'monthly', label: 'Meses' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-active={rhythmMode === tab.id}
                  onClick={() => setRhythmMode(tab.id)}
                  className="apple-segmented-btn"
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-56 w-full">
            {rhythmMode === 'daily' ? (
              rhythm.daily.length === 0 ? (
                <div
                  className="flex h-full items-center justify-center rounded-2xl border border-dashed font-mono text-xs"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
                >
                  Sem gastos diários registrados em {formatMonthLabel(activeMonth, 'short')}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={rhythm.daily}
                    margin={{ top: 10, right: 10, left: 0, bottom: 2 }}
                  >
                    <defs>
                      <linearGradient id="dailyCumGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={accentColor} stopOpacity={0.22} />
                        <stop offset="95%" stopColor={accentColor} stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border-soft)" strokeOpacity={0.65} vertical={false} />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: 'var(--ink-muted)', fontSize: 11, fontFamily: 'var(--font-sans)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => fmtAxis(Number(v))}
                      tick={{ fill: 'var(--ink-muted)', fontSize: 11, fontFamily: 'var(--font-sans)' }}
                      axisLine={false}
                      tickLine={false}
                      width={60}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      cursor={{ fill: 'var(--accent-tint-06)', radius: 8 }}
                      formatter={(value: number, name: string) => [
                        formatBRL(value),
                        name === 'spent' ? 'No dia' : 'Acumulado',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulative"
                      stroke={accentColor}
                      strokeWidth={2.4}
                      fill="url(#dailyCumGrad)"
                      isAnimationActive={!reducedMotion}
                      animationDuration={900}
                    />
                    <Bar
                      dataKey="spent"
                      fill={accentColor}
                      fillOpacity={0.15}
                      stroke={accentColor}
                      strokeWidth={1.75}
                      radius={[8, 8, 2, 2]}
                      maxBarSize={24}
                      isAnimationActive={!reducedMotion}
                      animationDuration={900}
                    />
                    <Line
                      type="monotone"
                      dataKey="cumulative"
                      stroke={accentColor}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 5, fill: accentColor, stroke: '#fff', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              )
            ) : rhythmMode === 'weekday' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={rhythm.byWeekday}
                  margin={{ top: 10, right: 10, left: 0, bottom: 2 }}
                >
                  <CartesianGrid stroke="var(--border-soft)" strokeOpacity={0.65} vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: 'var(--ink-muted)', fontSize: 11, fontFamily: 'var(--font-sans)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => fmtAxis(Number(v))}
                    tick={{ fill: 'var(--ink-muted)', fontSize: 11, fontFamily: 'var(--font-sans)' }}
                    axisLine={false}
                    tickLine={false}
                    width={60}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    cursor={{ fill: 'var(--accent-tint-06)', radius: 10 }}
                    formatter={(value: number, _name: string, item: { payload?: { count?: number; avg?: number } }) => [
                      `${formatBRL(value)} (${item?.payload?.count ?? 0} compras · média ${formatBRL(item?.payload?.avg ?? 0)})`,
                      'Total',
                    ]}
                  />
                  <Bar
                    dataKey="total"
                    radius={[10, 10, 4, 4]}
                    maxBarSize={38}
                    isAnimationActive={!reducedMotion}
                    animationDuration={850}
                  >
                    {rhythm.byWeekday.map((entry) => {
                      const isPeak = rhythm.peakWeekday?.day === entry.day;
                      const col = isPeak ? accentColor : 'var(--ink-secondary)';
                      return (
                        <Cell
                          key={entry.day}
                          fill={col}
                          fillOpacity={isPeak ? 0.2 : 0.12}
                          stroke={col}
                          strokeWidth={1.75}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={rhythm.monthlyHistory}
                  margin={{ top: 10, right: 10, left: 0, bottom: 2 }}
                >
                  <CartesianGrid stroke="var(--border-soft)" strokeOpacity={0.65} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: 'var(--ink-muted)', fontSize: 11, fontFamily: 'var(--font-sans)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => fmtAxis(Number(v))}
                    tick={{ fill: 'var(--ink-muted)', fontSize: 11, fontFamily: 'var(--font-sans)' }}
                    axisLine={false}
                    tickLine={false}
                    width={60}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    cursor={{ fill: 'var(--accent-tint-06)', radius: 10 }}
                    formatter={(value: number, name: string) => [
                      formatBRL(value),
                      name === 'fixed'
                        ? 'Fixos & Contas'
                        : name === 'installments'
                        ? 'Parcelas'
                        : 'Variáveis',
                    ]}
                  />
                  <Bar
                    dataKey="fixed"
                    stackId="m"
                    fill="#007AFF"
                    fillOpacity={0.15}
                    stroke="#007AFF"
                    strokeWidth={1.6}
                    radius={[0, 0, 4, 4]}
                    maxBarSize={44}
                    isAnimationActive={!reducedMotion}
                  />
                  <Bar
                    dataKey="installments"
                    stackId="m"
                    fill="#FF9500"
                    fillOpacity={0.15}
                    stroke="#FF9500"
                    strokeWidth={1.6}
                    radius={[0, 0, 0, 0]}
                    maxBarSize={44}
                    isAnimationActive={!reducedMotion}
                  />
                  <Bar
                    dataKey="variable"
                    stackId="m"
                    fill={accentColor}
                    fillOpacity={0.15}
                    stroke={accentColor}
                    strokeWidth={1.75}
                    radius={[10, 10, 0, 0]}
                    maxBarSize={44}
                    isAnimationActive={!reducedMotion}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 font-mono text-[10px]"
            style={{ borderColor: 'var(--border-soft)', color: 'var(--ink-muted)' }}
          >
            <span>
              {summary.txCount} lançamentos · Ticket médio{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>{formatBRL(summary.avgTicket)}</strong>
            </span>
            {summary.largestPurchase && (
              <span>
                Maior gasto:{' '}
                <strong style={{ color: 'var(--ink-primary)' }}>
                  {summary.largestPurchase.title} ({formatBRL(summary.largestPurchase.amount)})
                </strong>
              </span>
            )}
          </div>
        </div>
      </SpotlightCard>

      {/* Right: Top Estabelecimentos / Maiores Gastos / Últimos Registros */}
      <SpotlightCard interactive={false} className="h-full p-5">
        <div className="flex h-full flex-col justify-between gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                style={{
                  backgroundColor: 'var(--accent-tint-10)',
                  color: 'var(--accent-primary)',
                }}
              >
                {rankMode === 'merchants' ? (
                  <Store className="h-4 w-4" />
                ) : (
                  <ReceiptText className="h-4 w-4" />
                )}
              </span>
              <div>
                <h3 className="font-display text-base font-bold leading-tight">
                  {rankMode === 'merchants'
                    ? 'Onde Vai o Seu Dinheiro'
                    : rankMode === 'largest'
                    ? 'Maiores Compras do Mês'
                    : 'Últimos Lançamentos'}
                </h3>
                <p className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {rankMode === 'merchants'
                    ? 'Estabelecimentos agrupados por volume e ticket médio.'
                    : rankMode === 'largest'
                    ? 'Despesas individuais de maior impacto na competência.'
                    : `Movimentações mais recentes de ${formatMonthLabel(activeMonth, 'short')}.`}
                </p>
              </div>
            </div>

            <div className="apple-segmented">
              {(
                [
                  { id: 'merchants', label: 'Top Locais' },
                  { id: 'largest', label: 'Maiores' },
                  { id: 'recent', label: 'Recentes' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-active={rankMode === tab.id}
                  onClick={() => setRankMode(tab.id)}
                  className="apple-segmented-btn"
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-2.5">
            {rankMode === 'merchants' ? (
              topMerchants.length === 0 ? (
                <div
                  className="flex h-48 items-center justify-center rounded-2xl border border-dashed font-mono text-xs"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
                >
                  Nenhum estabelecimento encontrado nesta competência.
                </div>
              ) : (
                topMerchants.map((item, idx) => {
                  const barWidth = Math.max(8, (item.total / maxMerchantValue) * 100);
                  const catColor =
                    idx === 0
                      ? accentColor
                      : CATEGORY_COLORS[item.category] || '#2563EB';
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <CategoryVisualMark
                            name={item.name}
                            category={item.category}
                            size="sm"
                          />
                          <span className="truncate font-semibold">{item.name}</span>
                          <span
                            className="shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold"
                            style={{
                              backgroundColor: 'var(--bg-surface-alt)',
                              color: 'var(--ink-secondary)',
                            }}
                          >
                            {item.count}x
                          </span>
                        </div>
                        <div className="flex shrink-0 items-baseline gap-1.5 font-mono text-xs">
                          <span className="font-bold tabular-nums">{formatBRL(item.total)}</span>
                          <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                            ({item.sharePct.toFixed(0)}%)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div
                          className="h-1.5 flex-1 overflow-hidden rounded-full"
                          style={{ backgroundColor: 'var(--bg-inset)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{ width: `${barWidth}%`, backgroundColor: catColor }}
                          />
                        </div>
                        <span
                          className="shrink-0 font-mono text-[9px]"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          média {formatBRL(item.avgTicket)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )
            ) : rankMode === 'largest' ? (
              largestExpenses.length === 0 ? (
                <div
                  className="flex h-48 items-center justify-center rounded-2xl border border-dashed font-mono text-xs"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
                >
                  Sem compras registradas nesta competência.
                </div>
              ) : (
                largestExpenses.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2"
                    style={{
                      borderColor: 'var(--border-soft)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CategoryVisualMark
                        name={tx.title}
                        category={tx.category}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold">
                          {normalizeMerchantName(tx.title, tx.store)}
                        </p>
                        <p
                          className="truncate font-mono text-[10px]"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          {formatDateBR(tx.date)} · {tx.category} · {tx.paymentMethod}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold tabular-nums">
                      {formatBRL(tx.amount)}
                    </span>
                  </div>
                ))
              )
            ) : recentTxs.length === 0 ? (
              <div
                className="flex h-48 items-center justify-center rounded-2xl border border-dashed font-mono text-xs"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
              >
                Sem lançamentos recentes nesta competência.
              </div>
            ) : (
              recentTxs.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2"
                  style={{
                    borderColor: 'var(--border-soft)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {tx.type === 'income' ? (
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: 'rgba(22, 163, 74, 0.14)',
                          color: 'var(--accent-green)',
                        }}
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <CategoryVisualMark
                        name={tx.title}
                        category={tx.category}
                        size="md"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">{tx.title}</p>
                      <p
                        className="truncate font-mono text-[10px]"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {formatDateBR(tx.date)} · {tx.category}
                      </p>
                    </div>
                  </div>
                  <span
                    className="shrink-0 font-mono text-xs font-bold tabular-nums"
                    style={{
                      color:
                        tx.type === 'income' ? 'var(--accent-green)' : 'var(--ink-primary)',
                    }}
                  >
                    {tx.type === 'income' ? '+' : '-'} {formatBRL(tx.amount)}
                  </span>
                </div>
              ))
            )}
          </div>

          <div
            className="flex items-center justify-between border-t pt-2.5 font-mono text-[10px]"
            style={{ borderColor: 'var(--border-soft)', color: 'var(--ink-muted)' }}
          >
            <span>Total registrado: {state.transactions.length} lançamentos</span>
            <button
              type="button"
              onClick={() => onNavigate('cards')}
              className="cursor-pointer font-bold hover:underline"
              style={{ color: 'var(--accent-primary)' }}
            >
              Ver Cartões →
            </button>
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
});
