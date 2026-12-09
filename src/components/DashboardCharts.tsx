import { useReducedMotion } from 'framer-motion';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, BarChart3, PieChart as PieChartIcon, ShieldCheck, Sparkles } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CasaState, Category } from '../types';
import { CategoryVisualMark } from './BrandMark';
import { StoreLogoIcon } from './StoreBadge';
import { SpotlightCard } from './reactbits';
import { CATEGORY_COLORS } from '../utils/format';
import { usePrivacy } from '../contexts/PrivacyContext';
import {
  computeEnhancedForecast,
  computeMonthSummary,
  formatMonthLabel,
  installmentChargeForMonth,
} from '../utils/dashboardMetrics';

export interface DashboardChartCardProps {
  state: CasaState;
  accentColor: string;
  activeMonth: string;
}

function useChartReveal() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, visible };
}

const RETRO_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--bg-surface-solid)',
  border: '1px solid var(--border-strong)',
  borderRadius: '14px',
  boxShadow: '0 14px 34px -10px rgba(15, 23, 42, 0.22)',
  fontFamily: 'JetBrains Mono, monospace',
  fontSize: '11px',
  color: 'var(--ink-primary)',
};

const VIVID_PALETTE = [
  '#2563EB',
  '#F97316',
  '#06B6D4',
  '#16A34A',
  '#EAB308',
  '#8B5CF6',
  '#EF4444',
];

const PulsingDot = (props: { cx?: number; cy?: number; stroke?: string; index?: number }) => {
  const { cx, cy, stroke = '#16A34A', index = 0 } = props;
  if (cx === undefined || cy === undefined) return null;
  return (
    <g>
      <circle cx={cx} cy={cy} r={7.5} fill={stroke} opacity={0.18}>
        <animate
          attributeName="r"
          values="4.5;9;4.5"
          dur={`${2.3 + (index % 3) * 0.4}s`}
          repeatCount="indefinite"
        />
        <animate
          attributeName="opacity"
          values="0.3;0.04;0.3"
          dur={`${2.3 + (index % 3) * 0.4}s`}
          repeatCount="indefinite"
        />
      </circle>
      <circle cx={cx} cy={cy} r={4.2} fill={stroke} stroke="#ffffff" strokeWidth={1.7} />
    </g>
  );
};

interface OrganicWaveSeries {
  key: string;
  label: string;
  color: string;
  gradId: string;
  dashed?: boolean;
  pulsingDot?: boolean;
  fillTopOpacity?: number;
}

const OrganicAreaChart: React.FC<{
  data: Record<string, string | number>[];
  xKey: string;
  series: OrganicWaveSeries[];
  showLegend?: boolean;
}> = React.memo(({ data, xKey, series, showLegend = false }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { fmt: formatBRL, fmtAxis } = usePrivacy();

  const labelByKey = useMemo(() => {
    const map: Record<string, string> = {};
    series.forEach((s) => {
      map[s.key] = s.label;
    });
    return map;
  }, [series]);

  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={wrapperRef} className="h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          key={visible ? 'revealed' : 'waiting'}
          data={data}
          margin={{ top: 12, right: 14, left: 0, bottom: 2 }}
        >
          <defs>
            {series.map((s) => (
              <linearGradient key={s.gradId} id={s.gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={s.color} stopOpacity={s.fillTopOpacity ?? 0.16} />
                <stop offset="95%" stopColor={s.color} stopOpacity={0.01} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" />
          <XAxis
            dataKey={xKey}
            tick={{ fill: 'var(--ink-secondary)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
            axisLine={{ stroke: 'var(--border-strong)' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => fmtAxis(Number(v))}
            tick={{ fill: 'var(--ink-secondary)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
            width={62}
          />
          <Tooltip
            formatter={(value: number, name: string) => [
              formatBRL(value),
              labelByKey[name] || name,
            ]}
            contentStyle={RETRO_TOOLTIP_STYLE}
          />
          {showLegend && (
            <Legend
              formatter={(v) => labelByKey[v] || v}
              wrapperStyle={{ fontFamily: 'JetBrains Mono', fontSize: '11px' }}
            />
          )}

          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stroke={s.color}
              strokeWidth={s.dashed ? 2.4 : 2.8}
              strokeDasharray={s.dashed ? '6 5' : undefined}
              className={s.dashed ? 'chart-dash-flow' : undefined}
              fill={`url(#${s.gradId})`}
              fillOpacity={1}
              dot={
                s.pulsingDot && !reducedMotion ? (
                  <PulsingDot stroke={s.color} />
                ) : (
                  { r: 4, fill: s.color, stroke: '#ffffff', strokeWidth: 1.5 }
                )
              }
              activeDot={{ r: 6.5, fill: s.color, stroke: '#ffffff', strokeWidth: 2 }}
              isAnimationActive={visible && !reducedMotion}
              animationDuration={1100}
              animationEasing="ease-out"
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
});

/**
 * Gastos por Categoria (Donut + Clean Aligned Legend + Raio-X Fixo/Variável/Parcelado)
 */
export const CategoryDonutCard: React.FC<DashboardChartCardProps> = React.memo(
  ({ state, accentColor, activeMonth }) => {
    const { fmt: formatBRL } = usePrivacy();
    const [hoveredSlice, setHoveredSlice] = useState<number | null>(null);
    const [autoSlice, setAutoSlice] = useState<number>(0);

    const reducedMotion = useReducedMotion();
    const reveal = useChartReveal();
    const summary = useMemo(
      () => computeMonthSummary(state, activeMonth),
      [state, activeMonth]
    );
    const activeWishlist = useMemo(
      () => state.wishlist.filter((w) => w.status !== 'comprado'),
      [state.wishlist]
    );
    const monthExpenses = useMemo(
      () =>
        state.transactions.filter(
          (t) =>
            t.type === 'expense' &&
            !t.installmentRef &&
            (t.invoiceMonth ?? t.date.slice(0, 7)) === activeMonth
        ),
      [state.transactions, activeMonth]
    );
    const activeCharges = useMemo(
      () =>
        state.installments
          .map((p) => ({ plan: p, charge: installmentChargeForMonth(p, activeMonth) }))
          .filter((item): item is { plan: typeof item.plan; charge: NonNullable<typeof item.charge> } =>
            Boolean(item.charge && item.charge.amount > 0)
          ),
      [state.installments, activeMonth]
    );
    const hasRealSpending = monthExpenses.length > 0 || activeCharges.length > 0;

    const pieData = useMemo(() => {
      const map: Record<string, number> = {};
      if (hasRealSpending) {
        monthExpenses.forEach((t) => {
          map[t.category] = (map[t.category] || 0) + t.amount;
        });
        activeCharges.forEach(({ plan, charge }) => {
          map[plan.category] = (map[plan.category] || 0) + charge.amount;
        });
      } else {
        activeWishlist.forEach((w) => {
          map[w.category] = (map[w.category] || 0) + w.estimatedPrice;
        });
      }
      const items = Object.entries(map)
        .sort((a, b) => b[1] - a[1])
        .map(([name, value], idx) => ({
          name,
          value: Number(value.toFixed(2)),
          color:
            CATEGORY_COLORS[name as Category] ??
            (idx === 0 ? accentColor : VIVID_PALETTE[(idx - 1) % VIVID_PALETTE.length]),
        }));
      const total = items.reduce((acc, i) => acc + i.value, 0);
      return { items, total };
    }, [hasRealSpending, monthExpenses, activeCharges, activeWishlist, accentColor]);

    useEffect(() => {
      setAutoSlice(0);
    }, [activeMonth, pieData.items.length]);

    useEffect(() => {
      if (pieData.items.length <= 1 || hoveredSlice !== null) return;
      const id = window.setInterval(() => {
        setAutoSlice((prev) => (prev + 1) % pieData.items.length);
      }, 3000);
      return () => window.clearInterval(id);
    }, [pieData.items.length, hoveredSlice]);

    const highlightedIdx =
      hoveredSlice !== null
        ? hoveredSlice
        : pieData.items.length > 0
        ? autoSlice % pieData.items.length
        : 0;
    const activeSlice = pieData.items[highlightedIdx] || null;

    const splitTotal = summary.totalCommitted || 1;
    const splitSegments = [
      { label: 'Fixos', value: summary.fixedTotal, color: '#2563EB' },
      { label: 'Parcelas', value: summary.installmentsTotal, color: '#F97316' },
      { label: 'Variáveis', value: summary.variableTotal, color: accentColor },
    ];

    return (
      <SpotlightCard interactive={false} className="dashboard-chart h-full p-5">
        <div ref={reveal.ref} className="flex h-full flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px]"
                style={{
                  borderColor: 'var(--accent-border-30)',
                  backgroundColor: 'var(--accent-tint-15)',
                  color: 'var(--accent-primary)',
                }}
              >
                <PieChartIcon className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold leading-tight">
                  {hasRealSpending ? 'Gastos por Categoria' : 'Wishlist por Categoria'}
                </h3>
                <p className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {hasRealSpending
                    ? `${formatMonthLabel(activeMonth, 'short')} · ${pieData.items.length} categorias ativas`
                    : 'Distribuição estimada dos desejos ativos.'}
                </p>
              </div>
            </div>
          </div>

          {/* Raio-X Fixo vs Parcelas vs Variáveis */}
          {hasRealSpending && summary.totalCommitted > 0 && (
            <div
              className="rounded-xl border p-2.5"
              style={{
                borderColor: 'var(--border-soft)',
                backgroundColor: 'var(--bg-surface-alt)',
              }}
            >
              <div className="mb-1.5 flex h-2 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                {splitSegments.map((seg) => {
                  const pct = (seg.value / splitTotal) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={seg.label}
                      title={`${seg.label}: ${formatBRL(seg.value)} (${pct.toFixed(0)}%)`}
                      style={{ width: `${pct}%`, backgroundColor: seg.color }}
                      className="h-full transition-all duration-700"
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                {splitSegments.map((seg) => (
                  <span key={seg.label} className="inline-flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span style={{ color: 'var(--ink-secondary)' }}>{seg.label}:</span>
                    <strong className="tabular-nums">{formatBRL(seg.value)}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid flex-1 grid-cols-1 items-center gap-3 sm:grid-cols-12">
            <div className="relative h-44 w-full sm:col-span-5 sm:h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart key={reveal.visible ? 'visible' : 'waiting'}>
                  <Pie
                    data={pieData.items}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={47}
                    outerRadius={70}
                    paddingAngle={3}
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth={1.5}
                    isAnimationActive={!reducedMotion && reveal.visible}
                    animationDuration={1000}
                    animationEasing="ease-out"
                    onMouseEnter={(_, idx) => setHoveredSlice(idx)}
                    onMouseLeave={() => setHoveredSlice(null)}
                  >
                    {pieData.items.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        fillOpacity={highlightedIdx === idx ? 1 : 0.45}
                        style={{ cursor: 'pointer', transition: 'fill-opacity 0.3s ease' }}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [formatBRL(value), 'Valor']}
                    contentStyle={RETRO_TOOLTIP_STYLE}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                <span
                  className="max-w-[90px] truncate font-mono text-[9px] font-bold uppercase"
                  style={{ color: activeSlice?.color || 'var(--ink-muted)' }}
                >
                  {activeSlice ? activeSlice.name : 'TOTAL'}
                </span>
                <span className="font-mono text-xs font-bold tabular-nums">
                  {formatBRL(activeSlice ? activeSlice.value : pieData.total)}
                </span>
                {activeSlice && pieData.total > 0 && (
                  <span
                    className="mt-0.5 font-mono text-[10px] font-bold"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {((activeSlice.value / pieData.total) * 100).toFixed(1)}%
                  </span>
                )}
              </div>
            </div>

            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1 sm:col-span-7">
              {pieData.items.map((item, idx) => {
                const pct = pieData.total > 0 ? (item.value / pieData.total) * 100 : 0;
                const isHot = highlightedIdx === idx;
                return (
                  <div
                    key={item.name}
                    onMouseEnter={() => setHoveredSlice(idx)}
                    onMouseLeave={() => setHoveredSlice(null)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-all"
                    style={{
                      borderColor: isHot ? item.color : 'var(--border-soft)',
                      backgroundColor: isHot ? 'var(--accent-tint-10)' : 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <CategoryVisualMark category={item.name} size="xs" />
                      <span className="truncate font-semibold">{item.name}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                      <span className="font-bold tabular-nums">{formatBRL(item.value)}</span>
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[9px] font-bold tabular-nums"
                        style={{
                          backgroundColor: isHot
                            ? 'var(--accent-tint-15)'
                            : 'var(--bg-surface-alt)',
                          color: isHot ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                        }}
                      >
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </SpotlightCard>
    );
  }
);

/**
 * Projeção de Parcelas + Fixos (8 Meses) & PIX vs. Valor Total
 */
export const OrganicLineCard: React.FC<DashboardChartCardProps> = React.memo(
  ({ state, accentColor, activeMonth }) => {
    const { fmt: formatBRL } = usePrivacy();
    const hasPlans = state.installments.length > 0;
    const [lineMode, setLineMode] = useState<'forecast' | 'pix_vs_total'>(
      hasPlans ? 'forecast' : 'pix_vs_total'
    );

    const reveal = useChartReveal();
    const activeWishlist = useMemo(
      () => state.wishlist.filter((w) => w.status !== 'comprado'),
      [state.wishlist]
    );

    const roomLineData = useMemo(() => {
      const map: Record<string, { room: string; pix: number; total: number }> = {};
      state.rooms.forEach((r) => {
        map[r] = { room: r, pix: 0, total: 0 };
      });
      activeWishlist.forEach((w) => {
        const pix = w.targetPrice ?? w.estimatedPrice;
        if (!map[w.room]) map[w.room] = { room: w.room, pix: 0, total: 0 };
        map[w.room].pix += pix;
        map[w.room].total += w.estimatedPrice;
      });
      return Object.values(map)
        .map((entry) => ({
          room: entry.room,
          pix: Number(entry.pix.toFixed(2)),
          total: Number(entry.total.toFixed(2)),
        }))
        .sort((a, b) => b.total - a.total);
    }, [activeWishlist, state.rooms]);

    const forecast = useMemo(
      () => computeEnhancedForecast(state, activeMonth, 8),
      [state, activeMonth]
    );

    const pixVsTotalSeries = useMemo<OrganicWaveSeries[]>(
      () => [
        {
          key: 'total',
          label: 'Valor Total (Prazo)',
          color: accentColor,
          gradId: 'homeLineAccentFill',
          pulsingDot: true,
          fillTopOpacity: 0.16,
        },
        {
          key: 'pix',
          label: 'Valor no PIX',
          color: '#06B6D4',
          gradId: 'homeLineCyanFill',
          dashed: true,
          fillTopOpacity: 0.14,
        },
      ],
      [accentColor]
    );

    const forecastSeries = useMemo<OrganicWaveSeries[]>(
      () => [
        {
          key: 'total',
          label: 'Parcelas + Fixos',
          color: '#2563EB',
          gradId: 'homeForecastTotalFill',
          dashed: true,
          fillTopOpacity: 0.1,
        },
        {
          key: 'installments',
          label: 'Parcelas Ativas',
          color: accentColor,
          gradId: 'homeForecastFill',
          pulsingDot: true,
          fillTopOpacity: 0.18,
        },
      ],
      [accentColor]
    );

    return (
      <SpotlightCard interactive={false} className="dashboard-chart h-full p-5">
        <div ref={reveal.ref} className="flex h-full flex-col justify-between gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px]"
                style={{
                  borderColor: 'var(--accent-border-30)',
                  backgroundColor: 'var(--accent-tint-15)',
                  color: 'var(--accent-primary)',
                }}
              >
                <Activity className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold leading-tight">
                  {lineMode === 'forecast'
                    ? 'Projeção Futura (8 Meses)'
                    : 'Wishlist: PIX vs. Prazo'}
                </h3>
                <p className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {lineMode === 'forecast'
                    ? forecast.reliefMonthLabel && forecast.reliefDropAmount > 0
                      ? `Alívio previsto em ${forecast.reliefMonthLabel}: -${formatBRL(forecast.reliefDropAmount)}/mês em parcelas.`
                      : 'Curva futura de parcelas ativas somada às contas recorrentes.'
                    : 'Todos os cômodos comparando valor total e desconto no PIX.'}
                </p>
              </div>
            </div>

            <div
              className="inline-flex rounded-full border p-0.5 font-mono text-[10px] font-bold"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface-alt)',
              }}
            >
              <button
                type="button"
                onClick={() => setLineMode('forecast')}
                className="cursor-pointer rounded-full px-2.5 py-0.5 transition-colors"
                style={{
                  backgroundColor:
                    lineMode === 'forecast' ? 'var(--accent-primary)' : 'transparent',
                  color: lineMode === 'forecast' ? '#fff' : 'var(--ink-secondary)',
                }}
              >
                8 Meses
              </button>
              <button
                type="button"
                onClick={() => setLineMode('pix_vs_total')}
                className="cursor-pointer rounded-full px-2.5 py-0.5 transition-colors"
                style={{
                  backgroundColor:
                    lineMode === 'pix_vs_total' ? 'var(--accent-primary)' : 'transparent',
                  color: lineMode === 'pix_vs_total' ? '#fff' : 'var(--ink-secondary)',
                }}
              >
                PIX × Prazo
              </button>
            </div>
          </div>

          <div className="h-48 w-full sm:h-52">
            {lineMode === 'pix_vs_total' ? (
              <OrganicAreaChart
                data={roomLineData}
                xKey="room"
                showLegend
                series={pixVsTotalSeries}
              />
            ) : (
              <OrganicAreaChart
                data={forecast.points.map((p) => ({
                  month: p.month,
                  installments: p.installments,
                  total: p.total,
                }))}
                xKey="month"
                showLegend
                series={forecastSeries}
              />
            )}
          </div>

          {lineMode === 'forecast' && forecast.endingThisMonth.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1.5 border-t pt-2.5 font-mono text-[10px]"
              style={{ borderColor: 'var(--border-soft)' }}
            >
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold"
                style={{
                  backgroundColor: 'rgba(22, 163, 74, 0.12)',
                  color: 'var(--accent-green)',
                }}
              >
                <Sparkles className="h-3 w-3" />
                Última parcela neste mês ({formatBRL(forecast.endingThisMonthTotal)}):
              </span>
              {forecast.endingThisMonth.slice(0, 3).map((p) => (
                <span
                  key={p.id}
                  className="rounded-full border px-2 py-0.5"
                  style={{
                    borderColor: 'var(--border-soft)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {p.title}
                </span>
              ))}
              {forecast.endingThisMonth.length > 3 && (
                <span style={{ color: 'var(--ink-muted)' }}>
                  +{forecast.endingThisMonth.length - 3}
                </span>
              )}
            </div>
          )}
        </div>
      </SpotlightCard>
    );
  }
);

/**
 * Barras: Total por Loja / Por Prioridade
 */
export const StoreBarCard: React.FC<DashboardChartCardProps> = React.memo(
  ({ state, accentColor }) => {
    const { fmt: formatBRL, fmtAxis } = usePrivacy();
    const [barMode, setBarMode] = useState<'store' | 'priority'>('store');
    const [barPulseIndex, setBarPulseIndex] = useState<number>(0);

    const reducedMotion = useReducedMotion();
    const reveal = useChartReveal();
    const activeWishlist = useMemo(
      () => state.wishlist.filter((w) => w.status !== 'comprado'),
      [state.wishlist]
    );

    const storeBarData = useMemo(() => {
      const map: Record<string, { label: string; pix: number; total: number; count: number }> = {};
      activeWishlist.forEach((w) => {
        const key = w.store || 'Outras';
        if (!map[key]) map[key] = { label: key, pix: 0, total: 0, count: 0 };
        map[key].pix += w.targetPrice ?? w.estimatedPrice;
        map[key].total += w.estimatedPrice;
        map[key].count += 1;
      });
      return Object.values(map)
        .map((s) => ({
          ...s,
          pix: Number(s.pix.toFixed(2)),
          total: Number(s.total.toFixed(2)),
        }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 7);
    }, [activeWishlist]);

    const priorityBarData = useMemo(() => {
      const defs = [
        { key: 'alta', label: 'Alta', color: '#EF4444' },
        { key: 'media', label: 'Média', color: '#EAB308' },
        { key: 'baixa', label: 'Baixa', color: '#2563EB' },
      ] as const;
      return defs.map((d) => {
        const subset = activeWishlist.filter((w) => w.priority === d.key);
        const pix = subset.reduce((acc, w) => acc + (w.targetPrice ?? w.estimatedPrice), 0);
        const total = subset.reduce((acc, w) => acc + w.estimatedPrice, 0);
        return {
          label: d.label,
          pix: Number(pix.toFixed(2)),
          total: Number(total.toFixed(2)),
          count: subset.length,
          color: d.color,
        };
      });
    }, [activeWishlist]);

    const activeBarList = barMode === 'store' ? storeBarData : priorityBarData;

    useEffect(() => {
      if (activeBarList.length <= 1) return;
      const id = window.setInterval(() => {
        setBarPulseIndex((prev) => (prev + 1) % activeBarList.length);
      }, 2200);
      return () => window.clearInterval(id);
    }, [activeBarList.length]);

    return (
      <SpotlightCard interactive={false} className="dashboard-chart h-full p-5">
        <div ref={reveal.ref} className="flex h-full flex-col justify-between gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px]"
                style={{
                  borderColor: 'var(--accent-border-30)',
                  backgroundColor: 'var(--accent-tint-15)',
                  color: 'var(--accent-primary)',
                }}
              >
                <BarChart3 className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold leading-tight">
                  {barMode === 'store' ? 'Wishlist por Loja' : 'Wishlist por Prioridade'}
                </h3>
                <p className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {barMode === 'store'
                    ? 'Onde está concentrado o orçamento das suas compras planejadas.'
                    : 'Distribuição financeira entre prioridade alta, média e baixa.'}
                </p>
              </div>
            </div>

            <div
              className="inline-flex rounded-full border p-0.5 font-mono text-[10px] font-bold"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface-alt)',
              }}
            >
              <button
                type="button"
                onClick={() => setBarMode('store')}
                className="cursor-pointer rounded-full px-2.5 py-0.5 transition-colors"
                style={{
                  backgroundColor: barMode === 'store' ? 'var(--accent-primary)' : 'transparent',
                  color: barMode === 'store' ? '#fff' : 'var(--ink-secondary)',
                }}
              >
                Lojas
              </button>
              <button
                type="button"
                onClick={() => setBarMode('priority')}
                className="cursor-pointer rounded-full px-2.5 py-0.5 transition-colors"
                style={{
                  backgroundColor: barMode === 'priority' ? 'var(--accent-primary)' : 'transparent',
                  color: barMode === 'priority' ? '#fff' : 'var(--ink-secondary)',
                }}
              >
                Prioridade
              </button>
            </div>
          </div>

          <div className="h-48 w-full sm:h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                key={reveal.visible ? 'visible' : 'waiting'}
                data={activeBarList}
                margin={{ top: 10, right: 12, left: 0, bottom: 2 }}
              >
                <defs>
                  <linearGradient id="storeBarAccent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={accentColor} stopOpacity={1} />
                    <stop offset="100%" stopColor={accentColor} stopOpacity={0.65} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--ink-secondary)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: 'var(--border-strong)' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => fmtAxis(Number(v))}
                  tick={{ fill: 'var(--ink-secondary)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                />
                <Tooltip
                  formatter={(
                    value: number,
                    _name: string,
                    item: { payload?: { pix?: number; count?: number } }
                  ) => {
                    const pix = item?.payload?.pix;
                    const count = item?.payload?.count;
                    return [
                      `${formatBRL(value)}${pix !== undefined ? ` (PIX: ${formatBRL(pix)})` : ''}`,
                      count ? `Total (${count} itens)` : 'Total',
                    ];
                  }}
                  contentStyle={RETRO_TOOLTIP_STYLE}
                />
                <Bar
                  dataKey="total"
                  radius={[10, 10, 4, 4]}
                  maxBarSize={44}
                  stroke="rgba(255,255,255,0.35)"
                  strokeWidth={1}
                  isAnimationActive={!reducedMotion && reveal.visible}
                  animationDuration={1100}
                  animationEasing="ease-out"
                >
                  {activeBarList.map((entry, idx) => (
                    <Cell
                      key={entry.label}
                      fill={
                        barMode === 'priority' && 'color' in entry && typeof entry.color === 'string'
                          ? entry.color
                          : idx === 0
                          ? 'url(#storeBarAccent)'
                          : VIVID_PALETTE[(idx - 1) % VIVID_PALETTE.length]
                      }
                      fillOpacity={barPulseIndex === idx ? 1 : 0.82}
                      style={{ transition: 'fill-opacity 0.4s ease' }}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {barMode === 'store' && storeBarData.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t pt-2.5" style={{ borderColor: 'var(--border-soft)' }}>
              {storeBarData.map((s) => (
                <span
                  key={s.label}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px]"
                  style={{
                    borderColor: 'var(--border-soft)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <StoreLogoIcon store={s.label} size="xs" />
                  <span className="font-semibold">{s.label}</span>
                  <strong className="tabular-nums">{formatBRL(s.total)}</strong>
                </span>
              ))}
            </div>
          )}
        </div>
      </SpotlightCard>
    );
  }
);

/**
 * Reserva do lar por mês (com linha de meta + progresso)
 */
export const ReserveChartCard: React.FC<DashboardChartCardProps> = React.memo(
  ({ state, accentColor }) => {
    const reduced = useReducedMotion();
    const { fmt: formatBRL, fmtAxis } = usePrivacy();
    const history = state.settings.reserveHistory ?? {};
    const current = new Date().toLocaleDateString('sv-SE').slice(0, 7);
    const goal = state.settings.reserveGoal ?? 0;
    const reserve = state.settings.emergencyReserve;
    const pctGoal = goal > 0 ? Math.min(100, (reserve / goal) * 100) : 0;

    const data = Object.entries({ ...history, [current]: reserve })
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([month, value]) => ({
        month: new Date(month + '-02T12:00:00')
          .toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
          .replace('.', ''),
        value,
      }));

    return (
      <SpotlightCard interactive={false} className="dashboard-chart h-full p-5">
        <div className="flex h-full flex-col justify-between gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px]"
                style={{
                  borderColor: 'var(--accent-border-30)',
                  backgroundColor: 'var(--accent-tint-15)',
                  color: 'var(--accent-primary)',
                }}
              >
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold leading-tight">
                  Reserva do Lar por Mês
                </h3>
                <p className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {goal > 0
                    ? `Atual: ${formatBRL(reserve)} · Meta: ${formatBRL(goal)}`
                    : 'Saldo guardado em cada mês; clique no card da reserva para atualizar.'}
                </p>
              </div>
            </div>
            {goal > 0 && (
              <span
                className="rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tabular-nums"
                style={{
                  borderColor: 'var(--accent-border-30)',
                  backgroundColor: 'var(--accent-tint-10)',
                  color: 'var(--accent-primary)',
                }}
              >
                {pctGoal.toFixed(1)}% da meta
              </span>
            )}
          </div>

          <div className="h-52 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 14, right: 12, left: 0, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: 'var(--ink-secondary)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: 'var(--border-strong)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--ink-secondary)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(v) => fmtAxis(Number(v))}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  domain={goal > 0 ? [0, Math.max(goal * 1.08, reserve * 1.1)] : ['auto', 'auto']}
                />
                <Tooltip
                  contentStyle={RETRO_TOOLTIP_STYLE}
                  formatter={(value: number) => [formatBRL(value), 'Guardado']}
                />
                {goal > 0 && (
                  <ReferenceLine
                    y={goal}
                    stroke="#16A34A"
                    strokeDasharray="5 4"
                    strokeWidth={1.6}
                    label={{
                      value: `Meta ${formatBRL(goal)}`,
                      position: 'insideTopRight',
                      fill: '#16A34A',
                      fontSize: 10,
                      fontFamily: 'JetBrains Mono',
                    }}
                  />
                )}
                <Bar
                  dataKey="value"
                  fill={accentColor}
                  radius={[8, 8, 2, 2]}
                  maxBarSize={54}
                  isAnimationActive={!reduced}
                  animationDuration={650}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <p className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
            {goal > 0 && reserve < goal
              ? `Faltam ${formatBRL(goal - reserve)} para alcançar a meta da reserva.`
              : 'O histórico guarda a última atualização de cada mês.'}
          </p>
        </div>
      </SpotlightCard>
    );
  }
);
