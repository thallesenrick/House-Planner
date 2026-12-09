import { Building2 } from 'lucide-react';
import type { CreditCard } from '../types';
import { formatBRL } from '../utils/format';

export function MeiCardVisual({ card }: { card: CreditCard }) {
  return (
    <div
      className="relative flex w-full max-w-[340px] flex-col justify-between overflow-hidden rounded-2xl border p-5 text-white shadow-lg"
      style={{
        borderColor: 'rgba(255,255,255,0.22)',
        background: 'linear-gradient(135deg, #0D9488 0%, #0F766E 48%, #115E59 100%)',
        boxShadow: '0 20px 38px -14px rgba(15, 118, 110, 0.55), inset 0 1px 0 rgba(255,255,255,0.32)',
        aspectRatio: '1.59',
      }}
    >
      {/* Subtle geometric accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.2) 0%, transparent 70%)' }}
      />

      <div className="relative flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider"
          style={{ backgroundColor: 'rgba(255,255,255,0.18)', color: '#FFFFFF' }}
        >
          <Building2 size={12} />
          {card.planLabel || 'Guia Mensal · MEI'}
        </span>
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/85">
          {card.network || 'Simples Nacional'}
        </span>
      </div>

      <div className="relative mt-2">
        <p className="font-mono text-[9px] font-semibold uppercase tracking-widest text-white/70">
          CNPJ
        </p>
        <p className="mt-0.5 font-mono text-[15px] font-extrabold tracking-wider text-white">
          {card.memberNumber || 'Não informado'}
        </p>
      </div>

      <div className="relative flex items-end justify-between gap-3 border-t border-white/20 pt-2.5">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-wider text-white/70">
            Valor mensal DAS
          </p>
          <p className="font-mono text-base font-extrabold tabular-nums">
            {formatBRL(card.monthlyFee ?? 0)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-[9px] uppercase tracking-wider text-white/70">
            Vencimento
          </p>
          <p className="font-mono text-xs font-bold">
            {card.dueDay ? `Todo dia ${card.dueDay}` : 'A definir'}
          </p>
        </div>
      </div>
    </div>
  );
}
