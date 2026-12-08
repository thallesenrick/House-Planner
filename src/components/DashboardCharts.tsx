import { useReducedMotion } from 'framer-motion';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, BarChart3, PieChart as PieChartIcon } from 'lucide-react';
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
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CasaState } from '../types';
import { SpotlightCard } from './reactbits';
import { buildInstallmentForecast, formatBRL } from '../utils/format';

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
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold: 0.15 });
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
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold: 0.15 });
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={wrapperRef} className="h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart key={visible ? "revealed" : "waiting"} data={data} margin={{ top: 12, right: 14, left: 0, bottom: 2 }}>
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
            tickFormatter={(v) => `R$${v}`}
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
 * ROW 3 RIGHT: Gastos / Wishlist por Categoria (Donut + Clean Aligned Legend)
 */
export const CategoryDonutCard: React.FC<DashboardChartCardProps> = React.memo(
  ({ state, accentColor, activeMonth }) => {
    const [hoveredSlice, setHoveredSlice] = useState<number | null>(null);
    const [autoSlice, setAutoSlice] = useState<number>(0);

    const reducedMotion = useReducedMotion();
    const reveal = useChartReveal();
    const activeWishlist = useMemo(
      () => state.wishlist.filter((w) => w.status !== 'comprado'),
      [state.wishlist]
    );
    const monthExpenses = useMemo(
      () =>
        state.transactions.filter(
          (t) => t.type === 'expense' && t.date.startsWith(activeMonth)
        ),
      [state.transactions, activeMonth]
    );
    const activePlans = useMemo(
      () => state.installments.filter((p) => p.paidInstallments < p.totalInstallments),
      [state.installments]
    );
    const hasRealSpending = monthExpenses.length > 0 || activePlans.length > 0;

    const pieData = useMemo(() => {
      const map: Record<string, number> = {};
      if (hasRealSpending) {
        monthExpenses.forEach((t) => {
          map[t.category] = (map[t.category] || 0) + t.amount;
        });
        activePlans.forEach((p) => {
          map[p.category] = (map[p.category] || 0) + p.totalAmount / p.totalInstallments;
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
          color: idx === 0 ? accentColor : VIVID_PALETTE[(idx - 1) % VIVID_PALETTE.length],
        }));
      const total = items.reduce((acc, i) => acc + i.value, 0);
      return { items, total };
    }, [hasRealSpending, monthExpenses, activePlans, activeWishlist, accentColor]);

    useEffect(() => {
      if (pieData.items.length <= 1 || hoveredSlice !== null) return;
      const id = window.setInterval(() => {
        setAutoSlice((prev) => (prev + 1) % pieData.items.length);
      }, 3000);
      return () => window.clearInterval(id);
    }, [pieData.items.length, hoveredSlice]);

    const highlightedIdx = hoveredSlice !== null ? hoveredSlice : autoSlice;
    const activeSlice = pieData.items[highlightedIdx] || null;

    return (
      <SpotlightCard interactive={false} className="dashboard-chart h-full p-4">
        <div ref={reveal.ref} className="flex h-full flex-col justify-between">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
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
              <h3 className="font-display text-base font-bold leading-tight">
                {hasRealSpending ? 'Gastos por Categoria' : 'Gastos por Categoria'}
              </h3>
            </div>
          </div>

          <div className="grid flex-1 grid-cols-1 items-center gap-3 sm:grid-cols-12">
            <div className="relative h-40 w-full sm:col-span-5 sm:h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart key={reveal.visible ? "visible" : "waiting"}>
                  <Pie
                    data={pieData.items}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={67}
                    paddingAngle={3}
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth={1.5}
                    isAnimationActive={!reducedMotion && reveal.visible}
                    animationDuration={1100}
                    animationEasing="ease-out"
                    onMouseEnter={(_, idx) => setHoveredSlice(idx)}
                    onMouseLeave={() => setHoveredSlice(null)}
                  >
                    {pieData.items.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        fillOpacity={highlightedIdx === idx ? 1 : 0.48}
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
                  className="max-w-[88px] truncate font-mono text-[9px] font-bold uppercase"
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

            <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1 sm:col-span-7">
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
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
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
 * ROW 4 LEFT: Linhas: PIX vs. Valor Total (Fixed Dots + Organic Breathing Line + Area Fade)
 */
export const OrganicLineCard: React.FC<DashboardChartCardProps> = React.memo(
  ({ state, accentColor }) => {
    const [lineMode, setLineMode] = useState<'pix_vs_total' | 'forecast'>('pix_vs_total');

    const reducedMotion = useReducedMotion();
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
        map[w.room].pix += pix;
        map[w.room].total += w.estimatedPrice;
      });
      return state.rooms.map((r) => ({
        room: r,
        pix: Number(map[r].pix.toFixed(2)),
        total: Number(map[r].total.toFixed(2)),
      })).sort((a, b) => b.total - a.total);
    }, [activeWishlist, state.rooms]);

    const forecastData = useMemo(
      () => buildInstallmentForecast(state.installments, 6),
      [state.installments]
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
          label: 'Parcelas',
          color: accentColor,
          gradId: 'homeForecastFill',
          pulsingDot: true,
          fillTopOpacity: 0.16,
        },
      ],
      [accentColor]
    );

    return (
      <SpotlightCard interactive={false} className="dashboard-chart h-full p-4">
        <div ref={reveal.ref} className="flex h-full flex-col justify-between">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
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
                  {lineMode === 'pix_vs_total'
                    ? 'Linhas: PIX vs. Valor Total'
                    : 'Linha de Projeção (6 Meses)'}
                </h3>
                <p className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {lineMode === 'pix_vs_total'
                    ? 'Todos os cômodos comparando valor total e desconto no PIX.'
                    : 'Curva futura de parcelas ativas nos próximos meses.'}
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
                6 Meses
              </button>
            </div>
          </div>

          <div className="h-44 w-full sm:h-48">
            {lineMode === 'pix_vs_total' ? (
              <OrganicAreaChart
                data={roomLineData}
                xKey="room"
                showLegend
                series={pixVsTotalSeries}
              />
            ) : (
              <OrganicAreaChart
                data={forecastData}
                xKey="month"
                series={forecastSeries}
              />
            )}
          </div>
        </div>
      </SpotlightCard>
    );
  }
);

/**
 * ROW 4 RIGHT: Barras: Total por Loja / Por Prioridade (Clean Vibrant Single-Column Bars)
 */
export const StoreBarCard: React.FC<DashboardChartCardProps> = React.memo(
  ({ state, accentColor }) => {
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
    }, [activeWishlist, state.rooms]);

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
    }, [activeWishlist, state.rooms]);

    const activeBarList = barMode === 'store' ? storeBarData : priorityBarData;

    useEffect(() => {
      if (activeBarList.length <= 1) return;
      const id = window.setInterval(() => {
        setBarPulseIndex((prev) => (prev + 1) % activeBarList.length);
      }, 2200);
      return () => window.clearInterval(id);
    }, [activeBarList.length]);

    return (
      <SpotlightCard interactive={false} className="dashboard-chart h-full p-4">
        <div ref={reveal.ref} className="flex h-full flex-col justify-between">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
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
                  {barMode === 'store' ? 'Barras: Total por Loja' : 'Barras: Por Prioridade'}
                </h3>
                <p className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {barMode === 'store'
                    ? 'Onde está concentrado o orçamento das suas compras.'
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

          <div className="h-44 w-full sm:h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart key={reveal.visible ? "visible" : "waiting"} data={activeBarList} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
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
                  tickFormatter={(v) => `R$${v}`}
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
        </div>
      </SpotlightCard>
    );
  }
);
