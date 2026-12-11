import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  MoreVertical,
  PlusCircle,
  Trash2,
  Wifi,
} from 'lucide-react';
import { CardIssuer, CreditCard } from '../types';
import { HealthCardVisual } from './HealthCardVisual';
import { MeiCardVisual } from './MeiCardVisual';
import { BankLogo, getIssuerMeta } from './BankLogo';
import { formatBRL } from '../utils/format';

export interface CreditCardSummary extends CreditCard {
  id: string;
  name: string;
  label: string;
  issuer: CardIssuer;
  last4: string;
  dueDay: number;
  closingDay: number;
  limit: number;
  color: string;
  paidThisMonth: boolean;
  totalInvoice: number;
  installmentPortion: number;
  directPortion: number;
  utilization: number;
}

interface CreditCardVisualProps {
  card: CreditCardSummary;
  previewOnly?: boolean;
  onAddPurchase?: (card: CreditCardSummary) => void;
  onEdit?: (card: CreditCardSummary) => void;
  onDelete?: (card: CreditCardSummary) => void;
  onTogglePaid?: (cardId: string) => void;
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return false;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 180;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return hex;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((num >> 16) & 255) * factor);
  const g = clamp(((num >> 8) & 255) * factor);
  const b = clamp((num & 255) * factor);
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

export const CreditCardVisual: React.FC<CreditCardVisualProps> = ({
  card,
  previewOnly = false,
  onAddPurchase,
  onEdit,
  onDelete,
  onTogglePaid,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  if (card.issuer === 'health') return <HealthCardVisual card={card} />;
  if (card.issuer === 'mei') return <MeiCardVisual card={card} />;
  const issuerMeta = getIssuerMeta(card.issuer);
  const lightSurface = isLightHex(card.color);
  const fg = lightSurface ? '#111827' : '#FFFFFF';
  const fgMuted = lightSurface ? 'rgba(17,24,39,0.72)' : 'rgba(255,255,255,0.78)';
  const chipBg = lightSurface ? 'rgba(17,24,39,0.1)' : 'rgba(255,255,255,0.16)';
  const darker = shadeHex(card.color, 0.62);
  const lighter = shadeHex(card.color, 1.12);

  const logoColor =
    card.issuer === 'bb'
      ? lightSurface
        ? '#003882'
        : '#F7D117'
      : fg;

  return (
    <div
      className="relative flex w-full max-w-[300px] flex-col justify-between overflow-visible rounded-3xl border p-4 transition-all duration-300 hover:-translate-y-1"
      style={{
        borderColor: 'rgba(255, 255, 255, 0.34)',
        boxShadow: `0 20px 38px -14px ${card.color}70, 0 8px 18px -6px rgba(15,23,42,0.18), inset 0 1.5px 0 rgba(255,255,255,0.42)`,
        background: `linear-gradient(135deg, ${lighter} 0%, ${card.color} 52%, ${darker} 100%)`,
        color: fg,
        minHeight: previewOnly ? '160px' : '180px',
      }}
    >
      {/* Subtle liquid-glass sheen & reflection */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
        <div
          className="absolute -top-12 -right-10 h-36 w-36 rounded-full opacity-25 blur-2xl"
          style={{ backgroundColor: '#ffffff' }}
        />
        <div
          className="absolute -bottom-14 -left-8 h-36 w-36 rounded-full opacity-22 blur-2xl"
          style={{ backgroundColor: '#000000' }}
        />
        <div
          className="absolute inset-x-0 top-0 h-1/2 opacity-15"
          style={{
            background: 'linear-gradient(180deg, rgba(255,255,255,0.65) 0%, transparent 100%)',
          }}
        />
      </div>

      {/* Top Row: Bank Logo + Name + 3-Dots */}
      <div className="relative z-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/25"
            style={{ backgroundColor: chipBg }}
          >
            <BankLogo issuer={card.issuer} color={logoColor} className="h-5 w-6" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-[13px] font-semibold tracking-[-0.015em] leading-tight">
              {card.label || issuerMeta.defaultLabel}
            </div>
            <div className="text-[9.5px] font-medium uppercase tracking-[0.06em]" style={{ color: fgMuted }}>
              {issuerMeta.name}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!previewOnly && (
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: card.paidThisMonth
                  ? 'rgba(52, 199, 89, 0.9)'
                  : 'rgba(0, 0, 0, 0.28)',
                color: '#FFFFFF',
                border: '0.5px solid rgba(255,255,255,0.24)',
              }}
            >
              {card.paidThisMonth ? 'Pago' : `Vence dia ${card.dueDay}`}
            </span>
          )}

          {!previewOnly && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((o) => !o);
                }}
                aria-label="Ações do cartão"
                title="Ações do cartão"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/25 transition-colors hover:bg-white/20"
                style={{ backgroundColor: 'rgba(0,0,0,0.2)', color: '#FFFFFF' }}
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>

              {menuOpen && (
                <div
                  className="glass-popover absolute top-full right-0 z-40 mt-2 w-52 overflow-hidden rounded-2xl py-1.5"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onAddPurchase?.(card);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2 text-left font-mono text-[11px] font-bold transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    <PlusCircle className="h-3.5 w-3.5 shrink-0" />
                    Adicionar compra na fatura
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onTogglePaid?.(card.id);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2 text-left font-mono text-[11px] font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                    style={{ color: 'var(--accent-green)' }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {card.paidThisMonth ? 'Reabrir fatura do mês' : 'Pagar fatura do mês'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit?.(card);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2 text-left font-mono text-[11px] font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <Edit3 className="h-3.5 w-3.5 shrink-0" />
                    Editar dados do cartão
                  </button>
                  <div className="my-1 h-[1px]" style={{ backgroundColor: 'var(--border-soft)' }} />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete?.(card);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2 text-left font-mono text-[11px] font-semibold transition-colors hover:bg-red-500/10"
                    style={{ color: 'var(--accent-berry)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    Remover cartão
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Middle Row: EMV Chip + Contactless + Embossed Digits */}
      <div className="relative z-10 my-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <svg viewBox="0 0 44 32" className="h-5 w-7 drop-shadow-xs" fill="none">
            <rect
              x="1"
              y="1"
              width="42"
              height="30"
              rx="6"
              fill="#E7C97B"
              stroke="#8A6A22"
              strokeWidth="1.6"
            />
            <path
              d="M15 1V31M29 1V31M1 11H15M29 11H43M1 21H15M29 21H43"
              stroke="#9C7A2B"
              strokeWidth="1.4"
            />
            <rect x="15" y="10" width="14" height="12" rx="2" fill="#F2D993" stroke="#9C7A2B" strokeWidth="1.2" />
          </svg>
          <Wifi className="h-3.5 w-3.5 rotate-90 opacity-75" />
        </div>

        <div className="text-[13px] font-semibold tracking-[0.14em] tabular-nums">
          •••• •••• •••• {card.last4 || '0000'}
        </div>
      </div>

      {/* Compact Bottom Invoice & Limit Strip */}
      <div
        className="relative z-10 rounded-2xl border border-white/20 px-3.5 py-2.5 backdrop-blur-sm"
        style={{ backgroundColor: lightSurface ? 'rgba(255,255,255,0.48)' : 'rgba(0,0,0,0.24)' }}
      >
        <div className="flex items-end justify-between gap-2">
          <div>
            <span className="block text-[9.5px] font-medium" style={{ color: fgMuted }}>
              {previewOnly ? 'Limite' : 'Fatura Atual'}
            </span>
            <span className="font-display text-[17px] font-bold tracking-[-0.02em] tabular-nums leading-tight">
              {formatBRL(previewOnly ? card.limit : card.totalInvoice)}
            </span>
          </div>

          {!previewOnly && (
            <span
              className="text-[10.5px] font-semibold tabular-nums"
              style={{ color: fgMuted }}
            >
              {card.utilization.toFixed(0)}% usado
            </span>
          )}
        </div>

        {!previewOnly && (
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/25">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${card.utilization}%`,
                backgroundColor: card.issuer === 'bb' ? '#F7D117' : '#FFFFFF',
              }}
            />
          </div>
        )}

        <div
          className="mt-1.5 flex items-center justify-between text-[10px] font-medium tabular-nums"
          style={{ color: fgMuted }}
        >
          <span>Lim. {formatBRL(card.limit)}</span>
          <span>
            Fecha {card.closingDay} · Vence {card.dueDay}
          </span>
        </div>
      </div>
    </div>
  );
};
