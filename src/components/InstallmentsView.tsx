import { CurrencyInput } from './CurrencyInput';
import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  CreditCard,
  Edit3,
  ExternalLink,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Category, CustomStore, InstallmentPlan, PaymentMethod, Room } from '../types';
import { CATEGORIES } from '../data/seed';
import { AnimatedListItem, BlurText, CountUp, SpotlightCard } from './reactbits';
import { buildInstallmentForecast, formatBRL, getEndMonthLabel } from '../utils/format';
import { Modal } from './Modal';
import { Furniture3DThumb, Model3DPicker } from './furniture3d';
import { StoreBadge } from './StoreBadge';
import { StoreSelect } from './StoreSelect';

interface InstallmentsViewProps {
  installments: InstallmentPlan[];
  rooms: string[];
  onManageRooms: () => void;
  paymentMethods: string[];
  customStores: CustomStore[];
  onAddStore: (store: Omit<CustomStore, 'id'>) => CustomStore;
  onAdd: (plan: Omit<InstallmentPlan, 'id'>) => void;
  onUpdate: (id: string, patch: Partial<InstallmentPlan>) => void;
  onPayOne: (id: string) => void;
  onDelete: (id: string) => void;
}

const emptyPlan = (defaultCard = 'PIX'): Omit<InstallmentPlan, 'id'> => ({
  title: '',
  brand: '',
  store: '',
  productUrl: '',
  category: 'Eletrodomésticos',
  room: '',
  card: defaultCard,
  totalAmount: 0,
  totalInstallments: 6,
  paidInstallments: 0,
  startDate: new Date().toISOString().slice(0, 10),
  dueDay: 10,
  notes: '',
  model3d: 'decoracao',
  model3dColors: undefined,
});

export const InstallmentsView: React.FC<InstallmentsViewProps> = ({
  installments,
  rooms,
  onManageRooms,
  paymentMethods,
  customStores,
  onAddStore,
  onAdd,
  onUpdate,
  onPayOne,
  onDelete,
}) => {
  const [cardFilter, setCardFilter] = useState<string>('all');
  const [showCompleted, setShowCompleted] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<InstallmentPlan, 'id'>>(() =>
    emptyPlan(paymentMethods[paymentMethods.length - 1] || 'PIX')
  );

  const stats = useMemo(() => {
    const active = installments.filter((p) => p.paidInstallments < p.totalInstallments);
    const monthlyCommitment = active.reduce(
      (acc, p) => acc + p.totalAmount / p.totalInstallments,
      0
    );
    const remainingDebt = active.reduce(
      (acc, p) =>
        acc + (p.totalAmount / p.totalInstallments) * (p.totalInstallments - p.paidInstallments),
      0
    );
    const soonest = [...active].sort(
      (a, b) =>
        a.totalInstallments - a.paidInstallments - (b.totalInstallments - b.paidInstallments)
    )[0];

    return {
      activeCount: active.length,
      completedCount: installments.length - active.length,
      monthlyCommitment,
      remainingDebt,
      soonest,
    };
  }, [installments]);

  const forecast = useMemo(() => buildInstallmentForecast(installments, 8), [installments]);

  const filtered = useMemo(() => {
    return installments.filter((p) => {
      if (cardFilter !== 'all' && p.card !== cardFilter) return false;
      const done = p.paidInstallments >= p.totalInstallments;
      if (!showCompleted && done) return false;
      return true;
    });
  }, [installments, cardFilter, showCompleted]);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyPlan(paymentMethods[paymentMethods.length - 1] || 'PIX'));
    setModalOpen(true);
  };

  const openEdit = (plan: InstallmentPlan) => {
    setEditingId(plan.id);
    setForm({
      title: plan.title,
      brand: plan.brand,
      store: plan.store,
      productUrl: plan.productUrl || '',
      category: plan.category,
      room: plan.room,
      card: plan.card,
      totalAmount: plan.totalAmount,
      totalInstallments: plan.totalInstallments,
      paidInstallments: plan.paidInstallments,
      startDate: plan.startDate,
      dueDay: plan.dueDay,
      notes: plan.notes || '',
      model3d: plan.model3d || 'decoracao',
      model3dColors: plan.model3dColors,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || form.totalAmount <= 0 || form.totalInstallments < 1) return;
    const safePaid = Math.min(form.paidInstallments, form.totalInstallments);
    if (editingId) {
      onUpdate(editingId, { ...form, paidInstallments: safePaid });
    } else {
      onAdd({ ...form, paidInstallments: safePaid });
    }
    setModalOpen(false);
  };

  const previewInstallmentValue =
    form.totalInstallments > 0 ? form.totalAmount / form.totalInstallments : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            <BlurText text="Parcelamentos & Faturas" />
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Acompanhe tudo que você está parcelando para a casa, dê baixa nas parcelas e veja o impacto nos próximos meses.
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="retro-btn inline-flex items-center gap-2 self-start rounded-full px-5 py-2.5 text-xs font-bold text-white md:self-auto"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <Plus className="h-4 w-4" />
          Novo Parcelamento
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Parcela Mensal Atual
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold" style={{ color: 'var(--accent-primary)' }}>
            <CountUp to={stats.monthlyCommitment} currency />
          </div>
          <p className="mt-1 font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {stats.activeCount} ativo(s) · {stats.completedCount} quitado(s)
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Saldo Total Restante
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <CreditCard className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold">
            <CountUp to={stats.remainingDebt} currency />
          </div>
          <p className="mt-1 font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Soma de todas as parcelas futuras a vencer
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Próxima Quitação
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <CalendarCheck2 className="h-4 w-4" />
            </span>
          </div>
          {stats.soonest ? (
            <>
              <div className="mt-2 truncate font-display text-lg font-bold">
                {stats.soonest.title}
              </div>
              <p className="mt-1 font-mono text-xs" style={{ color: 'var(--accent-green)' }}>
                Faltam {stats.soonest.totalInstallments - stats.soonest.paidInstallments} parcela(s) · Libera{' '}
                {formatBRL(stats.soonest.totalAmount / stats.soonest.totalInstallments)}/mês
              </p>
            </>
          ) : (
            <div className="mt-2 font-mono text-sm" style={{ color: 'var(--accent-green)' }}>
              Tudo quitado! 🎉
            </div>
          )}
        </SpotlightCard>
      </div>

      {/* 8-Month Forecast Bar Chart */}
      <SpotlightCard interactive={false} className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold">Calendário de Faturas Futuras (8 Meses)</h2>
            <p className="font-mono text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Projeção automática baseada nas parcelas restantes de cada compra
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cardFilter}
              onChange={(e) => setCardFilter(e.target.value)}
              className="retro-input rounded-xl px-3 py-1.5 text-xs"
            >
              <option value="all">Todos os Meios</option>
              {paymentMethods.map((pm) => (
                <option key={pm} value={pm}>{pm}</option>
              ))}
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] px-3 py-1.5 font-mono text-[11px]"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface-alt)' }}
            >
              <input
                type="checkbox"
                checked={showCompleted}
                onChange={(e) => setShowCompleted(e.target.checked)}
                className="accent-[var(--accent-primary)]"
              />
              Mostrar quitados
            </label>
          </div>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={forecast} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: 'var(--ink-secondary)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: 'var(--border-strong)' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `R$${v}`}
                tick={{ fill: 'var(--ink-secondary)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip
                formatter={(value: number) => [formatBRL(value), 'Parcelas']}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface-solid)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: '14px',
                  boxShadow: '0 14px 34px -10px rgba(15, 23, 42, 0.22)',
                  fontFamily: 'JetBrains Mono',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="total"
                fill="var(--accent-primary)"
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={1}
                radius={[10, 10, 4, 4]}
                maxBarSize={46}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SpotlightCard>

      {/* Installment Cards Grid */}
      {filtered.length === 0 ? (
        <SpotlightCard interactive={false} className="p-10 text-center">
          <Layers className="mx-auto mb-2.5 h-8 w-8 opacity-50" style={{ color: 'var(--accent-primary)' }} />
          <h3 className="font-display text-base font-bold">Nenhum parcelamento cadastrado</h3>
          <p className="mx-auto mt-1 max-w-md font-mono text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Adicione suas compras parceladas aqui ou clique em &ldquo;Comprar&rdquo; na Wishlist para parcelar automaticamente.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="retro-btn mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-mono text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Plus className="h-3.5 w-3.5" />
            Cadastrar Primeiro Parcelamento
          </button>
        </SpotlightCard>
      ) : (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.map((plan, idx) => {
          const perMonth = plan.totalAmount / plan.totalInstallments;
          const remaining = plan.totalInstallments - plan.paidInstallments;
          const remainingVal = perMonth * remaining;
          const isCompleted = remaining <= 0;
          const progressPct = (plan.paidInstallments / plan.totalInstallments) * 100;

          return (
            <AnimatedListItem key={plan.id} index={idx}>
              <SpotlightCard className="flex h-full flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <Furniture3DThumb
                        modelId={plan.model3d}
                        colors={plan.model3dColors}
                        onColorsChange={(model3dColors) =>
                          onUpdate(plan.id, { model3dColors })
                        }
                        size="md"
                        title={plan.title}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                            style={{
                              borderColor: 'var(--border-strong)',
                              backgroundColor: isCompleted
                                ? 'var(--accent-green)'
                                : 'var(--bg-surface-alt)',
                              color: isCompleted ? '#fff' : 'var(--ink-primary)',
                            }}
                          >
                            {isCompleted ? 'QUITADO' : `${plan.paidInstallments}/${plan.totalInstallments} PAGAS`}
                          </span>
                          <span className="font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                            {plan.card} · Dia {plan.dueDay}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-lg font-bold leading-snug">
                          {plan.title}
                        </h3>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-xs" style={{ color: 'var(--ink-secondary)' }}>
                          <span>{plan.brand}</span>
                          {plan.store && (
                            <>
                              <span>·</span>
                              <StoreBadge store={plan.store} size="xs" />
                            </>
                          )}
                          <span>·</span>
                          <span>{plan.room}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono text-lg font-bold tabular-nums" style={{ color: 'var(--accent-primary)' }}>
                        {formatBRL(perMonth)}
                        <span className="text-[11px] font-normal" style={{ color: 'var(--ink-muted)' }}>
                          /mês
                        </span>
                      </div>
                      <div className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                        Total: {formatBRL(plan.totalAmount)}
                      </div>
                    </div>
                  </div>

                  {/* Retro LED Segmented Bar */}
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      <span>
                        {isCompleted
                          ? 'Todas as parcelas concluídas'
                          : `Faltam ${remaining}x (${formatBRL(remainingVal)})`}
                      </span>
                      <span>Fim: {getEndMonthLabel(plan.startDate, plan.totalInstallments).toUpperCase()}</span>
                    </div>
                    {plan.totalInstallments <= 14 ? (
                      <div className="flex gap-1">
                        {Array.from({ length: plan.totalInstallments }).map((_, i) => (
                          <div
                            key={i}
                            className="h-3 flex-1 rounded-[3px] border transition-colors"
                            style={{
                              borderColor: 'var(--border-strong)',
                              backgroundColor:
                                i < plan.paidInstallments
                                  ? 'var(--accent-green)'
                                  : 'var(--bg-surface-alt)',
                            }}
                          />
                        ))}
                      </div>
                    ) : (
                      <div
                        className="h-3 w-full overflow-hidden rounded-md border"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: 'var(--bg-surface-alt)',
                        }}
                      >
                        <div
                          className="h-full"
                          style={{
                            width: `${progressPct}%`,
                            backgroundColor: 'var(--accent-green)',
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {plan.notes && (
                    <p
                      className="mt-3 rounded-lg border px-3 py-2 text-xs"
                      style={{
                        borderColor: 'var(--border-soft)',
                        backgroundColor: 'var(--bg-surface-alt)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {plan.notes}
                    </p>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div
                  className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3.5"
                  style={{ borderColor: 'var(--border-soft)' }}
                >
                  <div className="flex items-center gap-2">
                    {!isCompleted && (
                      <button
                        type="button"
                        onClick={() => onPayOne(plan.id)}
                        className="retro-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold text-white"
                        style={{ backgroundColor: 'var(--accent-green)' }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Pagar Parcela ({plan.paidInstallments + 1}/{plan.totalInstallments})
                      </button>
                    )}
                    {plan.productUrl && (
                      <a
                        href={plan.productUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold hover:opacity-80"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        Link <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(plan)}
                      className="rounded-lg border p-1.5 hover:bg-black/5 cursor-pointer"
                      style={{ borderColor: 'var(--border-soft)' }}
                      aria-label="Editar parcelamento"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(plan.id)}
                      className="rounded-lg border p-1.5 hover:bg-red-500/10 cursor-pointer"
                      style={{ borderColor: 'var(--border-soft)', color: 'var(--accent-berry)' }}
                      aria-label="Excluir parcelamento"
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

      {/* Add / Edit Installment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Editar Parcelamento' : 'Cadastrar Compra Parcelada'}
        subtitle="Escolha o modelo 3D, personalize cores, calcule a parcela mensal e acompanhe a quitação"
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Produto / Compra *
              </label>
              <input
                required
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Ex: Máquina Lava e Seca 11kg"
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
                placeholder="Ex: Samsung, LG, Brastemp..."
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Valor Total (R$) *
              </label>
              <CurrencyInput
                required
                min={1}
                value={form.totalAmount}
                onValueChange={(value) =>
                  setForm((f) => ({ ...f, totalAmount: value ?? 0 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Nº Parcelas *
              </label>
              <input
                required
                type="number"
                min="1"
                max="48"
                value={form.totalInstallments}
                onChange={(e) =>
                  setForm((f) => ({ ...f, totalInstallments: parseInt(e.target.value) || 1 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Já Pagas
              </label>
              <input
                type="number"
                min="0"
                max={form.totalInstallments}
                value={form.paidInstallments}
                onChange={(e) =>
                  setForm((f) => ({ ...f, paidInstallments: parseInt(e.target.value) || 0 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          {/* Live Calculation Strip */}
          <div
            className="flex items-center justify-between rounded-xl border-[1.5px] px-4 py-2.5 font-mono text-xs"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface-alt)',
            }}
          >
            <span>Valor calculado da parcela mensal:</span>
            <strong className="text-sm" style={{ color: 'var(--accent-primary)' }}>
              {form.totalInstallments}x de {formatBRL(previewInstallmentValue)}
            </strong>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Cartão / Método
              </label>
              <select
                value={form.card}
                onChange={(e) =>
                  setForm((f) => ({ ...f, card: e.target.value as PaymentMethod }))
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
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value as Category }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Data da 1ª Parcela
              </label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Dia de Vencimento
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={form.dueDay}
                onChange={(e) =>
                  setForm((f) => ({ ...f, dueDay: parseInt(e.target.value) || 10 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
              Observações
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Detalhes da garantia, voltagem, cor..."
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
              {editingId ? 'Salvar Alterações' : 'Adicionar Parcelamento'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
