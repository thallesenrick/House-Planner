import { CurrencyInput } from './CurrencyInput';
import React, { useMemo, useState } from 'react';
import {
  Box,
  Edit3,
  ExternalLink,
  FileText,
  LayoutGrid,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Table2,
  Trash2,
  Truck,
} from 'lucide-react';
import { Category, CustomStore, HomeProduct, PaymentMethod, ProductStatus, Room } from '../types';
import { CATEGORIES } from '../data/seed';
import { AnimatedListItem, BlurText, CountUp, SpotlightCard } from './reactbits';
import {
  formatBRL,
  formatDateBR,
  getWarrantyInfo,
  ROOM_BADGE_COLORS,
} from '../utils/format';
import { Modal } from './Modal';
import { Furniture3DThumb, Model3DPicker } from './furniture3d';
import { StoreBadge } from './StoreBadge';
import { StoreSelect } from './StoreSelect';

interface ProductsViewProps {
  products: HomeProduct[];
  rooms: string[];
  onManageRooms: () => void;
  paymentMethods: string[];
  customStores: CustomStore[];
  onAddStore: (store: Omit<CustomStore, 'id'>) => CustomStore;
  onAdd: (
    product: Omit<HomeProduct, 'id'>,
    syncOptions?: { createLedgerEntry?: boolean; createInstallmentPlan?: boolean }
  ) => void;
  onUpdate: (id: string, patch: Partial<HomeProduct>) => void;
  onDelete: (id: string) => void;
}

const emptyProduct = (defaultMethod = 'PIX'): Omit<HomeProduct, 'id'> => ({
  name: '',
  brand: '',
  model: '',
  store: '',
  productUrl: '',
  invoiceUrl: '',
  category: 'Eletrodomésticos',
  room: '',
  pricePaid: 0,
  purchaseDate: new Date().toISOString().slice(0, 10),
  warrantyMonths: 12,
  paymentMethod: defaultMethod,
  installments: 1,
  status: 'em_uso',
  rating: 5,
  serialNumber: '',
  notes: '',
  model3d: 'decoracao',
  model3dColors: undefined,
});

const STATUS_BADGE: Record<ProductStatus, { label: string; color: string }> = {
  em_uso: { label: 'Em uso', color: '#2b6e52' },
  em_entrega: { label: 'Em entrega', color: '#d4941e' },
  manutencao: { label: 'Manutenção', color: '#e05a2b' },
  guardado: { label: 'Guardado', color: '#2c5aa0' },
  vendido: { label: 'Vendido', color: '#575248' },
};

export const ProductsView: React.FC<ProductsViewProps> = ({
  products,
  rooms,
  onManageRooms,
  paymentMethods,
  customStores,
  onAddStore,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<HomeProduct, 'id'>>(() =>
    emptyProduct(paymentMethods[0] || 'PIX')
  );
  const [syncFinance, setSyncFinance] = useState(true);

  const stats = useMemo(() => {
    const totalValue = products.reduce((acc, p) => acc + p.pricePaid, 0);
    const activeWarranties = products.filter(
      (p) => getWarrantyInfo(p.purchaseDate, p.warrantyMonths).active
    ).length;
    const inDelivery = products.filter((p) => p.status === 'em_entrega').length;
    return {
      totalCount: products.length,
      totalValue,
      activeWarranties,
      inDelivery,
    };
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (roomFilter !== 'all' && p.room !== roomFilter) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${p.name} ${p.brand} ${p.model} ${p.store} ${p.serialNumber || ''} ${p.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, roomFilter, categoryFilter, statusFilter]);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyProduct(paymentMethods[0] || 'PIX'));
    setSyncFinance(true);
    setModalOpen(true);
  };

  const openEdit = (p: HomeProduct) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      brand: p.brand,
      model: p.model,
      store: p.store,
      productUrl: p.productUrl,
      invoiceUrl: p.invoiceUrl || '',
      category: p.category,
      room: p.room,
      pricePaid: p.pricePaid,
      purchaseDate: p.purchaseDate,
      warrantyMonths: p.warrantyMonths,
      paymentMethod: p.paymentMethod,
      installments: p.installments || 1,
      status: p.status,
      rating: p.rating,
      serialNumber: p.serialNumber || '',
      notes: p.notes || '',
      model3d: p.model3d || 'decoracao',
      model3dColors: p.model3dColors,
    });
    setSyncFinance(false);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.brand.trim()) return;

    if (editingId) {
      onUpdate(editingId, form);
    } else {
      const isParcelado = (form.installments || 1) > 1;
      onAdd(form, {
        createLedgerEntry: syncFinance && !isParcelado,
        createInstallmentPlan: syncFinance && isParcelado,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            <BlurText text="Gerência de Produtos" />
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Cadastro completo dos bens da casa com link do produto, marca, modelo, número de série, nota fiscal e garantia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="glass-pill inline-flex rounded-full p-1">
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
          </div>

          <button
            type="button"
            onClick={openNew}
            className="retro-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Plus className="h-4 w-4" />
            Cadastrar Produto
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Patrimônio Catalogado
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <Box className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold">
            <CountUp to={stats.totalValue} currency />
          </div>
          <p className="mt-1 font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {stats.totalCount} produto(s) registrado(s)
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Garantias Ativas
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold" style={{ color: 'var(--accent-green)' }}>
            {stats.activeWarranties} / {stats.totalCount}
          </div>
          <p className="mt-1 font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Monitoramento automático pela data da compra
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Em Entrega / Trânsito
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <Truck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold" style={{ color: 'var(--accent-amber)' }}>
            {stats.inDelivery} {stats.inDelivery === 1 ? 'pedido' : 'pedidos'}
          </div>
          <p className="mt-1 font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Aguardando chegada na residência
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
              placeholder="Buscar por produto, marca, modelo, loja, serial..."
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
          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Todas Categorias</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Todos Status</option>
              <option value="em_uso">Em uso</option>
              <option value="em_entrega">Em entrega</option>
              <option value="manutencao">Manutenção</option>
              <option value="guardado">Guardado</option>
              <option value="vendido">Vendido</option>
            </select>
          </div>
        </div>
      </SpotlightCard>

      {/* Cards OR Table */}
      {filtered.length === 0 ? (
        <SpotlightCard interactive={false} className="p-10 text-center">
          <Box className="mx-auto mb-2.5 h-8 w-8 opacity-50" style={{ color: 'var(--accent-primary)' }} />
          <h3 className="font-display text-base font-bold">Nenhum produto comprado cadastrado ainda</h3>
          <p className="mx-auto mt-1 max-w-md font-mono text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Cadastre os produtos que você já comprou para acompanhar nota fiscal, link, marca, modelo e prazo de garantia — ou converta itens da Wishlist.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="retro-btn mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-mono text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Plus className="h-3.5 w-3.5" />
            Cadastrar Produto
          </button>
        </SpotlightCard>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((prod, idx) => {
            const warranty = getWarrantyInfo(prod.purchaseDate, prod.warrantyMonths);
            const st = STATUS_BADGE[prod.status];
            return (
              <AnimatedListItem key={prod.id} index={idx}>
                <SpotlightCard className="flex h-full flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: 'var(--bg-surface-alt)',
                        }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: ROOM_BADGE_COLORS[prod.room] }}
                        />
                        {prod.room}
                      </span>
                      <span
                        className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: st.color,
                        }}
                      >
                        {st.label}
                      </span>
                    </div>

                    <div className="mt-3">
                      <Furniture3DThumb
                        modelId={prod.model3d}
                        colors={prod.model3dColors}
                        onColorsChange={(model3dColors) =>
                          onUpdate(prod.id, { model3dColors })
                        }
                        size="banner"
                        title={prod.name}
                      />
                    </div>

                    <h3 className="mt-3 font-display text-lg font-bold leading-snug">
                      {prod.name}
                    </h3>
                    <p className="mt-0.5 font-mono text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      <strong className="text-[var(--ink-primary)]">{prod.brand}</strong>
                      {prod.model ? ` · ${prod.model}` : ''}
                    </p>

                    {/* Spec Box */}
                    <div
                      className="mt-3.5 grid grid-cols-2 gap-2 rounded-xl border p-3 font-mono text-[11px]"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--accent-tint-15)',
                      }}
                    >
                      <div>
                        <span className="block text-[10px] uppercase" style={{ color: 'var(--ink-muted)' }}>
                          Valor Pago
                        </span>
                        <span className="text-sm font-bold tabular-nums">
                          {formatBRL(prod.pricePaid)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase" style={{ color: 'var(--ink-muted)' }}>
                          Compra / Loja
                        </span>
                        <span className="truncate block font-semibold">
                          {formatDateBR(prod.purchaseDate)}
                        </span>
                        <div className="mt-0.5 text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                          <StoreBadge store={prod.store} size="xs" />
                        </div>
                      </div>
                      <div className="col-span-2 border-t pt-2" style={{ borderColor: 'var(--border-soft)' }}>
                        <div className="flex items-center justify-between">
                          <span
                            className="inline-flex items-center gap-1 font-semibold"
                            style={{
                              color: warranty.active ? 'var(--accent-green)' : 'var(--ink-muted)',
                            }}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {warranty.label}
                          </span>
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className="h-3 w-3"
                                fill={s <= prod.rating ? '#d4941e' : 'none'}
                                stroke={s <= prod.rating ? '#d4941e' : 'var(--ink-muted)'}
                              />
                            ))}
                          </div>
                        </div>
                        {prod.serialNumber && (
                          <div className="mt-1 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                            S/N: {prod.serialNumber}
                          </div>
                        )}
                      </div>
                    </div>

                    {prod.notes && (
                      <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {prod.notes}
                      </p>
                    )}
                  </div>

                  {/* Footer links & actions */}
                  <div
                    className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3.5"
                    style={{ borderColor: 'var(--border-soft)' }}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {prod.productUrl && (
                        <a
                          href={prod.productUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold hover:opacity-80"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          Produto <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {prod.invoiceUrl && (
                        <a
                          href={prod.invoiceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold hover:opacity-80"
                          style={{ borderColor: 'var(--border-soft)' }}
                        >
                          <FileText className="h-3 w-3" /> NF-e
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(prod)}
                        className="rounded-lg border p-1.5 hover:bg-black/5 cursor-pointer"
                        style={{ borderColor: 'var(--border-soft)' }}
                        aria-label="Editar produto"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(prod.id)}
                        className="rounded-lg border p-1.5 hover:bg-red-500/10 cursor-pointer"
                        style={{ borderColor: 'var(--border-soft)', color: 'var(--accent-berry)' }}
                        aria-label="Excluir produto"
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
      ) : (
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
                  <th className="px-4 py-3">Produto / Modelo</th>
                  <th className="px-4 py-3">Marca</th>
                  <th className="px-4 py-3">Cômodo</th>
                  <th className="px-4 py-3">Loja / Link</th>
                  <th className="px-4 py-3">Garantia</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Valor Pago</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-soft)' }}>
                {filtered.map((prod) => {
                  const warranty = getWarrantyInfo(prod.purchaseDate, prod.warrantyMonths);
                  const st = STATUS_BADGE[prod.status];
                  return (
                    <tr key={prod.id} className="hover:bg-black/[0.03] dark:hover:bg-white/[0.03]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Furniture3DThumb
                            modelId={prod.model3d}
                            colors={prod.model3dColors}
                            onColorsChange={(model3dColors) =>
                              onUpdate(prod.id, { model3dColors })
                            }
                            size="sm"
                            title={prod.name}
                          />
                          <div>
                            <div className="font-semibold text-[13px]">{prod.name}</div>
                            <div className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                              {prod.model} {prod.serialNumber ? `· S/N ${prod.serialNumber}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold">{prod.brand}</td>
                      <td className="px-4 py-3 font-mono text-[11px]">{prod.room}</td>
                      <td className="px-4 py-3">
                        {prod.productUrl ? (
                          <a
                            href={prod.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 font-mono text-[11px] underline"
                            style={{ color: 'var(--accent-blue)' }}
                          >
                            <StoreBadge store={prod.store || 'Abrir'} size="xs" />
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : prod.store ? (
                          <StoreBadge store={prod.store} size="xs" />
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-3 font-mono text-[11px]"
                        style={{ color: warranty.active ? 'var(--accent-green)' : 'var(--ink-muted)' }}
                      >
                        {warranty.label}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white"
                          style={{ backgroundColor: st.color }}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {formatBRL(prod.pricePaid)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(prod)}
                            className="rounded-lg border p-1.5 cursor-pointer"
                            style={{ borderColor: 'var(--border-soft)' }}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(prod.id)}
                            className="rounded-lg border p-1.5 cursor-pointer"
                            style={{ borderColor: 'var(--border-soft)', color: 'var(--accent-berry)' }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SpotlightCard>
      )}

      {/* Full Product Form Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Editar Ficha de Produto' : 'Cadastrar Novo Produto da Casa'}
        subtitle="Ficha completa com modelo 3D, cores personalizadas, marca, modelo, links, garantia, pagamento e avaliação"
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Nome do Produto *
              </label>
              <input
                required
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Ex: Geladeira Frost Free Inverse 425L"
                className="retro-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Marca *
              </label>
              <input
                required
                type="text"
                value={form.brand}
                onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                placeholder="Ex: Brastemp, Oster, LG..."
                className="retro-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Modelo / SKU
              </label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                placeholder="Ex: BRE57AK 127V"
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
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Número de Série (S/N)
              </label>
              <input
                type="text"
                value={form.serialNumber}
                onChange={(e) => setForm((f) => ({ ...f, serialNumber: e.target.value }))}
                placeholder="Opcional"
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Link do Produto (URL)
              </label>
              <input
                type="url"
                value={form.productUrl}
                onChange={(e) => setForm((f) => ({ ...f, productUrl: e.target.value }))}
                placeholder="https://loja.com.br/produto..."
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Link da Nota Fiscal / Manual (URL)
              </label>
              <input
                type="url"
                value={form.invoiceUrl}
                onChange={(e) => setForm((f) => ({ ...f, invoiceUrl: e.target.value }))}
                placeholder="https://drive.google.com/..."
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Cômodo
              </label>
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
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Categoria
              </label>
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
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as ProductStatus }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="em_uso">Em uso</option>
                <option value="em_entrega">Em entrega</option>
                <option value="manutencao">Manutenção</option>
                <option value="guardado">Guardado</option>
                <option value="vendido">Vendido</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Valor Pago (R$)
              </label>
              <CurrencyInput
                min={0}
                value={form.pricePaid}
                onValueChange={(value) =>
                  setForm((f) => ({ ...f, pricePaid: value ?? 0 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Data Compra
              </label>
              <input
                type="date"
                value={form.purchaseDate}
                onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))}
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Garantia (Meses)
              </label>
              <input
                type="number"
                min="0"
                max="120"
                value={form.warrantyMonths}
                onChange={(e) =>
                  setForm((f) => ({ ...f, warrantyMonths: parseInt(e.target.value) || 0 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Parcelas
              </label>
              <input
                type="number"
                min="1"
                max="36"
                value={form.installments || 1}
                onChange={(e) =>
                  setForm((f) => ({ ...f, installments: parseInt(e.target.value) || 1 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Forma de Pagamento
              </label>
              <select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm((f) => ({ ...f, paymentMethod: e.target.value as PaymentMethod }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {paymentMethods.map((pm) => (
                  <option key={pm} value={pm}>{pm}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Avaliação do Produto
              </label>
              <div className="flex items-center gap-1.5 pt-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, rating: star }))}
                    className="cursor-pointer rounded-md p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className="h-5 w-5"
                      fill={star <= form.rating ? '#d4941e' : 'none'}
                      stroke={star <= form.rating ? '#d4941e' : 'var(--ink-muted)'}
                    />
                  </button>
                ))}
                <span className="ml-2 font-mono text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {form.rating}/5
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
              Notas Técnicas & Observações
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Voltagem, cuidados de manutenção, peças compatíveis, onde guardou a nota..."
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          {!editingId && (
            <label
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] p-3 text-xs font-medium"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface-alt)',
              }}
            >
              <input
                type="checkbox"
                checked={syncFinance}
                onChange={(e) => setSyncFinance(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              <span>
                {(form.installments || 1) > 1
                  ? `Criar automaticamente parcelamento de ${form.installments}x em Parcelamentos`
                  : 'Lançar automaticamente esta compra na Planilha / Histórico'}
              </span>
            </label>
          )}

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
              {editingId ? 'Salvar Ficha' : 'Cadastrar Produto'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
