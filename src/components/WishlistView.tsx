import { CurrencyInput } from './CurrencyInput';
import React, { useMemo, useState } from 'react';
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
import { AnimatedListItem, BlurText, CountUp, SpotlightCard } from './reactbits';
import { formatBRL, ROOM_BADGE_COLORS } from '../utils/format';
import { Modal } from './Modal';
import { Furniture3DThumb, Model3DPicker } from './furniture3d';
import { StoreBadge } from './StoreBadge';
import { StoreSelect } from './StoreSelect';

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

const STATUS_LABELS: Record<WishlistStatus, { label: string; color: string }> = {
  pesquisando: { label: 'Pesquisa', color: '#2c5aa0' },
  aguardando_promo: { label: 'Aguardando', color: '#d4941e' },
  pronto: { label: 'Pronto p/ Comprar', color: '#2b6e52' },
  comprado: { label: 'Comprado ✓', color: '#575248' },
};

const PRIORITY_LABELS: Record<WishlistPriority, { label: string; short: string; bg: string }> = {
  alta: { label: 'Prioridade Alta', short: 'ALTA', bg: '#e05a2b' },
  media: { label: 'Prioridade Média', short: 'MÉDIO', bg: '#d4941e' },
  baixa: { label: 'Prioridade Baixa', short: 'BAIXA', bg: '#2c5aa0' },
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
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            <BlurText text="Wishlist da Casa" />
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Seus itens planejados com valor no PIX, valor total, links diretos e conversão em compra ou parcelamento com 1 clique.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="glass-pill inline-flex rounded-full p-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold transition-colors"
              style={{
                backgroundColor: viewMode === 'table' ? 'var(--accent-primary)' : 'transparent',
                color: viewMode === 'table' ? '#ffffff' : 'var(--ink-secondary)',
              }}
            >
              <Table2 className="h-3.5 w-3.5" />
              Planilha
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold transition-colors"
              style={{
                backgroundColor: viewMode === 'cards' ? 'var(--accent-primary)' : 'transparent',
                color: viewMode === 'cards' ? '#ffffff' : 'var(--ink-secondary)',
              }}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Fichas
            </button>
          </div>

          <button
            type="button"
            onClick={openNew}
            className="retro-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Plus className="h-4 w-4" />
            Adicionar à Wishlist
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Total da Wishlist (Prazo)
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <Heart className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold">
            <CountUp to={stats.totalEstimated} currency />
          </div>
          <p className="mt-1 font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {stats.activeCount} item(ns) planejado(s)
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Total no PIX
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <Tag className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold" style={{ color: 'var(--accent-green)' }}>
            <CountUp to={stats.totalPix} currency />
          </div>
          <p className="mt-1 font-mono text-[11px]" style={{ color: 'var(--accent-green)' }}>
            Economia no PIX: {formatBRL(stats.potentialSaving)}
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Alta Prioridade
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <Sparkles className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold" style={{ color: 'var(--accent-primary)' }}>
            {stats.highPriorityCount} {stats.highPriorityCount === 1 ? 'item' : 'itens'}
          </div>
          <p className="mt-1 font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            No topo da fila para comprar
          </p>
        </SpotlightCard>
      </div>

      {/* Filters */}
      <SpotlightCard interactive={false} className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--ink-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por ID (C-001), item, marca, loja..."
              className="retro-input w-full rounded-xl py-2 pr-3 pl-9 text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Todos Cômodos</option>
              {rooms.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Todas Prioridades</option>
              <option value="alta">Alta</option>
              <option value="media">Média</option>
              <option value="baixa">Baixa</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="active">Apenas Ativos</option>
              <option value="all">Todos (incl. Comprados)</option>
              <option value="aguardando_promo">Aguardando</option>
              <option value="pesquisando">Pesquisa</option>
              <option value="pronto">Pronto p/ Comprar</option>
              <option value="comprado">Comprados</option>
            </select>
          </div>
        </div>
      </SpotlightCard>

      {/* Table Mode (Spreadsheet) OR Cards Mode */}
      {viewMode === 'table' ? (
        <SpotlightCard interactive={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                    <tr
                      className="border-b font-mono text-[11px] uppercase"
                      style={{
                        borderColor: 'var(--border-soft)',
                        backgroundColor: 'var(--accent-tint-06)',
                        color: 'var(--ink-primary)',
                      }}
                    >
                  <th className="px-3.5 py-3">ID</th>
                  <th className="px-2 py-3 text-center">3D</th>
                  <th className="px-3.5 py-3">Cômodo</th>
                  <th className="px-3.5 py-3">Loja</th>
                  <th className="px-3.5 py-3">Descrição / Marca</th>
                  <th className="px-3 py-3 text-center">Qtd</th>
                  <th className="px-3.5 py-3 text-right">Valor PIX</th>
                  <th className="px-3.5 py-3 text-right">Valor Total</th>
                  <th className="px-3 py-3">Prioridade</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3.5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-soft)' }}>
                {filtered.map((item) => {
                  const prio = PRIORITY_LABELS[item.priority];
                  const st = STATUS_LABELS[item.status];
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
                    >
                      <td className="whitespace-nowrap px-3.5 py-3 font-mono text-[11px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
                        {item.code || '—'}
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex justify-center">
                          <Furniture3DThumb
                            modelId={item.model3d}
                            colors={item.model3dColors}
                            onColorsChange={(model3dColors) =>
                              onUpdate(item.id, { model3dColors })
                            }
                            size="sm"
                            title={item.title}
                          />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold"
                          style={{
                            borderColor: 'var(--border-strong)',
                            backgroundColor: 'var(--bg-surface-alt)',
                          }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: ROOM_BADGE_COLORS[item.room] }}
                          />
                          {item.room}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 font-medium">
                        {item.productUrl ? (
                          <a
                            href={item.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 underline decoration-dotted underline-offset-2 hover:opacity-80"
                            style={{ color: 'var(--accent-blue)' }}
                          >
                            <StoreBadge store={item.store} size="sm" />
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <StoreBadge store={item.store} size="sm" />
                        )}
                      </td>
                      <td className="max-w-xs px-3.5 py-3">
                        <div className="font-semibold leading-snug">{item.title}</div>
                        <div className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                          {item.brand} · {item.category}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-bold">
                        {item.quantity ?? 1}
                      </td>
                      <td
                        className="whitespace-nowrap px-3.5 py-3 text-right font-mono font-bold tabular-nums"
                        style={{ color: 'var(--accent-green)' }}
                      >
                        {formatBRL(item.targetPrice ?? item.estimatedPrice)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-right font-mono font-bold tabular-nums">
                        {formatBRL(item.estimatedPrice)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className="rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white"
                          style={{ backgroundColor: prio.bg }}
                        >
                          {prio.short}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                          style={{
                            borderColor: 'var(--border-strong)',
                            backgroundColor: 'var(--bg-surface-alt)',
                            color: st.color,
                          }}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {item.status !== 'comprado' && (
                            <button
                              type="button"
                              onClick={() => openBuyModal(item)}
                              title="Marcar como comprado / parcelar"
                              className="cursor-pointer rounded-lg border px-2 py-1 font-mono text-[10px] font-bold text-white hover:opacity-90"
                              style={{
                                borderColor: 'var(--border-strong)',
                                backgroundColor: 'var(--accent-green)',
                              }}
                            >
                              Comprar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="cursor-pointer rounded-lg border p-1.5 hover:bg-black/5"
                            style={{ borderColor: 'var(--border-soft)' }}
                            aria-label="Editar"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item.id)}
                            className="cursor-pointer rounded-lg border p-1.5 hover:bg-red-500/10"
                            style={{ borderColor: 'var(--border-soft)', color: 'var(--accent-berry)' }}
                            aria-label="Excluir"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr
                  className="border-t-[1.5px] font-mono text-xs font-bold"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--accent-tint-10)',
                  }}
                >
                  <td colSpan={5} className="px-3.5 py-3 uppercase">
                    TOTAL ({filtered.length} itens)
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums">{filteredTotals.qty}</td>
                  <td
                    className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums"
                    style={{ color: 'var(--accent-green)' }}
                  >
                    {formatBRL(filteredTotals.pix)}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums">
                    {formatBRL(filteredTotals.total)}
                  </td>
                  <td colSpan={3} className="px-3.5 py-3 text-right text-[11px]" style={{ color: 'var(--accent-green)' }}>
                    Economia PIX: {formatBRL(Math.max(0, filteredTotals.total - filteredTotals.pix))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </SpotlightCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item, idx) => {
            const prio = PRIORITY_LABELS[item.priority];
            const st = STATUS_LABELS[item.status];
            return (
              <AnimatedListItem key={item.id} index={idx}>
                <SpotlightCard className="flex h-full flex-col justify-between p-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {item.code && (
                          <span
                            className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold"
                            style={{
                              borderColor: 'var(--border-strong)',
                              backgroundColor: 'var(--bg-surface-alt)',
                            }}
                          >
                            {item.code}
                          </span>
                        )}
                        <span
                          className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white"
                          style={{
                            borderColor: 'var(--border-strong)',
                            backgroundColor: prio.bg,
                          }}
                        >
                          {prio.short}
                        </span>
                      </div>
                      <span
                        className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: 'var(--bg-surface-alt)',
                          color: st.color,
                        }}
                      >
                        {st.label}
                      </span>
                    </div>

                    <div className="my-3">
                      <Furniture3DThumb
                        modelId={item.model3d}
                        colors={item.model3dColors}
                        onColorsChange={(model3dColors) =>
                          onUpdate(item.id, { model3dColors })
                        }
                        size="banner"
                        title={item.title}
                      />
                    </div>

                    <h3 className="mt-2 font-display text-base font-bold leading-snug">
                      {item.title}
                    </h3>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      <span className="font-semibold">{item.brand}</span>
                      <span>•</span>
                      <StoreBadge store={item.store} size="xs" />
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: ROOM_BADGE_COLORS[item.room] }}
                        />
                        {item.room}
                      </span>
                      {(item.quantity ?? 1) > 1 && (
                        <>
                          <span>•</span>
                          <span className="font-bold">Qtd: {item.quantity}</span>
                        </>
                      )}
                    </div>

                    <div
                      className="mt-4 flex items-baseline justify-between rounded-xl border p-3"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--accent-tint-15)',
                      }}
                    >
                      <div>
                        <span className="block font-mono text-[10px] uppercase" style={{ color: 'var(--accent-green)' }}>
                          Valor PIX
                        </span>
                        <span className="font-mono text-lg font-bold tabular-nums" style={{ color: 'var(--accent-green)' }}>
                          {formatBRL(item.targetPrice ?? item.estimatedPrice)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block font-mono text-[10px] uppercase" style={{ color: 'var(--ink-muted)' }}>
                          Valor Total
                        </span>
                        <span className="font-mono text-sm font-bold tabular-nums">
                          {formatBRL(item.estimatedPrice)}
                        </span>
                      </div>
                    </div>

                    {item.notes && (
                      <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {item.notes}
                      </p>
                    )}
                  </div>

                  <div
                    className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3.5"
                    style={{ borderColor: 'var(--border-soft)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {item.status !== 'comprado' ? (
                        <button
                          type="button"
                          onClick={() => openBuyModal(item)}
                          className="retro-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold text-white"
                          style={{ backgroundColor: 'var(--accent-green)' }}
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          Comprar
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold" style={{ color: 'var(--accent-green)' }}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Adquirido
                        </span>
                      )}
                      {item.productUrl && (
                        <a
                          href={item.productUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold hover:opacity-80"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          Loja <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="cursor-pointer rounded-lg border p-1.5 hover:bg-black/5"
                        style={{ borderColor: 'var(--border-soft)' }}
                        aria-label="Editar desejo"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        className="cursor-pointer rounded-lg border p-1.5 hover:bg-red-500/10"
                        style={{ borderColor: 'var(--border-soft)', color: 'var(--accent-berry)' }}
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
        subtitle="Guarde código, link, marca, loja, valor PIX, valor total, modelo 3D e cores personalizadas"
        maxWidthClass="max-w-5xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!rooms.length && <div className="bg-[var(--bg-surface-alt)] rounded-xl border border-dashed p-4 text-sm"><p>Crie um c?modo antes de cadastrar este registro.</p><button type="button" className="retro-btn mt-3 rounded-lg px-3 py-2 font-bold" onClick={onManageRooms}>Cadastrar c?modo na dashboard</button></div>}
          <Model3DPicker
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
                Marca *
              </label>
              <input
                required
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
                <option value="aguardando_promo">Aguardando</option>
                <option value="pesquisando">Pesquisa</option>
                <option value="pronto">Pronto p/ Comprar</option>
                <option value="comprado">Comprado</option>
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
            {buyTarget.model3d && (
              <div className="flex items-center gap-3 rounded-xl border p-2.5" style={{ borderColor: 'var(--border-soft)', backgroundColor: 'var(--bg-surface-alt)' }}>
                <Furniture3DThumb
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
