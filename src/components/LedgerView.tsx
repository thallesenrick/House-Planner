import { CurrencyInput } from './CurrencyInput';
import { CategoryBadge } from './CategoryBadge';
import { StatusBadge } from './StatusBadge';
import { TRANSACTION_STATUS_OPTIONS } from '../utils/status';
import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Edit3,
  Filter,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Category, CustomStore, PaymentMethod, Room, Transaction } from '../types';
import { CATEGORIES } from '../data/seed';
import { BlurText, CountUp, SpotlightCard } from './reactbits';
import { exportTransactionsCSV, formatBRL, formatDateBR, ROOM_BADGE_COLORS } from '../utils/format';
import { Modal } from './Modal';
import { Furniture3DThumb, Model3DPicker } from './furniture3d';
import { StoreBadge } from './StoreBadge';
import { StoreSelect } from './StoreSelect';

interface LedgerViewProps {
  transactions: Transaction[];
  rooms: string[];
  onManageRooms: () => void;
  paymentMethods: string[];
  customStores: CustomStore[];
  onAddStore: (store: Omit<CustomStore, 'id'>) => CustomStore;
  onAdd: (tx: Omit<Transaction, 'id'>) => void;
  onUpdate: (id: string, patch: Partial<Transaction>) => void;
  onDelete: (id: string) => void;
  externalModalOpen?: boolean;
  onExternalModalClose?: () => void;
}

const emptyForm = (): Omit<Transaction, 'id'> => ({
  date: new Date().toISOString().slice(0, 10),
  title: '',
  type: 'expense',
  amount: 0,
  category: 'Mercado & Dispensa',
  room: '',
  paymentMethod: 'PIX',
  status: 'pago',
  brand: '',
  store: '',
  notes: '',
  model3d: undefined,
  model3dColors: undefined,
});

export const LedgerView: React.FC<LedgerViewProps> = ({
  transactions,
  rooms,
  onManageRooms,
  paymentMethods,
  customStores,
  onAddStore,
  onAdd,
  onUpdate,
  onDelete,
  externalModalOpen,
  onExternalModalClose,
}) => {
  const [invoiceFilter, setInvoiceFilter] = useState<string>(new Date().toLocaleDateString('sv-SE').slice(0,7));
  const invoiceMonths = [...new Set(transactions.map(tx => tx.invoiceMonth).filter((month): month is string => Boolean(month)))].sort();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [localModalOpen, setLocalModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Transaction, 'id'>>(emptyForm());

  const modalOpen = localModalOpen || Boolean(externalModalOpen);

  const closeModal = () => {
    setLocalModalOpen(false);
    setEditingId(null);
    setForm(emptyForm());
    onExternalModalClose?.();
  };

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm());
    setLocalModalOpen(true);
  };

  const openEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setForm({
      invoiceMonth: tx.invoiceMonth,
      date: tx.date,
      title: tx.title,
      type: tx.type,
      amount: tx.amount,
      category: tx.category,
      room: tx.room,
      paymentMethod: tx.paymentMethod,
      status: tx.status,
      brand: tx.brand || '',
      store: tx.store || '',
      notes: tx.notes || '',
      installmentRef: tx.installmentRef,
      model3d: tx.model3d,
      model3dColors: tx.model3dColors,
    });
    setLocalModalOpen(true);
  };

  const filtered = useMemo(() => {
    return [...transactions]
      .filter((t) => {
        if (invoiceFilter !== 'all' && (t.invoiceMonth ?? t.date.slice(0,7)) !== invoiceFilter) return false;
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (roomFilter !== 'all' && t.room !== roomFilter) return false;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const hay = `${t.title} ${t.brand || ''} ${t.store || ''} ${t.category} ${t.room} ${t.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, search, typeFilter, roomFilter, categoryFilter, statusFilter, invoiceFilter]);

  const summary = useMemo(() => {
    const expenses = filtered
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);
    const incomes = filtered
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);
    const pending = filtered
      .filter((t) => t.type === 'expense' && t.status !== 'pago')
      .reduce((acc, t) => acc + t.amount, 0);
    return { expenses, incomes, net: incomes - expenses, pending };
  }, [filtered]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || form.amount <= 0) return;
    if (editingId) {
      onUpdate(editingId, form);
    } else {
      onAdd(form);
    }
    closeModal();
  };

  const cycleStatus = (tx: Transaction) => {
    const order: Transaction['status'][] = ['pago', 'pendente', 'agendado'];
    const next = order[(order.indexOf(tx.status) + 1) % order.length];
    onUpdate(tx.id, { status: next });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            <BlurText text="Planilha & Histórico" />
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Todos os registros financeiros da casa com filtros instantâneos e exportação para CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportTransactionsCSV(filtered)}
            className="retro-btn inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent-tint-10)', color: 'var(--accent-primary)' }}
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={openNew}
            className="retro-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Plus className="h-4 w-4" />
            Novo Registro
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="invoice-month" className="text-xs font-semibold">Mês da fatura</label>
        <select id="invoice-month" className="retro-input rounded-xl px-3 py-2 text-sm" value={invoiceFilter} onChange={event => setInvoiceFilter(event.target.value)}>
          <option value="all">Todas as faturas</option>
          {[...new Set([...invoiceMonths, invoiceFilter === 'all' ? '' : invoiceFilter])].filter(Boolean).sort().map(month => <option key={month} value={month}>{month.slice(5,7) + '/' + month.slice(0,4)}</option>)}
        </select>
        <span className="text-xs" style={{color:'var(--ink-muted)'}}>Agrupado pelo vencimento da fatura; cada compra preserva sua data original.</span>
      </div>
      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpotlightCard className="p-4">
          <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
            Total Saídas (Filtro)
          </span>
          <div className="mt-1 font-mono text-2xl font-bold" style={{ color: 'var(--accent-primary)' }}>
            <CountUp to={summary.expenses} currency />
          </div>
          <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {filtered.filter((t) => t.type === 'expense').length} lançamentos
          </span>
        </SpotlightCard>

        <SpotlightCard className="p-4">
          <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
            Total Entradas / Aportes
          </span>
          <div className="mt-1 font-mono text-2xl font-bold" style={{ color: 'var(--accent-green)' }}>
            <CountUp to={summary.incomes} currency />
          </div>
          <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Saldo líquido: {formatBRL(summary.net)}
          </span>
        </SpotlightCard>

        <SpotlightCard className="p-4">
          <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
            Pendentes / Agendados
          </span>
          <div className="mt-1 font-mono text-2xl font-bold" style={{ color: 'var(--accent-amber)' }}>
            <CountUp to={summary.pending} currency />
          </div>
          <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Clique no status na linha para alternar
          </span>
        </SpotlightCard>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {(['Uber', 'Alimentação'] as const).map(category => {
          const expenses = transactions.filter(tx => tx.type === 'expense' && tx.category === category && !tx.installmentRef && (invoiceFilter === 'all' || (tx.invoiceMonth ?? tx.date.slice(0,7)) === invoiceFilter));
          const total = expenses.reduce((sum, tx) => sum + tx.amount, 0);
          return <SpotlightCard key={category} className="p-4">
            <button type="button" onClick={() => setCategoryFilter(category)} className="w-full cursor-pointer text-left" aria-label={'Filtrar gastos de ' + category}>
              <span className="font-mono text-[11px] uppercase" style={{color:'var(--ink-secondary)'}}>{category} · gasto na seleção</span>
              <div className="mt-1 font-mono text-2xl font-bold"><CountUp to={total} currency /></div>
              <span className="font-mono text-[11px]" style={{color:'var(--ink-muted)'}}>{expenses.length} compras sem parcelamento · inclui faturas pendentes</span>
            </button>
          </SpotlightCard>;
        })}
      </div>

      {/* Filter Bar */}
      <SpotlightCard interactive={false} className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--ink-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por item, loja, marca..."
              className="retro-input w-full rounded-xl py-2 pr-3 pl-9 text-xs"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'expense' | 'income')}
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Todos Tipos</option>
              <option value="expense">Apenas Saídas</option>
              <option value="income">Apenas Entradas</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Todos Cômodos</option>
              {rooms.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Todas Categorias</option>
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
              className="retro-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Todos Status</option>
              {TRANSACTION_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </SpotlightCard>

      {/* Spreadsheet Table */}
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
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Descrição / Marca</th>
                <th className="px-4 py-3">Cômodo</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Pagamento</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Valor</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-soft)' }}>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center font-mono" style={{ color: 'var(--ink-muted)' }}>
                    <Filter className="mx-auto mb-2 h-6 w-6 opacity-50" />
                    Nenhum registro encontrado para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className="transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                      {formatDateBR(tx.date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {tx.model3d ? (
                          <Furniture3DThumb
                            modelId={tx.model3d}
                            colors={tx.model3dColors}
                            onColorsChange={(model3dColors) =>
                              onUpdate(tx.id, { model3dColors })
                            }
                            size="xs"
                            title={tx.title}
                          />
                        ) : tx.type === 'income' ? (
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-green)' }} />
                        ) : (
                          <ArrowDownRight className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                        )}
                        <div>
                          <div className="font-semibold text-[13px]">{tx.title}</div>
                          {(tx.brand || tx.store || tx.notes) && (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                              {tx.store && <StoreBadge store={tx.store} size="xs" />}
                              {tx.brand && <span>· {tx.brand}</span>}
                              {tx.notes && <span>· {tx.notes}</span>}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: 'var(--bg-surface-alt)',
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: ROOM_BADGE_COLORS[tx.room] }}
                        />
                        {tx.room}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3" style={{ color: 'var(--ink-secondary)' }}>
                      <CategoryBadge category={tx.category} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px]">
                      {tx.paymentMethod}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge
                        status={tx.status}
                        onClick={() => cycleStatus(tx)}
                        title="Clique para alternar status"
                      />
                    </td>
                    <td
                      className="whitespace-nowrap px-4 py-3 text-right font-mono text-[13px] font-bold tabular-nums"
                      style={{
                        color: tx.type === 'income' ? 'var(--accent-green)' : 'var(--ink-primary)',
                      }}
                    >
                      {tx.type === 'income' ? '+' : '-'} {formatBRL(tx.amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(tx)}
                          aria-label="Editar"
                          className="rounded-lg border p-1.5 transition-colors hover:bg-black/5 cursor-pointer"
                          style={{ borderColor: 'var(--border-soft)' }}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx.id)}
                          aria-label="Excluir"
                          className="rounded-lg border p-1.5 transition-colors hover:bg-red-500/10 cursor-pointer"
                          style={{ borderColor: 'var(--border-soft)', color: 'var(--accent-berry)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SpotlightCard>

      {/* Add / Edit Transaction Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingId ? 'Editar Lançamento' : 'Novo Lançamento na Planilha'}
        subtitle="Registre uma despesa da casa, conta fixa ou aporte no orçamento"
        maxWidthClass="max-w-5xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!rooms.length && <div className="bg-[var(--bg-surface-alt)] rounded-xl border border-dashed p-4 text-sm"><p>Crie um c?modo antes de cadastrar este registro.</p><button type="button" className="retro-btn mt-3 rounded-lg px-3 py-2 font-bold" onClick={onManageRooms}>Cadastrar c?modo na dashboard</button></div>}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, type: 'expense' }))}
              className="retro-btn rounded-xl py-2.5 font-mono text-xs font-bold uppercase"
              style={{
                backgroundColor:
                  form.type === 'expense' ? 'var(--accent-primary)' : 'var(--bg-surface-alt)',
                color: form.type === 'expense' ? '#fff' : 'var(--ink-primary)',
              }}
            >
              Saída / Despesa
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, type: 'income' }))}
              className="retro-btn rounded-xl py-2.5 font-mono text-xs font-bold uppercase"
              style={{
                backgroundColor:
                  form.type === 'income' ? 'var(--accent-green)' : 'var(--bg-surface-alt)',
                color: form.type === 'income' ? '#fff' : 'var(--ink-primary)',
              }}
            >
              Entrada / Aporte
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Descrição *
              </label>
              <input
                required
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Ex: Conta de luz, Jogo de toalhas, Mercado..."
                className="retro-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Valor (R$) *
              </label>
              <CurrencyInput
                required
                min={0.01}
                value={form.amount}
                onValueChange={(value) => setForm((f) => ({ ...f, amount: value ?? 0 }))}
                placeholder="0,00"
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">Data</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
              />
            </div>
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
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as Transaction['status'] }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {TRANSACTION_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Marca (opcional)
              </label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                placeholder="Ex: Tramontina"
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Loja / Fornecedor
              </label>
              <StoreSelect
                value={form.store || ''}
                onChange={(store) => setForm((f) => ({ ...f, store }))}
                customStores={customStores}
                onAddStore={onAddStore}
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Observações
              </label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Detalhes extras..."
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          {form.type === 'expense' && (
            <Model3DPicker
              value={form.model3d || 'decoracao'}
              colors={form.model3dColors}
              onChange={(model3d) => setForm((f) => ({ ...f, model3d }))}
              onColorsChange={(model3dColors) => setForm((f) => ({ ...f, model3dColors }))}
              label="Modelo 3D do Item (Opcional)"
            />
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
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
              {editingId ? 'Atualizar Registro' : 'Salvar na Planilha'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
