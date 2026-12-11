import React, { useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  CreditCard as CreditCardIcon,
  Flame,
  HeartPulse,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CasaState, NavTab } from '../types';
import {
  computeHouseBillsOverview,
  computeSpendByCard,
  computeTopCategoriesForMonth,
  formatMonthLabel,
} from '../utils/dashboardMetrics';
import { formatDateBR } from '../utils/format';
import { usePrivacy } from '../contexts/PrivacyContext';
import { BankLogo } from './BankLogo';
import { CategoryVisualMark } from './BrandMark';
import { SpotlightCard } from './reactbits';
import { StatusBadge } from './StatusBadge';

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

/**
 * 1. QUANTIA GASTA POR CARTÃO & MEIO DE PAGAMENTO
 */
export const SpendByCardChartCard: React.FC<{
  state: CasaState;
  activeMonth: string;
  accentColor: string;
  onNavigate: (tab: NavTab) => void;
}> = React.memo(({ state, activeMonth, accentColor, onNavigate }) => {
  const reduced = useReducedMotion();
  const { fmt: formatBRL, fmtAxis } = usePrivacy();
  const { items, totalSpent } = useMemo(
    () => computeSpendByCard(state, activeMonth),
    [state, activeMonth]
  );

  const chartData = useMemo(
    () =>
      items.map((item) => ({
        name: item.label.length > 14 ? `${item.label.slice(0, 13)}…` : item.label,
        fullName: item.label,
        direct: item.direct,
        installments: item.installments,
        total: item.total,
        color: item.color,
      })),
    [items]
  );

  return (
    <SpotlightCard interactive={false} className="dashboard-chart h-full p-5">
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
                Gastos por Cartão &amp; Pagamento
              </h3>
              <p className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-secondary)' }}>
                {formatMonthLabel(activeMonth, 'short')} · Total consolidado:{' '}
                <strong className="font-semibold tabular-nums" style={{ color: 'var(--ink-primary)' }}>{formatBRL(totalSpent)}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('cards')}
            className="apple-pill-tinted shrink-0 rounded-full px-3.5 py-1.5 text-[11.5px] font-semibold"
          >
            Ver Faturas →
          </button>
        </div>

        <div className="h-48 w-full">
          {chartData.length === 0 || totalSpent <= 0 ? (
            <div
              className="flex h-full items-center justify-center rounded-2xl border border-dashed font-mono text-xs"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
            >
              Sem gastos em cartões ou meios de pagamento nesta competência.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
                <CartesianGrid stroke="var(--border-soft)" strokeOpacity={0.65} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11, fontFamily: 'var(--font-sans)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => fmtAxis(Number(v))}
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11, fontFamily: 'var(--font-sans)' }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  cursor={{ fill: 'var(--accent-tint-06)', radius: 10 }}
                  formatter={(value: number, name: string): [string, string] => [
                    formatBRL(value),
                    name === 'direct' ? 'À vista / Fixo' : 'Parcelas',
                  ]}
                  labelFormatter={(_label, payload) =>
                    (payload?.[0]?.payload as { fullName?: string } | undefined)?.fullName ?? _label
                  }
                />
                <Legend
                  formatter={(v) => (v === 'direct' ? 'À vista / Fixo' : 'Parcelas')}
                  wrapperStyle={{ fontFamily: 'var(--font-sans)', fontSize: '11px', fontWeight: 500 }}
                />
                <Bar
                  dataKey="direct"
                  stackId="card"
                  fill={accentColor}
                  fillOpacity={0.15}
                  stroke={accentColor}
                  strokeWidth={1.75}
                  radius={[4, 4, 4, 4]}
                  maxBarSize={48}
                  isAnimationActive={!reduced}
                  animationDuration={800}
                >
                  {chartData.map((entry) => {
                    const col = entry.color || accentColor;
                    return (
                      <Cell
                        key={entry.fullName}
                        fill={col}
                        fillOpacity={0.15}
                        stroke={col}
                        strokeWidth={1.75}
                      />
                    );
                  })}
                </Bar>
                <Bar
                  dataKey="installments"
                  stackId="card"
                  fill="#FF9500"
                  fillOpacity={0.15}
                  stroke="#FF9500"
                  strokeWidth={1.75}
                  radius={[10, 10, 0, 0]}
                  maxBarSize={48}
                  isAnimationActive={!reduced}
                  animationDuration={800}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Summary breakdown pills per card */}
        <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-soft)' }}>
          {items.slice(0, 4).map((item) => (
            <div
              key={item.id}
              onClick={() => onNavigate('cards')}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-all hover:-translate-y-0.5"
              style={{
                borderColor: 'var(--border-soft)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                  style={{ backgroundColor: item.color }}
                >
                  {item.issuer === 'health' ? (
                    <HeartPulse className="h-3.5 w-3.5" />
                  ) : item.issuer === 'mei' ? (
                    <Building2 className="h-3.5 w-3.5" />
                  ) : item.issuer === 'other' ? (
                    <Wallet className="h-3.5 w-3.5" />
                  ) : (
                    <BankLogo
                      issuer={item.issuer}
                      color={item.issuer === 'bb' ? '#F7D117' : '#FFFFFF'}
                      className="h-4 w-5"
                    />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold">{item.label}</p>
                  <p className="text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    {item.sharePct.toFixed(1)}% do mês
                    {item.installments > 0 ? ` · Parcelas ${formatBRL(item.installments)}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge status={item.status} compact />
                <span className="text-[13px] font-bold tabular-nums">
                  {formatBRL(item.total)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </SpotlightCard>
  );
});

/**
 * 2. CONTAS DE CASA & CUSTO FIXO DO LAR (ENEL, CAGECE, MOB + FIXOS)
 */
export const HouseBillsChartCard: React.FC<{
  state: CasaState;
  activeMonth: string;
  accentColor: string;
  onNavigate: (tab: NavTab) => void;
}> = React.memo(({ state, activeMonth, accentColor, onNavigate }) => {
  const reduced = useReducedMotion();
  const { fmt: formatBRL, fmtAxis } = usePrivacy();
  const [view, setView] = useState<'current' | 'history'>('current');

  const overview = useMemo(
    () => computeHouseBillsOverview(state, activeMonth),
    [state, activeMonth]
  );

  const barData = useMemo(
    () =>
      overview.allItems
        .filter((i) => i.amount > 0)
        .slice(0, 7)
        .map((i) => ({
          name: i.name.length > 13 ? `${i.name.slice(0, 12)}…` : i.name,
          fullName: i.name,
          value: i.amount,
          color: i.color,
          service: i.service,
        })),
    [overview.allItems]
  );

  return (
    <SpotlightCard interactive={false} className="dashboard-chart h-full p-5">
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
              <ReceiptText className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-[15.5px] font-semibold tracking-[-0.02em] leading-tight">
                Contas de Casa &amp; Custos Fixos
              </h3>
              <p className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-secondary)' }}>
                Utilidades {formatBRL(overview.utilitiesTotal)} · Fixos totais:{' '}
                <strong className="font-semibold tabular-nums" style={{ color: 'var(--ink-primary)' }}>
                  {formatBRL(overview.totalHomeFixed)}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="apple-segmented">
              <button
                type="button"
                data-active={view === 'current'}
                onClick={() => setView('current')}
                className="apple-segmented-btn"
              >
                Mês
              </button>
              <button
                type="button"
                data-active={view === 'history'}
                onClick={() => setView('history')}
                className="apple-segmented-btn"
              >
                Histórico
              </button>
            </div>
          </div>
        </div>

        {/* Chart Area */}
        <div className="h-48 w-full">
          {view === 'current' ? (
            barData.length === 0 ? (
              <div
                className="flex h-full items-center justify-center rounded-2xl border border-dashed font-mono text-xs"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
              >
                Cadastre valores nas contas da casa (Enel, Cagece, Mob) para visualizar o gráfico.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
                  <CartesianGrid
                    stroke="var(--border-soft)"
                    strokeOpacity={0.65}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{
                      fill: 'var(--ink-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-sans)',
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => fmtAxis(Number(v))}
                    tick={{
                      fill: 'var(--ink-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-sans)',
                    }}
                    axisLine={false}
                    tickLine={false}
                    width={62}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    cursor={{ fill: 'var(--accent-tint-06)', radius: 10 }}
                    formatter={(value: number, _name: string, item: { payload?: { service?: string } }): [string, string] => [
                      formatBRL(value),
                      item?.payload?.service || 'Valor',
                    ]}
                    labelFormatter={(_label, payload) =>
                      (payload?.[0]?.payload as { fullName?: string } | undefined)?.fullName ??
                      _label
                    }
                  />
                  <Bar
                    dataKey="value"
                    radius={[10, 10, 4, 4]}
                    maxBarSize={44}
                    isAnimationActive={!reduced}
                    animationDuration={800}
                  >
                    {barData.map((entry, idx) => {
                      const col = entry.color || (idx === 0 ? accentColor : '#007AFF');
                      return (
                        <Cell
                          key={entry.fullName}
                          fill={col}
                          fillOpacity={0.15}
                          stroke={col}
                          strokeWidth={1.75}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={overview.monthlyHistory}
                margin={{ top: 10, right: 12, left: 0, bottom: 2 }}
              >
                <CartesianGrid
                  stroke="var(--border-soft)"
                  strokeOpacity={0.65}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{
                    fill: 'var(--ink-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => fmtAxis(Number(v))}
                  tick={{
                    fill: 'var(--ink-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-sans)',
                  }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  cursor={{ fill: 'var(--accent-tint-06)', radius: 10 }}
                  formatter={(value: number, name: string) => [
                    formatBRL(value),
                    name === 'utilities' ? 'Contas de Casa' : 'Outros Fixos',
                  ]}
                />
                <Legend
                  formatter={(v) => (v === 'utilities' ? 'Contas de Casa' : 'Outros Fixos')}
                  wrapperStyle={{ fontFamily: 'var(--font-sans)', fontSize: '11px', fontWeight: 500 }}
                />
                <Bar
                  dataKey="utilities"
                  stackId="hb"
                  fill="#34C759"
                  fillOpacity={0.15}
                  stroke="#34C759"
                  strokeWidth={1.75}
                  radius={[0, 0, 4, 4]}
                  maxBarSize={42}
                  isAnimationActive={!reduced}
                />
                <Bar
                  dataKey="fixed"
                  stackId="hb"
                  fill={accentColor}
                  fillOpacity={0.15}
                  stroke={accentColor}
                  strokeWidth={1.75}
                  radius={[10, 10, 0, 0]}
                  maxBarSize={42}
                  isAnimationActive={!reduced}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Provider utility strip (Enel, Cagece, Mob) */}
        <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-soft)' }}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {overview.utilities.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate('house-bills')}
                className="flex cursor-pointer flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition-all hover:-translate-y-0.5"
                style={{
                  borderColor: 'var(--border-soft)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  {item.logo ? (
                    <span
                      className="flex h-6 w-14 items-center justify-center rounded-md border px-1.5"
                      style={{
                        borderColor: 'var(--border-soft)',
                        backgroundColor: item.logoBackground || '#fff',
                      }}
                    >
                      <img
                        src={item.logo}
                        alt={item.name}
                        className="max-h-4 w-full object-contain"
                      />
                    </span>
                  ) : (
                    <span className="text-xs font-bold">{item.name}</span>
                  )}
                  <StatusBadge status={item.status} compact />
                </div>
                <div>
                  <p className="font-mono text-sm font-bold tabular-nums">
                    {item.amount > 0 ? (
                      <>
                        {item.isEstimated ? '~' : ''}
                        {formatBRL(item.amount)}
                      </>
                    ) : (
                      <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                        Sem valor
                      </span>
                    )}
                  </p>
                  <p className="truncate font-mono text-[9px]" style={{ color: 'var(--ink-muted)' }}>
                    {item.dueDate ? `Vence ${formatDateBR(item.dueDate)}` : item.service}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
});

/**
 * 3. MAIORES GASTOS DO MÊS POR CATEGORIA (COM LOGOS IFOOD, UBER, SHOPEE, 99 + ÍCONES)
 */
export const TopCategoriesChartCard: React.FC<{
  state: CasaState;
  activeMonth: string;
  accentColor: string;
  onNavigate: (tab: NavTab) => void;
}> = React.memo(({ state, activeMonth, accentColor, onNavigate }) => {
  const reduced = useReducedMotion();
  const { fmt: formatBRL, fmtAxis } = usePrivacy();
  const [mode, setMode] = useState<'ranking' | 'bars'>('ranking');

  const { items, totalSpent } = useMemo(
    () => computeTopCategoriesForMonth(state, activeMonth),
    [state, activeMonth]
  );

  const topItems = items.slice(0, 7);
  const maxVal = topItems[0]?.total || 1;

  return (
    <SpotlightCard interactive={false} className="dashboard-chart h-full p-5">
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
              {mode === 'ranking' ? (
                <Flame className="h-4 w-4" />
              ) : (
                <BarChart3 className="h-4 w-4" />
              )}
            </span>
            <div>
              <h3 className="font-display text-[15.5px] font-semibold tracking-[-0.02em] leading-tight">
                Maiores Gastos do Mês por Categoria
              </h3>
              <p className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-secondary)' }}>
                {formatMonthLabel(activeMonth, 'short')} · {items.length} categorias ·{' '}
                <strong className="font-semibold tabular-nums" style={{ color: 'var(--ink-primary)' }}>{formatBRL(totalSpent)}</strong>
              </p>
            </div>
          </div>

          <div className="apple-segmented">
            <button
              type="button"
              data-active={mode === 'ranking'}
              onClick={() => setMode('ranking')}
              className="apple-segmented-btn"
            >
              Ranking
            </button>
            <button
              type="button"
              data-active={mode === 'bars'}
              onClick={() => setMode('bars')}
              className="apple-segmented-btn"
            >
              Barras
            </button>
          </div>
        </div>

        {topItems.length === 0 ? (
          <div
            className="flex h-56 items-center justify-center rounded-2xl border border-dashed font-mono text-xs"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
          >
            Nenhum gasto categorizado em {formatMonthLabel(activeMonth, 'short')}.
          </div>
        ) : mode === 'ranking' ? (
          <div className="flex-1 space-y-3">
            {topItems.map((item, idx) => {
              const widthPct = Math.max(6, (item.total / maxVal) * 100);
              const barColor = item.color || (idx === 0 ? accentColor : '#2563EB');
              return (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <CategoryVisualMark category={item.category} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-semibold">{item.category}</span>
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
                        <p
                          className="truncate font-mono text-[9.5px]"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          Média {formatBRL(item.avgTicket)}
                          {item.topItemTitle ? ` · Maior: ${item.topItemTitle}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono">
                      <span className="block text-xs font-bold tabular-nums">
                        {formatBRL(item.total)}
                      </span>
                      <span className="text-[10px] font-semibold" style={{ color: barColor }}>
                        {item.sharePct.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  <div
                    className="h-2.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-inset)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: `color-mix(in srgb, ${barColor} 18%, transparent)`,
                        border: `1.5px solid ${barColor}`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topItems.map((i) => ({
                    name: i.category.length > 12 ? `${i.category.slice(0, 11)}…` : i.category,
                    fullName: i.category,
                    total: i.total,
                    count: i.count,
                    color: i.color,
                  }))}
                  margin={{ top: 10, right: 12, left: 0, bottom: 2 }}
                >
                  <CartesianGrid
                    stroke="var(--border-soft)"
                    strokeOpacity={0.65}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{
                      fill: 'var(--ink-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-sans)',
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => fmtAxis(Number(v))}
                    tick={{
                      fill: 'var(--ink-muted)',
                      fontSize: 11,
                      fontFamily: 'var(--font-sans)',
                    }}
                    axisLine={false}
                    tickLine={false}
                    width={62}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    cursor={{ fill: 'var(--accent-tint-06)', radius: 10 }}
                    formatter={(value: number, _name: string, item: { payload?: { count?: number } }): [string, string] => [
                      `${formatBRL(value)} (${item?.payload?.count ?? 0} lanç.)`,
                      'Total',
                    ]}
                    labelFormatter={(_label, payload) =>
                      (payload?.[0]?.payload as { fullName?: string } | undefined)?.fullName ??
                      _label
                    }
                  />
                  <Bar
                    dataKey="total"
                    radius={[10, 10, 4, 4]}
                    maxBarSize={44}
                    isAnimationActive={!reduced}
                    animationDuration={800}
                  >
                    {topItems.map((entry) => (
                      <Cell
                        key={entry.category}
                        fill={entry.color}
                        fillOpacity={0.15}
                        stroke={entry.color}
                        strokeWidth={1.75}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Compact logo/icon legend strip under bars */}
            <div className="flex flex-wrap gap-1.5">
              {topItems.map((item) => (
                <span
                  key={item.category}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px]"
                  style={{
                    borderColor: 'var(--border-soft)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <CategoryVisualMark category={item.category} size="xs" />
                  <span className="font-semibold">{item.category}</span>
                  <strong className="tabular-nums">{item.sharePct.toFixed(0)}%</strong>
                </span>
              ))}
            </div>
          </div>
        )}

        <div
          className="flex items-center justify-between border-t pt-2.5 font-mono text-[10px]"
          style={{ borderColor: 'var(--border-soft)', color: 'var(--ink-muted)' }}
        >
          <span>Inclui compras à vista, fixos e parcelas do mês</span>
          <button
            type="button"
            onClick={() => onNavigate('cards')}
            className="cursor-pointer font-bold hover:underline"
            style={{ color: 'var(--accent-primary)' }}
          >
            Ver Faturas →
          </button>
        </div>
      </div>
    </SpotlightCard>
  );
});
