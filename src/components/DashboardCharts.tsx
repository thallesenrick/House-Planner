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
import { ROOMS } from '../data/seed';
import { SpotlightCard } from './reactbits';
import { buildInstallmentForecast, formatBRL } from '../utils/format';

export interface DashboardChartCardProps {
  state: CasaState;
  accentColor: string;
  activeMonth: string;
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

interface ParsedCubicSegment {
  x0: number;
  y0: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  x1: number;
  y1: number;
}

interface CapturedSeriesPath {
  lineEl: SVGPathElement;
  areaEl: SVGPathElement | null;
  segments: ParsedCubicSegment[];
  tailSuffix: string;
  baseLineY: number;
  seriesIdx: number;
}

/**
 * Parses a Recharts monotone SVG path `d` ("M x,y C cx1,cy1,cx2,cy2,x1,y1 ...")
 * into exact fixed endpoints + original control handles.
 */
function parseCubicPath(d: string): {
  segments: ParsedCubicSegment[];
  tailSuffix: string;
  baseLineY: number;
} | null {
  const tokens = d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens || tokens.length < 3) return null;

  let i = 0;
  let curX = 0;
  let curY = 0;
  const segments: ParsedCubicSegment[] = [];
  let tailStartCmdIndex = -1;

  while (i < tokens.length) {
    const cmd = tokens[i];
    if (cmd === 'M') {
      curX = parseFloat(tokens[i + 1]);
      curY = parseFloat(tokens[i + 2]);
      i += 3;
    } else if (cmd === 'C') {
      i += 1;
      while (i + 5 < tokens.length && !/^[A-Za-z]$/.test(tokens[i])) {
        const cx1 = parseFloat(tokens[i]);
        const cy1 = parseFloat(tokens[i + 1]);
        const cx2 = parseFloat(tokens[i + 2]);
        const cy2 = parseFloat(tokens[i + 3]);
        const x1 = parseFloat(tokens[i + 4]);
        const y1 = parseFloat(tokens[i + 5]);
        segments.push({ x0: curX, y0: curY, cx1, cy1, cx2, cy2, x1, y1 });
        curX = x1;
        curY = y1;
        i += 6;
      }
    } else if (cmd === 'L') {
      tailStartCmdIndex = i;
      break;
    } else {
      i += 1;
    }
  }

  if (segments.length === 0) return null;

  let tailSuffix = '';
  let baseLineY = 200;
  if (tailStartCmdIndex !== -1) {
    // Capture closing "L xLast,baseY L xFirst,baseY Z" from area path
    const tailTokens = tokens.slice(tailStartCmdIndex);
    tailSuffix = ' ' + tailTokens.join(' ');
    const nums = tailTokens.filter((tk) => !/^[A-Za-z]$/.test(tk)).map(parseFloat);
    if (nums.length >= 2 && Number.isFinite(nums[1])) {
      baseLineY = nums[1];
    }
  } else {
    baseLineY = Math.max(...segments.map((s) => Math.max(s.y0, s.y1)));
  }

  return { segments, tailSuffix, baseLineY };
}

function buildWavedCubicD(
  segments: ParsedCubicSegment[],
  baseLineY: number,
  t: number,
  seriesIdx: number
): string {
  if (segments.length === 0) return '';
  let d = `M${segments[0].x0.toFixed(1)},${segments[0].y0.toFixed(1)}`;
  const clampY = (y: number) => Math.max(6, Math.min(baseLineY, y));

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const w1 =
      Math.sin(t + i * 1.15 + seriesIdx * 1.7) * 0.72 +
      Math.cos(t * 0.62 + i * 0.85) * 0.28;
    const w2 =
      Math.sin(t + i * 1.15 + 1.0 + seriesIdx * 1.7) * 0.72 +
      Math.cos(t * 0.62 + i * 1.2) * 0.28;

    const onFloor =
      Math.abs(seg.y0 - baseLineY) < 1.5 && Math.abs(seg.y1 - baseLineY) < 1.5;

    let cy1: number;
    let cy2: number;
    if (onFloor) {
      cy1 = clampY(baseLineY - Math.abs(w1) * 3.0);
      cy2 = clampY(baseLineY - Math.abs(w2) * 3.0);
    } else {
      const sway = 4.6;
      cy1 = clampY(seg.cy1 + w1 * sway);
      cy2 = clampY(seg.cy2 - w2 * sway);
    }

    // Endpoints (x1, y1) NEVER move — dots stay 100% locked in place!
    d += `C${seg.cx1.toFixed(1)},${cy1.toFixed(1)},${seg.cx2.toFixed(1)},${cy2.toFixed(1)},${seg.x1.toFixed(1)},${seg.y1.toFixed(1)}`;
  }

  return d;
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

  // Directly animate ONLY the cubic Bézier control handles of Recharts' real SVG paths
  // -> Native lines & 15% faded area ALWAYS render, dots NEVER move, 0 React re-renders!
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let captured: CapturedSeriesPath[] = [];
    let rafId = 0;
    let lastTick = 0;
    const start = performance.now();

    const capturePaths = () => {
      const lineEls = Array.from(
        wrapper.querySelectorAll<SVGPathElement>('path.recharts-area-curve')
      );
      const areaEls = Array.from(
        wrapper.querySelectorAll<SVGPathElement>('path.recharts-area-area')
      );

      captured = [];
      lineEls.forEach((lineEl, idx) => {
        const lineD = lineEl.getAttribute('d') || '';
        const areaEl = areaEls[idx] || null;
        const areaD = areaEl?.getAttribute('d') || '';

        const parsedArea = areaD ? parseCubicPath(areaD) : null;
        const parsedLine = parseCubicPath(lineD);
        if (!parsedLine) return;

        captured.push({
          lineEl,
          areaEl,
          segments: parsedLine.segments,
          tailSuffix: parsedArea?.tailSuffix || '',
          baseLineY: parsedArea?.baseLineY ?? parsedLine.baseLineY,
          seriesIdx: idx,
        });
      });
    };

    const initTimer = window.setTimeout(capturePaths, 120);
    const resizeObs = new ResizeObserver(() => {
      window.setTimeout(capturePaths, 120);
    });
    resizeObs.observe(wrapper);

    const step = (now: number) => {
      rafId = requestAnimationFrame(step);
      if (document.hidden) return;
      if (now - lastTick < 33) return;
      lastTick = now;

      if (captured.length === 0) {
        capturePaths();
        return;
      }

      const t = ((now - start) / 1000) * 1.85;
      captured.forEach((item) => {
        if (!item.lineEl.isConnected) return;
        const wavedLineD = buildWavedCubicD(
          item.segments,
          item.baseLineY,
          t,
          item.seriesIdx
        );
        if (!wavedLineD) return;
        item.lineEl.setAttribute('d', wavedLineD);
        if (item.areaEl && item.areaEl.isConnected && item.tailSuffix) {
          item.areaEl.setAttribute('d', `${wavedLineD}${item.tailSuffix}`);
        }
      });
    };

    rafId = requestAnimationFrame(step);

    return () => {
      window.clearTimeout(initTimer);
      resizeObs.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [data, series]);

  return (
    <div ref={wrapperRef} className="h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 14, left: 0, bottom: 2 }}>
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
                s.pulsingDot ? (
                  <PulsingDot stroke={s.color} />
                ) : (
                  { r: 4, fill: s.color, stroke: '#ffffff', strokeWidth: 1.5 }
                )
              }
              activeDot={{ r: 6.5, fill: s.color, stroke: '#ffffff', strokeWidth: 2 }}
              isAnimationActive={false}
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
      <SpotlightCard interactive={false} className="h-full p-5">
        <div className="flex h-full flex-col justify-between">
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
            <span
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-15)',
                color: 'var(--accent-primary)',
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full animate-ping"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              />
              AO VIVO
            </span>
          </div>

          <div className="grid flex-1 grid-cols-1 items-center gap-3 sm:grid-cols-12">
            <div className="relative h-48 w-full sm:col-span-5 sm:h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData.items}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth={1.5}
                    isAnimationActive
                    animationDuration={850}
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

            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 sm:col-span-7">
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

    const activeWishlist = useMemo(
      () => state.wishlist.filter((w) => w.status !== 'comprado'),
      [state.wishlist]
    );

    const roomLineData = useMemo(() => {
      const map: Record<string, { room: string; pix: number; total: number }> = {};
      ROOMS.forEach((r) => {
        map[r] = { room: r, pix: 0, total: 0 };
      });
      activeWishlist.forEach((w) => {
        const pix = w.targetPrice ?? w.estimatedPrice;
        map[w.room].pix += pix;
        map[w.room].total += w.estimatedPrice;
      });
      return ROOMS.map((r) => ({
        room: r,
        pix: Number(map[r].pix.toFixed(2)),
        total: Number(map[r].total.toFixed(2)),
      })).sort((a, b) => b.total - a.total);
    }, [activeWishlist]);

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
      <SpotlightCard interactive={false} className="h-full p-5">
        <div className="flex h-full flex-col justify-between">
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

          <div className="h-60 w-full">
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
      <SpotlightCard interactive={false} className="h-full p-5">
        <div className="flex h-full flex-col justify-between">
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

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeBarList} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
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
                  isAnimationActive
                  animationDuration={850}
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
