import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { CreditCard } from '../types';

/** Reusable illustrated bottom strip matching the official Hapvida digital card artwork. */
export function HapvidaBottomArt({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 380 74"
      preserveAspectRatio="xMidYMid slice"
      className={className}
    >
      <rect width="380" height="74" fill="#ddd6cb" />

      {/* Left: Stylized coral-red anatomical heart motif */}
      <g transform="translate(-8 6)">
        <rect x="20" y="-6" width="12" height="22" rx="5" fill="#e9532b" />
        <path
          d="M28 18 C42 10 56 22 52 40 C48 56 34 68 18 72 L-2 72 L-2 22 C8 12 18 14 28 18 Z"
          fill="#f15a29"
        />
        <path
          d="M42 22 C54 18 66 28 62 46 C59 60 48 68 38 72 L30 72 C42 62 48 48 42 22 Z"
          fill="#e79e88"
        />
      </g>

      {/* Mid-left: Warm orange human/wellness figure */}
      <g transform="translate(88 4)">
        <circle cx="14" cy="14" r="12" fill="#f58216" />
        <path d="M-2 74 C-2 46 6 34 14 34 C22 34 30 46 30 74 Z" fill="#f58216" />
      </g>

      {/* Center: Golden-yellow blooming flower with coral core */}
      <g transform="translate(178 36)">
        <ellipse cx="-26" cy="-16" rx="22" ry="15" transform="rotate(-32 -26 -16)" fill="#fdb913" />
        <ellipse cx="26" cy="-16" rx="22" ry="15" transform="rotate(32 26 -16)" fill="#fdb913" />
        <ellipse cx="-24" cy="18" rx="22" ry="15" transform="rotate(28 -24 18)" fill="#fdb913" />
        <ellipse cx="24" cy="18" rx="22" ry="15" transform="rotate(-28 24 18)" fill="#fdb913" />
        <ellipse cx="0" cy="-24" rx="16" ry="20" fill="#fcc21b" />
        <ellipse cx="0" cy="24" rx="16" ry="20" fill="#fcc21b" />
        <circle cx="0" cy="0" r="15" fill="#ee5626" />
      </g>

      {/* Mid-right: Stylized peach lungs motif */}
      <g transform="translate(262 12)">
        <path d="M22 4 V32 M22 24 L11 32 M22 24 L33 32" stroke="#d97236" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <path d="M18 24 C6 24 0 38 0 64 L19 64 Z" fill="#f49d6e" />
        <path d="M26 24 C38 24 44 38 44 64 L25 64 Z" fill="#f49d6e" />
      </g>

      {/* Far right: Warm golden sun burst */}
      <g transform="translate(352 38)">
        <circle cx="0" cy="0" r="24" fill="#fdb913" />
        {[-150, -120, -90, -60, -30, 150, 180].map((deg) => (
          <rect
            key={deg}
            x="-4"
            y="-44"
            width="8"
            height="14"
            rx="4"
            fill="#fdb913"
            transform={`rotate(${deg})`}
          />
        ))}
      </g>
    </svg>
  );
}

/** Authentic Hapvida digital health card matching the user's reference layout. */
export function HealthCardVisual({
  card,
  hideValues = false,
  interactiveCopy = true,
  className = '',
}: {
  card: CreditCard;
  hideValues?: boolean;
  interactiveCopy?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const code = card.memberNumber || 'Não informado';

  const handleCopy = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!card.memberNumber || hideValues) return;
    navigator.clipboard?.writeText(card.memberNumber).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-[22px] bg-white text-[#233261] ${className}`}
      style={{ aspectRatio: '1.586' }}
    >
      {/* Clean White Upper Pass Section */}
      <div className="relative z-10 flex flex-1 flex-col justify-between px-6 pt-5 pb-3.5">
        <div>
          <span
            className="inline-flex items-center rounded-full px-3.5 py-1 text-[11px] font-semibold tracking-[-0.01em]"
            style={{ background: '#d7f3fc', color: '#243462' }}
          >
            {card.planLabel || 'Saúde + Odonto'}
          </span>

          <p
            className="mt-3 text-[10px] font-bold uppercase tracking-[0.06em]"
            style={{ color: '#5c6984' }}
          >
            {card.label || 'NOME DO PLANO'}
          </p>
          <p className="mt-0.5 truncate text-[17px] font-extrabold uppercase tracking-[-0.01em] text-[#223263]">
            {hideValues ? '•••• ••••' : card.holderName || 'Nome do titular'}
          </p>
        </div>

        <div className="mt-2 grid grid-cols-[1.25fr_1fr] gap-3">
          <div className="min-w-0">
            <span className="block text-[10.5px] font-medium" style={{ color: '#6b7791' }}>
              Código da carteirinha
            </span>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="truncate text-[13px] font-bold tracking-[0.02em] text-[#223263] tabular-nums">
                {hideValues ? '••••••••••••' : code}
              </span>
              {interactiveCopy && card.memberNumber && !hideValues && (
                <button
                  type="button"
                  onClick={handleCopy}
                  title={copied ? 'Copiado!' : 'Copiar código da carteirinha'}
                  aria-label="Copiar código da carteirinha"
                  className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[#edf2f9]"
                  style={{ color: copied ? '#16a34a' : '#4a5a7f' }}
                >
                  {copied ? <Check size={12} strokeWidth={2.5} /> : <Copy size={12} />}
                </button>
              )}
            </div>
          </div>

          <div className="min-w-0">
            <span className="block text-[10.5px] font-medium" style={{ color: '#6b7791' }}>
              Rede
            </span>
            <span className="mt-0.5 block truncate text-[13px] font-bold uppercase tracking-[0.01em] text-[#223263]">
              {card.network || 'Nacional'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Illustrated Artwork Banner + Titular Pill */}
      <div className="relative h-[26%] min-h-[54px] w-full shrink-0 overflow-hidden">
        <HapvidaBottomArt className="h-full w-full" />
        <span
          className="absolute right-4 bottom-3 rounded-full px-3.5 py-1 text-[11px] font-semibold shadow-xs backdrop-blur-xs"
          style={{ background: 'rgba(255, 255, 255, 0.94)', color: '#243462' }}
        >
          Titular
        </span>
      </div>
    </div>
  );
}
