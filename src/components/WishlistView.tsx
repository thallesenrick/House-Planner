import { CurrencyInput } from './CurrencyInput';
import { PageHeader } from './PageHeader';
import { CategoryBadge } from './CategoryBadge';
import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Heart,
  LayoutGrid,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Table2,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  Category,
  CustomStore,
  PaymentMethod,
  Room,
  WishlistItem,
  WishlistPriority,
  WishlistStatus,
} from '../types';
import { CATEGORIES } from '../data/seed';
import { AnimatedListItem, CountUp, SpotlightCard } from './reactbits';
import { formatBRL, ROOM_BADGE_COLORS } from '../utils/format';
import { Modal } from './Modal';
import { ProductVisual } from './ProductVisual';
import { ProductVisualPicker } from './ProductVisualPicker';
import { StoreBadge } from './StoreBadge';
import { StoreSelect } from './StoreSelect';
import { StatusBadge } from './StatusBadge';
import { WISHLIST_STATUS_OPTIONS } from '../utils/status';
import { usePrivacy } from '../contexts/PrivacyContext';

interface WishlistViewProps {
  wishlist: WishlistItem[];
  rooms: string[];
  onManageRooms: () => void;
  paymentMethods: string[];
  customStores: CustomStore[];
  onAddStore: (store: Omit<CustomStore, 'id'>) => CustomStore;
  onAdd: (item: Omit<WishlistItem, 'id' | 'createdAt'>) => void;
  onUpdate: (id: string, patch: Partial<WishlistItem>) => void;
  onDelete: (id: string) => void;
  onConvertToPurchase: (
    wish: WishlistItem,
    opts: {
      pricePaid: number;
      paymentMethod: PaymentMethod;
      installments: number;
      addToInventory: boolean;
    }
  ) => void;
}

const emptyWish = (): Omit<WishlistItem, 'id' | 'createdAt'> => ({
  code: '',
  quantity: 1,
  title: '',
  brand: '',
  store: '',
  productUrl: '',
  estimatedPrice: 0,
  targetPrice: undefined,
  room: '',
  category: 'Móveis',
  priority: 'media',
  status: 'aguardando_promo',
  notes: '',
  model3d: 'decoracao',
  model3dColors: undefined,
});

// Status labels and colors are unified via StatusBadge & src/utils/status.ts

const PRIORITY_LABELS: Record<WishlistPriority, { label: string; short: string; color: string; bg: string }> = {
  alta: { label: 'Prioridade Alta', short: 'Alta', color: '#ff3b30', bg: 'rgba(255, 59, 48, 0.12)' },
  media: { label: 'Prioridade Média', short: 'Média', color: '#ff9500', bg: 'rgba(255, 149, 0, 0.13)' },
  baixa: { label: 'Prioridade Baixa', short: 'Baixa', color: '#007aff', bg: 'rgba(0, 122, 255, 0.12)' },
};

export const WishlistView: React.FC<WishlistViewProps> = ({
  wishlist,
  rooms,
  onManageRooms,
  paymentMethods,
  customStores,
  onAddStore,
  onAdd,
  onUpdate,
  onDelete,
  onConvertToPurchase,
}) => {
  const { mask } = usePrivacy();
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('cards');
  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('active');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<WishlistItem, 'id' | 'createdAt'>>(emptyWish());

  const [buyTarget, setBuyTarget] = useState<WishlistItem | null>(null);
  const [buyPrice, setBuyPrice] = useState(0);
  const [buyMethod, setBuyMethod] = useState<PaymentMethod>('PIX');
  const [buyInstallments, setBuyInstallments] = useState(1);
  const [buyAddInventory, setBuyAddInventory] = useState(true);

  const stats = useMemo(() => {
    const active = wishlist.filter((w) => w.status !== 'comprado');
    const totalEstimated = active.reduce((acc, w) => acc + w.estimatedPrice, 0);
    const totalPix = active.reduce((acc, w) => acc + (w.targetPrice ?? w.estimatedPrice), 0);
    const highPriorityCount = active.filter((w) => w.priority === 'alta').length;
    return {
      activeCount: active.length,
      totalEstimated,
      totalPix,
      potentialSaving: Math.max(0, totalEstimated - totalPix),
      highPriorityCount,
    };
  }, [wishlist]);

  const filtered = useMemo(() => {
    return wishlist.filter((w) => {
      if (statusFilter === 'active' && w.status === 'comprado') return false;
      if (statusFilter !== 'all' && statusFilter !== 'active' && w.status !== statusFilter)
        return false;
      if (roomFilter !== 'all' && w.room !== roomFilter) return false;
      if (priorityFilter !== 'all' && w.priority !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${w.code || ''} ${w.title} ${w.brand} ${w.store} ${w.room} ${w.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [wishlist, search, roomFilter, priorityFilter, statusFilter]);

  const filteredTotals = useMemo(() => {
    const pix = filtered.reduce((acc, w) => acc + (w.targetPrice ?? w.estimatedPrice), 0);
    const total = filtered.reduce((acc, w) => acc + w.estimatedPrice, 0);
    const qty = filtered.reduce((acc, w) => acc + (w.quantity ?? 1), 0);
    return { pix, total, qty };
  }, [filtered]);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyWish());
    setModalOpen(true);
  };

  const openEdit = (w: WishlistItem) => {
    setEditingId(w.id);
    setForm({
      code: w.code || '',
      quantity: w.quantity ?? 1,
      title: w.title,
      brand: w.brand,
      store: w.store,
      productUrl: w.productUrl,
      imageUrl: w.imageUrl,
      estimatedPrice: w.estimatedPrice,
      targetPrice: w.targetPrice,
      room: w.room,
      category: w.category,
      priority: w.priority,
      status: w.status,
      notes: w.notes || '',
      model3d: w.model3d || 'decoracao',
      model3dColors: w.model3dColors,
    });
    setModalOpen(true);
  };

  const openBuyModal = (w: WishlistItem) => {
    setBuyTarget(w);
    setBuyPrice(w.targetPrice ?? w.estimatedPrice);
    setBuyMethod(paymentMethods[0] || 'PIX');
    setBuyInstallments(1);
    setBuyAddInventory(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || form.estimatedPrice <= 0) return;
    if (editingId) {
      onUpdate(editingId, form);
    } else {
      onAdd(form);
    }
    setModalOpen(false);
  };

  const handleConfirmPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyTarget) return;
    onConvertToPurchase(buyTarget, {
      pricePaid: buyPrice,
      paymentMethod: buyMethod,
      installments: Math.max(1, buyInstallments),
      addToInventory: buyAddInventory,
    });
    setBuyTarget(null);
  };

  return (
    <div className="collection-view wishlist-view space-y-6">
      {/* Apple Large Header */}
      <PageHeader eyebrow="Espaço para seus planos" title="Desejos" subtitle="As próximas peças da sua casa começam aqui.">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="wallet-workspace-tabs" role="tablist" aria-label="Modo de exibição">
            {([
              { id: 'table', label: 'Lista', icon: Table2 },
              { id: 'cards', label: 'Galeria', icon: LayoutGrid },
            ] as const).map((opt) => {
              const Icon = opt.icon;
              const active = viewMode === opt.id;
              return (
                <button key={opt.id} type="button" role="tab" aria-selected={active} onClick={() => setViewMode(opt.id)} data-active={active}>
                  {active && <motion.span layoutId="wishlist-view-tab-indicator" className="wallet-tab-indicator" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openNew}
            className="btn-shimmer inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2.5 text-[12.5px] font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Adicionar item
          </button>
        </div>
      </PageHeader>

      {/* Apple Health-Style KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Total da Wishlist (Prazo)
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--accent-tint-15)',
                color: 'var(--accent-primary)',
              }}
            >
              <Heart className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] tabular-nums">
            <CountUp to={stats.totalEstimated} currency />
          </div>
          <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            {stats.activeCount} item(ns) planejado(s)
          </p>
        </SpotlightCard>

        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Total no PIX
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'rgba(52, 199, 89, 0.14)',
                color: 'var(--accent-green)',
              }}
            >
              <Tag className="h-4 w-4" />
            </span>
          </div>
          <div
            className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] tabular-nums"
            style={{ color: 'var(--accent-green)' }}
          >
            <CountUp to={stats.totalPix} currency />
          </div>
          <p className="mt-1 text-[11.5px] font-medium" style={{ color: 'var(--accent-green)' }}>
            Economia no PIX: {mask(formatBRL(stats.potentialSaving))}
          </p>
        </SpotlightCard>

        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Alta Prioridade
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'rgba(255, 59, 48, 0.12)',
                color: '#ff3b30',
              }}
            >
              <Sparkles className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] tabular-nums">
            {stats.highPriorityCount} {stats.highPriorityCount === 1 ? 'item' : 'itens'}
          </div>
          <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            No topo da fila para comprar
          </p>
        </SpotlightCard>
      </div>

      {/* Apple Borderless Search & Filter Bar */}
      <div className="apple-filter-dock grid grid-cols-1 gap-2.5 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--ink-muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por ID, item, marca ou loja..."
            className="apple-search-field w-full py-2.5 pr-4 pl-10 text-[13px]"
          />
        </div>
        <div className="md:col-span-2">
          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="apple-select-pill w-full px-3.5 py-2.5 text-[12.5px] font-medium"
          >
            <option value="all">Todos cômodos</option>
            {rooms.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="apple-select-pill w-full px-3.5 py-2.5 text-[12.5px] font-medium"
          >
            <option value="all">Todas prioridades</option>
            <option value="alta">Alta</option>
            <option value="media">Média</option>
            <option value="baixa">Baixa</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="apple-select-pill w-full px-3.5 py-2.5 text-[12.5px] font-medium"
          >
            <option value="active">Apenas ativos</option>
            <option value="all">Todos (incl. Comprados)</option>
            {WISHLIST_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Apple Data Table OR Apple Store Cards */}
      {viewMode === 'table' ? (
        <SpotlightCard interactive={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="apple-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th className="text-center">3D</th>
                  <th>Cômodo</th>
                  <th>Loja</th>
                  <th>Produto</th>
                  <th className="text-center">Qtd</th>
                  <th className="text-right">Valor PIX</th>
                  <th className="text-right">Valor Total</th>
                  <th>Prioridade</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const prio = PRIORITY_LABELS[item.priority];
                  return (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap text-[12px] font-medium tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        {item.code || '—'}
                      </td>
                      <td>
                        <div className="flex justify-center">
                          <ProductVisual
                            imageUrl={item.imageUrl}
                        modelId={item.model3d}
                            colors={item.model3dColors}
                            onColorsChange={(model3dColors) => onUpdate(item.id, { model3dColors })}
                            size="sm"
                            title={item.title}
                          />
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
                          style={{ backgroundColor: 'var(--bg-surface-alt)' }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: ROOM_BADGE_COLORS[item.room] || 'var(--accent-primary)' }}
                          />
                          {item.room}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-[12.5px] font-medium">
                        {item.productUrl ? (
                          <a
                            href={item.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-75"
                            style={{ color: 'var(--accent-blue)' }}
                          >
                            <StoreBadge store={item.store} size="sm" />
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                          </a>
                        ) : (
                          <StoreBadge store={item.store} size="sm" />
                        )}
                      </td>
                      <td className="max-w-xs">
                        <div title={item.title} className="line-clamp-2 max-w-[260px] overflow-hidden break-words font-semibold leading-snug">{item.title.replace(/https?:\/\/\S+/g, '').trim() || item.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                          <span>{item.brand}</span>
                          <span>·</span>
                          <CategoryBadge category={item.category} />
                        </div>
                      </td>
                      <td className="text-center font-semibold tabular-nums">{item.quantity ?? 1}</td>
                      <td
                        className="whitespace-nowrap text-right font-semibold tabular-nums"
                        style={{ color: 'var(--accent-green)' }}
                      >
                        {mask(formatBRL(item.targetPrice ?? item.estimatedPrice))}
                      </td>
                      <td className="whitespace-nowrap text-right font-semibold tabular-nums">
                        {mask(formatBRL(item.estimatedPrice))}
                      </td>
                      <td className="whitespace-nowrap">
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{ backgroundColor: prio.bg, color: prio.color }}
                        >
                          {prio.short}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          {item.status !== 'comprado' && (
                            <button
                              type="button"
                              onClick={() => openBuyModal(item)}
                              title="Marcar como comprado / parcelar"
                              className="cursor-pointer rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-transform active:scale-95"
                              style={{
                                backgroundColor: 'rgba(52, 199, 89, 0.14)',
                                color: 'var(--accent-green)',
                              }}
                            >
                              Comprar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="apple-icon-btn"
                            aria-label="Editar"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item.id)}
                            className="apple-icon-btn apple-icon-btn-danger"
                            aria-label="Excluir"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                      Nenhum item encontrado com os filtros selecionados.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5}>Total ({filtered.length} itens)</td>
                  <td className="text-center tabular-nums">{filteredTotals.qty}</td>
                  <td className="whitespace-nowrap text-right tabular-nums" style={{ color: 'var(--accent-green)' }}>
                    {mask(formatBRL(filteredTotals.pix))}
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums">
                    {mask(formatBRL(filteredTotals.total))}
                  </td>
                  <td colSpan={3} className="text-right text-[12px]" style={{ color: 'var(--accent-green)' }}>
                    Economia PIX: {mask(formatBRL(Math.max(0, filteredTotals.total - filteredTotals.pix)))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </SpotlightCard>
      ) : (
        <div className="wish-gallery">
          {filtered.map((item, idx) => {
            const prio = PRIORITY_LABELS[item.priority];
            const displayTitle = item.title.replace(/https?:\/\/\S+/g, '').trim() || item.title;
            return (
              <AnimatedListItem key={item.id} index={idx}>
                <SpotlightCard className="wish-card flex h-full flex-col justify-between">
                  <div>
                    <div className="wish-card-badges flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {item.code && (
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums"
                            style={{
                              backgroundColor: 'var(--bg-surface-alt)',
                              color: 'var(--ink-secondary)',
                            }}
                          >
                            {item.code}
                          </span>
                        )}
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{ backgroundColor: prio.bg, color: prio.color }}
                        >
                          {prio.short}
                        </span>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>

                    <div className="wish-card-media overflow-hidden rounded-2xl">
                      <ProductVisual
                        imageUrl={item.imageUrl}
                        modelId={item.model3d}
                        colors={item.model3dColors}
                        onColorsChange={(model3dColors) => onUpdate(item.id, { model3dColors })}
                        size="banner"
                        className="wish-card-preview"
                        title={item.title}
                      />
                    </div>

                    <h3 title={item.title} className="wish-card-title font-display font-semibold tracking-tight">
                      {displayTitle}
                    </h3>

                    <div
                      className="wish-card-meta mt-1.5 flex items-center gap-1.5 text-[11px]"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      <span className="truncate font-medium" title={item.brand}>{item.brand}</span>
                      <span>·</span>
                      <StoreBadge store={item.store} size="xs" />
                      <span>·</span>
                      <span className="wish-card-room inline-flex items-center gap-1.5" title={item.room}>
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: ROOM_BADGE_COLORS[item.room] || 'var(--accent-primary)' }}
                        />
                        {item.room}
                      </span>
                      {(item.quantity ?? 1) > 1 && (
                        <>
                          <span>·</span>
                          <span className="font-semibold">Qtd {item.quantity}</span>
                        </>
                      )}
                    </div>

                    {/* Apple Neutral Inset Spec Strip */}
                    <div className="wish-card-prices flex items-baseline justify-between">
                      <div>
                        <span className="block text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                          No PIX
                        </span>
                        <span
                          className="font-display text-[17px] font-semibold tracking-tight tabular-nums"
                          style={{ color: 'var(--accent-green)' }}
                        >
                          {mask(formatBRL(item.targetPrice ?? item.estimatedPrice))}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                          A prazo
                        </span>
                        <span className="text-[14.5px] font-semibold tabular-nums">
                          {mask(formatBRL(item.estimatedPrice))}
                        </span>
                      </div>
                    </div>

                    {item.notes && (
                      <p title={item.notes} className="wish-card-note mt-2 text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {item.notes}
                      </p>
                    )}
                  </div>

                  <div
                    className="wish-card-actions flex items-center justify-between gap-1 border-t"
                    style={{ borderColor: 'var(--border-soft)' }}
                  >
                    <div className="flex min-w-0 items-center gap-1">
                      {item.status !== 'comprado' ? (
                        <button
                          type="button"
                          onClick={() => openBuyModal(item)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-transform active:scale-95"
                          style={{ backgroundColor: 'rgba(52, 199, 89, 0.15)', color: 'var(--accent-green)' }}
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          Comprar
                        </button>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-[12px] font-semibold"
                          style={{ color: 'var(--accent-green)' }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Adquirido
                        </span>
                      )}
                      {item.productUrl && (
                        <a
                          href={item.productUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="apple-pill-secondary px-3 py-1.5 text-[11.5px]"
                        >
                          Loja <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="apple-icon-btn"
                        aria-label="Editar desejo"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        className="apple-icon-btn apple-icon-btn-danger"
                        aria-label="Remover desejo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </SpotlightCard>
              </AnimatedListItem>
            );
          })}
        </div>
      )}

      {/* Add / Edit Wishlist Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Editar Item da Wishlist' : 'Novo Item na Wishlist'}
        subtitle="Uma foto, um desejo. Organize os detalhes no seu ritmo."
        maxWidthClass="max-w-5xl"
      >
        <form onSubmit={handleSubmit} className="product-editor space-y-4">
          {!rooms.length && <div className="bg-[var(--bg-surface-alt)] rounded-xl border border-dashed p-4 text-sm"><p>Crie um cômodo antes de cadastrar este registro.</p><button type="button" className="retro-btn mt-3 rounded-lg px-3 py-2 font-bold" onClick={onManageRooms}>Criar ambiente</button></div>}
          <ProductVisualPicker
            imageUrl={form.imageUrl}
            onImageChange={(imageUrl) => setForm((f) => ({ ...f, imageUrl }))}
            value={form.model3d || 'decoracao'}
            colors={form.model3dColors}
            onChange={(model3d) => setForm((f) => ({ ...f, model3d }))}
            onColorsChange={(model3dColors) => setForm((f) => ({ ...f, model3dColors }))}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
            <div className="sm:col-span-1">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                ID
              </label>
              <input
                type="text"
                value={form.code || ''}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="C-012"
                className="retro-input w-full rounded-xl px-2.5 py-2 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Descrição do Produto *
              </label>
              <input
                required
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Ex: Geladeira Electrolux Frost Free..."
                className="retro-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Qtd
              </label>
              <input
                type="number"
                min="1"
                value={form.quantity ?? 1}
                onChange={(e) =>
                  setForm((f) => ({ ...f, quantity: parseInt(e.target.value) || 1 }))
                }
                className="retro-input w-full rounded-xl px-2.5 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Marca
              </label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                placeholder="Ex: Electrolux, Madesa, Philco..."
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Loja / Fornecedor
              </label>
              <StoreSelect
                value={form.store}
                onChange={(store) => setForm((f) => ({ ...f, store }))}
                customStores={customStores}
                onAddStore={onAddStore}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
              Link do Produto (URL)
            </label>
            <input
              type="url"
              value={form.productUrl}
              onChange={(e) => setForm((f) => ({ ...f, productUrl: e.target.value }))}
              placeholder="https://..."
              className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Valor PIX (R$)
              </label>
              <CurrencyInput
                value={form.targetPrice}
                onValueChange={(value) =>
                  setForm((f) => ({
                    ...f,
                    targetPrice: value,
                  }))
                }
                placeholder="Valor à vista / PIX"
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Valor Total / Prazo (R$) *
              </label>
              <CurrencyInput
                required
                min={0.01}
                value={form.estimatedPrice}
                onValueChange={(value) =>
                  setForm((f) => ({ ...f, estimatedPrice: value ?? 0 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">Cômodo</label>
              <select
                value={form.room}
                onChange={(e) => setForm((f) => ({ ...f, room: e.target.value as Room }))}
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
                required
              >
<option value="" disabled>Selecione um cômodo</option>
                {rooms.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">Categoria</label>
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as Category }))}
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">Prioridade</label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm((f) => ({ ...f, priority: e.target.value as WishlistPriority }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="alta">Alta</option>
                <option value="media">Média</option>
                <option value="baixa">Baixa</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as WishlistStatus }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {WISHLIST_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
              Anotações (medidas, voltagem, cor...)
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="retro-btn rounded-xl px-4 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="retro-btn rounded-xl px-5 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              {editingId ? 'Salvar Alterações' : 'Adicionar à Wishlist'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Convert Wishlist to Purchase Modal */}
      <Modal
        open={Boolean(buyTarget)}
        onClose={() => setBuyTarget(null)}
        title="Transformar Desejo em Compra"
        subtitle={buyTarget ? `${buyTarget.code ? `[${buyTarget.code}] ` : ''}${buyTarget.title}` : ''}
        maxWidthClass="max-w-md"
      >
        {buyTarget && (
          <form onSubmit={handleConfirmPurchase} className="space-y-4">
            {(buyTarget.imageUrl || buyTarget.model3d) && (
              <div className="flex items-center gap-3 rounded-xl border p-2.5" style={{ borderColor: 'var(--border-soft)', backgroundColor: 'var(--bg-surface-alt)' }}>
                <ProductVisual
                  imageUrl={buyTarget.imageUrl}
                  modelId={buyTarget.model3d}
                  colors={buyTarget.model3dColors}
                  size="md"
                  title={buyTarget.title}
                />
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-bold">{buyTarget.title}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                    <span>{buyTarget.brand}</span>
                    <span>·</span>
                    <StoreBadge store={buyTarget.store} size="xs" />
                    <span>·</span>
                    <span>{buyTarget.room}</span>
                  </div>
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setBuyPrice(buyTarget.targetPrice ?? buyTarget.estimatedPrice);
                  setBuyMethod('PIX');
                  setBuyInstallments(1);
                }}
                className="flex-1 cursor-pointer rounded-xl border-[1.5px] px-3 py-2 font-mono text-[11px] font-bold"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface-alt)',
                  color: 'var(--accent-green)',
                }}
              >
                Usar PIX ({formatBRL(buyTarget.targetPrice ?? buyTarget.estimatedPrice)})
              </button>
              <button
                type="button"
                onClick={() => {
                  setBuyPrice(buyTarget.estimatedPrice);
                  setBuyInstallments(6);
                }}
                className="flex-1 cursor-pointer rounded-xl border-[1.5px] px-3 py-2 font-mono text-[11px] font-bold"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface-alt)',
                }}
              >
                Usar Prazo ({formatBRL(buyTarget.estimatedPrice)})
              </button>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Valor Final Pago (R$)
              </label>
              <CurrencyInput
                required
                value={buyPrice}
                min={0.01}
                onValueChange={(value) => setBuyPrice(value ?? 0)}
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Pagamento
                </label>
                <select
                  value={buyMethod}
                  onChange={(e) => setBuyMethod(e.target.value)}
                  className="retro-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  {paymentMethods.map((pm) => (
                    <option key={pm} value={pm}>{pm}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Parcelas (1 = à vista)
                </label>
                <input
                  type="number"
                  min="1"
                  max="24"
                  value={buyInstallments}
                  onChange={(e) => setBuyInstallments(parseInt(e.target.value) || 1)}
                  className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div
              className="rounded-xl border px-3 py-2 font-mono text-xs"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface-alt)',
              }}
            >
              {buyInstallments > 1 ? (
                <span>
                  Será criado em <strong>Parcelamentos</strong> ({buyInstallments}x de{' '}
                  {formatBRL((buyPrice) / buyInstallments)}).
                </span>
              ) : (
                <span>
                  Será lançado à vista na <strong>Planilha / Histórico</strong>.
                </span>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={buyAddInventory}
                onChange={(e) => setBuyAddInventory(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              Também cadastrar automaticamente em Gerência de Produtos
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBuyTarget(null)}
                className="retro-btn rounded-xl px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'var(--bg-surface-alt)' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="retro-btn rounded-xl px-5 py-2 text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--accent-green)' }}
              >
                Confirmar Compra
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
