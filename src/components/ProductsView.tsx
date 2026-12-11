import { ProductCollectionCard } from './ProductCollectionCard';
import { CurrencyInput } from './CurrencyInput';
import { PageHeader } from './PageHeader';
import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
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
import { AnimatedListItem, CountUp, SpotlightCard } from './reactbits';
import {
  formatBRL,
  formatDateBR,
  getWarrantyInfo,
  ROOM_BADGE_COLORS,
} from '../utils/format';
import { Modal } from './Modal';
import { ProductVisual } from './ProductVisual';
import { ProductVisualPicker } from './ProductVisualPicker';
import { StoreBadge } from './StoreBadge';
import { StoreSelect } from './StoreSelect';
import { StatusBadge } from './StatusBadge';
import { PRODUCT_STATUS_OPTIONS } from '../utils/status';
import { usePrivacy } from '../contexts/PrivacyContext';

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

// Product status badges are unified via StatusBadge & src/utils/status.ts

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
  const { mask } = usePrivacy();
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
      imageUrl: p.imageUrl,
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
    if (!form.name.trim()) return;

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
    <div className="collection-view products-view space-y-6">
      {/* Apple Large Header */}
      <PageHeader eyebrow="Seu lar, em detalhes" title="Produtos" subtitle="Tudo o que é seu. Organizado e cuidado.">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="wallet-workspace-tabs" role="tablist" aria-label="Modo de exibição">
            {([
              { id: 'cards', label: 'Galeria', icon: LayoutGrid },
              { id: 'table', label: 'Lista', icon: Table2 },
            ] as const).map((opt) => {
              const Icon = opt.icon;
              const active = viewMode === opt.id;
              return (
                <button key={opt.id} type="button" role="tab" aria-selected={active} onClick={() => setViewMode(opt.id)} data-active={active}>
                  {active && <motion.span layoutId="products-view-tab-indicator" className="wallet-tab-indicator" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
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
            Novo produto
          </button>
        </div>
      </PageHeader>

      {/* Apple Health-Style KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Patrimônio Catalogado
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--accent-tint-15)',
                color: 'var(--accent-primary)',
              }}
            >
              <Box className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] tabular-nums">
            <CountUp to={stats.totalValue} currency />
          </div>
          <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            {stats.totalCount} produto(s) registrado(s)
          </p>
        </SpotlightCard>

        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Garantias Ativas
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'rgba(52, 199, 89, 0.14)',
                color: 'var(--accent-green)',
              }}
            >
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>
          <div
            className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] tabular-nums"
            style={{ color: 'var(--accent-green)' }}
          >
            {stats.activeWarranties} / {stats.totalCount}
          </div>
          <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            Monitoramento automático pela data da compra
          </p>
        </SpotlightCard>

        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Em Entrega / Trânsito
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'rgba(255, 149, 0, 0.14)',
                color: 'var(--accent-amber)',
              }}
            >
              <Truck className="h-4 w-4" />
            </span>
          </div>
          <div
            className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] tabular-nums"
            style={{ color: stats.inDelivery > 0 ? 'var(--accent-amber)' : 'var(--ink-primary)' }}
          >
            {stats.inDelivery} {stats.inDelivery === 1 ? 'pedido' : 'pedidos'}
          </div>
          <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            Aguardando chegada na residência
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
            placeholder="Buscar por produto, marca, modelo, loja ou serial..."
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
        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="apple-select-pill w-full px-3.5 py-2.5 text-[12.5px] font-medium"
          >
            <option value="all">Todas categorias</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="apple-select-pill w-full px-3.5 py-2.5 text-[12.5px] font-medium"
          >
            <option value="all">Todos status</option>
            {PRODUCT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Apple Support Cards OR Apple Data Table */}
      {filtered.length === 0 ? (
        <SpotlightCard interactive={false} className="p-12 text-center">
          <div
            className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full"
            style={{ background: 'var(--accent-tint-10)', color: 'var(--accent-primary)' }}
          >
            <Box className="h-5 w-5" />
          </div>
          <h3 className="font-display text-lg font-semibold">Nenhum produto cadastrado</h3>
          <p className="mx-auto mt-1.5 max-w-md text-[13px]" style={{ color: 'var(--ink-secondary)' }}>
            Cadastre os produtos já adquiridos para acompanhar nota fiscal, link, marca, modelo e prazo de garantia — ou converta itens da Wishlist.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="btn-shimmer mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2.5 text-[13px] font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Cadastrar Produto
          </button>
        </SpotlightCard>
      ) : viewMode === 'cards' ? (
        <div className="wish-gallery">
          {filtered.map((prod, idx) => (
            <AnimatedListItem key={prod.id} index={idx}>
              <ProductCollectionCard product={prod} onEdit={() => openEdit(prod)} onDelete={() => onDelete(prod.id)} onUpdate={patch => onUpdate(prod.id, patch)} />
            </AnimatedListItem>
          ))}
        </div>
      ) : (
        <SpotlightCard interactive={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="apple-table">
              <thead>
                <tr>
                  <th>Produto / Modelo</th>
                  <th>Marca</th>
                  <th>Cômodo</th>
                  <th>Loja / Link</th>
                  <th>Garantia</th>
                  <th>Status</th>
                  <th className="text-right">Valor Pago</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((prod) => {
                  const warranty = getWarrantyInfo(prod.purchaseDate, prod.warrantyMonths);
                  return (
                    <tr key={prod.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <ProductVisual
                            imageUrl={prod.imageUrl}
                        modelId={prod.model3d}
                            colors={prod.model3dColors}
                            onColorsChange={(model3dColors) => onUpdate(prod.id, { model3dColors })}
                            size="sm"
                            title={prod.name}
                          />
                          <div>
                            <div className="font-semibold leading-snug">{prod.name}</div>
                            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                              {prod.model} {prod.serialNumber ? `· S/N ${prod.serialNumber}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="font-medium">{prod.brand}</td>
                      <td>
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
                          style={{ backgroundColor: 'var(--bg-surface-alt)' }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: ROOM_BADGE_COLORS[prod.room] || 'var(--accent-primary)' }}
                          />
                          {prod.room}
                        </span>
                      </td>
                      <td>
                        {prod.productUrl ? (
                          <a
                            href={prod.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-[12px] font-medium transition-opacity hover:opacity-75"
                            style={{ color: 'var(--accent-blue)' }}
                          >
                            <StoreBadge store={prod.store || 'Abrir'} size="xs" />
                            <ExternalLink className="h-3 w-3 opacity-75" />
                          </a>
                        ) : prod.store ? (
                          <StoreBadge store={prod.store} size="xs" />
                        ) : (
                          <span style={{ color: 'var(--ink-muted)' }}>—</span>
                        )}
                      </td>
                      <td
                        className="text-[12px] font-medium"
                        style={{ color: warranty.active ? 'var(--accent-green)' : 'var(--ink-muted)' }}
                      >
                        {warranty.label}
                      </td>
                      <td>
                        <StatusBadge status={prod.status} />
                      </td>
                      <td className="whitespace-nowrap text-right font-semibold tabular-nums">
                        {mask(formatBRL(prod.pricePaid))}
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEdit(prod)}
                            className="apple-icon-btn"
                            aria-label="Editar produto"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(prod.id)}
                            className="apple-icon-btn apple-icon-btn-danger"
                            aria-label="Excluir produto"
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
        title={editingId ? 'Editar produto' : 'Novo produto'}
        subtitle="Adicione uma foto e os detalhes da compra. Você pode completar o restante depois."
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
                Marca
              </label>
              <input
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
                {PRODUCT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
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

          <details><summary>Mais detalhes · modelo, loja e documentos</summary><div className="space-y-4">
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

          </div></details>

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
