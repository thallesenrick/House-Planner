import { HeartPulse } from 'lucide-react';
import type { CreditCard } from '../types';

/** Editable HTML card inspired by the supplied reference; no personal data is fabricated. */
export function HealthCardVisual({ card }: { card: CreditCard }) {
  return <div className="relative w-full max-w-[340px] overflow-hidden rounded-xl border bg-white shadow-lg" style={{ borderColor: '#d7e9ed', color: '#17364d', aspectRatio: '1.59' }}>
    <div className="px-5 pt-4 pb-12">
      <div className="flex items-center justify-between"><span className="rounded-full px-3 py-1 text-[10px] font-semibold" style={{ background: '#d4eff2', color: '#42727e' }}>{card.planLabel || 'Saúde + Odonto'}</span><HeartPulse size={18} color="#6ca7b5" /></div>
      <p className="mt-3 text-[8px] font-semibold uppercase tracking-widest" style={{ color: '#81939e' }}>Nome do titular</p>
      <p className="mt-1 truncate text-[13px] font-extrabold uppercase tracking-wide">{card.holderName || 'Nome do titular'}</p>
      <div className="mt-3 grid grid-cols-[1.15fr_1fr] gap-3 text-[9px]"><div><p style={{ color: '#81939e' }}>Código da carteirinha</p><p className="mt-1 truncate font-mono font-semibold">{card.memberNumber || 'Não informado'}</p></div><div><p style={{ color: '#81939e' }}>Rede</p><p className="mt-1 truncate font-semibold uppercase">{card.network || 'Rede do plano'}</p></div></div>
    </div>
    <svg aria-hidden="true" viewBox="0 0 340 48" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-11 w-full"><rect width="340" height="48" fill="#f8df9a" />
      {[{ x: 15, color: '#ef633e' }, { x: 75, color: '#ed922d' }, { x: 142, color: '#e7b927' }, { x: 212, color: '#ee7233' }, { x: 290, color: '#e8aa27' }].map(({ x, color }) => <g key={x} fill={color}><ellipse cx={x} cy="36" rx="13" ry="21" /><ellipse cx={x - 13} cy="31" rx="11" ry="16" transform={`rotate(-36 ${x - 13} 31)`} /><ellipse cx={x + 13} cy="31" rx="11" ry="16" transform={`rotate(36 ${x + 13} 31)`} /><circle cx={x} cy="20" r="9" fill="#f7c945" /></g>)}
      <path d="M35 48 Q46 15 57 48 M172 48 Q183 11 195 48 M254 48 Q266 15 277 48" fill="#77b8a1" />
    </svg>
    <span className="absolute right-3 bottom-2 rounded-full bg-white/90 px-3 py-1 text-[8px] font-semibold" style={{ color: '#657b83' }}>Titular</span>
  </div>;
}
