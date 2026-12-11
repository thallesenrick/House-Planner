import { Edit3, ExternalLink, FileText, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { HomeProduct } from '../types';
import { formatBRL, formatDateBR, getWarrantyInfo, ROOM_BADGE_COLORS } from '../utils/format';
import { usePrivacy } from '../contexts/PrivacyContext';
import { ProductVisual } from './ProductVisual';
import { SpotlightCard } from './reactbits';
import { StatusBadge } from './StatusBadge';
import { StoreBadge } from './StoreBadge';

export function ProductCollectionCard({ product: p, onEdit, onDelete, onUpdate }: {
  product: HomeProduct; onEdit: () => void; onDelete: () => void;
  onUpdate: (patch: Partial<HomeProduct>) => void;
}) {
  const { mask } = usePrivacy();
  const warranty = getWarrantyInfo(p.purchaseDate, p.warrantyMonths);
  return <SpotlightCard className="wish-card product-collection-card flex h-full flex-col justify-between">
    <div>
      <div className="wish-card-badges flex items-center justify-between gap-2">
        <span className="rounded-full px-2 py-1 font-medium" style={{ background: 'var(--bg-surface-alt)', color: 'var(--ink-secondary)' }} title={p.category}>{p.category}</span>
        <StatusBadge status={p.status} />
      </div>
      <div className="wish-card-media overflow-hidden rounded-2xl">
        <ProductVisual imageUrl={p.imageUrl} modelId={p.model3d} colors={p.model3dColors}
          onColorsChange={model3dColors => onUpdate({ model3dColors })} size="banner" className="wish-card-preview" title={p.name} />
      </div>
      <h3 title={p.name} className="wish-card-title font-display font-semibold tracking-tight">{p.name}</h3>
      <div className="wish-card-meta mt-1.5 flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
        <span className="truncate font-medium" title={[p.brand, p.model].filter(Boolean).join(' · ')}>{p.brand || p.model || 'Sem marca'}</span>
        <span>·</span><StoreBadge store={p.store} size="xs" /><span>·</span>
        <span className="wish-card-room inline-flex items-center gap-1" title={p.room}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: ROOM_BADGE_COLORS[p.room] || 'var(--accent-primary)' }} />{p.room || 'Sem ambiente'}
        </span>
      </div>
      <div className="wish-card-prices flex items-baseline justify-between">
        <div><span className="block text-[11px] font-medium text-[var(--ink-muted)]">Valor pago</span><span className="font-display text-[17px] font-semibold tabular-nums">{mask(formatBRL(p.pricePaid))}</span></div>
        <div className="text-right"><span className="block text-[11px] font-medium text-[var(--ink-muted)]">Compra</span><span className="text-[12px] font-semibold tabular-nums">{formatDateBR(p.purchaseDate)}</span></div>
      </div>
      <div className="product-card-warranty" style={{ color: warranty.active ? 'var(--accent-green)' : 'var(--ink-muted)' }}>
        <span><ShieldCheck size={12} />{warranty.label}</span>
        <span aria-label={`Avaliação: ${p.rating} de 5`}><Star size={11} fill="#ff9500" stroke="#ff9500" />{p.rating}/5</span>
      </div>
      {(p.notes || p.serialNumber) && <p className="wish-card-note mt-2 text-[11px] text-[var(--ink-secondary)]" title={[p.notes, p.serialNumber && `S/N: ${p.serialNumber}`].filter(Boolean).join(' · ')}>{p.notes || `S/N: ${p.serialNumber}`}</p>}
    </div>
    <div className="wish-card-actions flex items-center justify-between gap-1 border-t" style={{ borderColor: 'var(--border-soft)' }}>
      <div className="flex items-center gap-1">
        {p.productUrl && <a href={p.productUrl} target="_blank" rel="noreferrer" className="apple-pill-secondary" aria-label={`Abrir link de ${p.name}`}><ExternalLink size={12} />Produto</a>}
        {p.invoiceUrl && <a href={p.invoiceUrl} target="_blank" rel="noreferrer" className="apple-pill-secondary" aria-label={`Nota fiscal de ${p.name}`}><FileText size={12} />NF-e</a>}
      </div>
      <div className="flex items-center gap-0.5">
        <button type="button" onClick={onEdit} className="apple-icon-btn" aria-label={`Editar ${p.name}`}><Edit3 size={14} /></button>
        <button type="button" onClick={onDelete} className="apple-icon-btn apple-icon-btn-danger" aria-label={`Excluir ${p.name}`}><Trash2 size={14} /></button>
      </div>
    </div>
  </SpotlightCard>;
}
