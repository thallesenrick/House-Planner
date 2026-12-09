import type {
  CardStatement,
  HouseBill,
  ProductStatus,
  Transaction,
  WishlistStatus,
} from '../types';

export type StatusTone = 'success' | 'warning' | 'info' | 'danger' | 'teal' | 'orange' | 'neutral';

export type SystemStatusKey =
  // Pagamentos & Contas (Livro Caixa, Faturas, Contas de Casa, Vencimentos)
  | 'pago'
  | 'pendente'
  | 'agendado'
  | 'paid'
  | 'partial'
  | 'open'
  | 'pending'
  | 'overdue'
  | 'unbilled'
  | 'empty'
  // Parcelamentos
  | 'quitado'
  | 'em_pagamento'
  | 'a_iniciar'
  // Wishlist
  | WishlistStatus
  // Produtos / Inventário
  | ProductStatus;

export interface StatusMeta {
  label: string;
  shortLabel: string;
  tone: StatusTone;
  color: string;
}

export const TONE_COLORS: Record<StatusTone, string> = {
  success: '#16A34A',
  warning: '#D97706',
  info: '#2563EB',
  danger: '#DC2626',
  teal: '#0D9488',
  orange: '#EA580C',
  neutral: '#64748B',
};

const def = (label: string, tone: StatusTone, shortLabel?: string): StatusMeta => ({
  label,
  shortLabel: shortLabel ?? label,
  tone,
  color: TONE_COLORS[tone],
});

/**
 * Single source of truth for all status labels and semantic colors across CASA.OS.
 * - Verde (success): Pago, Quitado, Comprado, Em uso
 * - Âmbar (warning): Aguardando pagamento, Aguardando oferta, Aguardando entrega, Pago parcial
 * - Azul (info): Agendado, Em pagamento, Pesquisando, Guardado
 * - Turquesa (teal): Pronto p/ comprar
 * - Laranja (orange): Em manutenção
 * - Vermelho (danger): Vencido
 * - Cinza (neutral): A lançar, Sem fatura, Vendido
 */
export const STATUS_REGISTRY: Record<SystemStatusKey, StatusMeta> = {
  // Financeiro / Pagamentos
  pago: def('Pago', 'success'),
  paid: def('Pago', 'success'),
  partial: def('Pago parcial', 'warning', 'Parcial'),
  pendente: def('Aguardando pagamento', 'warning', 'Aguardando'),
  pending: def('Aguardando pagamento', 'warning', 'Aguardando'),
  open: def('Aguardando pagamento', 'warning', 'Aguardando'),
  agendado: def('Agendado', 'info'),
  overdue: def('Vencido', 'danger'),
  unbilled: def('A lançar', 'neutral'),
  empty: def('Sem fatura', 'neutral'),

  // Parcelamentos
  quitado: def('Quitado', 'success'),
  em_pagamento: def('Em pagamento', 'info'),
  a_iniciar: def('Agendado', 'info'),

  // Wishlist
  pesquisando: def('Pesquisando', 'info'),
  aguardando_promo: def('Aguardando oferta', 'warning', 'Aguardando'),
  pronto: def('Pronto p/ comprar', 'teal', 'Pronto'),
  comprado: def('Comprado', 'success'),

  // Produtos / Inventário
  em_uso: def('Em uso', 'success'),
  em_entrega: def('Aguardando entrega', 'warning', 'Em entrega'),
  manutencao: def('Em manutenção', 'orange', 'Manutenção'),
  guardado: def('Guardado', 'info'),
  vendido: def('Vendido', 'neutral'),
};

export function getStatusMeta(status: SystemStatusKey): StatusMeta {
  return STATUS_REGISTRY[status] ?? def(String(status), 'neutral');
}

export const TRANSACTION_STATUS_OPTIONS: { value: Transaction['status']; label: string }[] = [
  { value: 'pago', label: STATUS_REGISTRY.pago.label },
  { value: 'pendente', label: STATUS_REGISTRY.pendente.label },
  { value: 'agendado', label: STATUS_REGISTRY.agendado.label },
];

export const BILL_STATUS_OPTIONS: { value: HouseBill['status']; label: string }[] = [
  { value: 'pending', label: STATUS_REGISTRY.pending.label },
  { value: 'paid', label: STATUS_REGISTRY.paid.label },
];

export const WISHLIST_STATUS_OPTIONS: { value: WishlistStatus; label: string }[] = [
  { value: 'aguardando_promo', label: STATUS_REGISTRY.aguardando_promo.label },
  { value: 'pesquisando', label: STATUS_REGISTRY.pesquisando.label },
  { value: 'pronto', label: STATUS_REGISTRY.pronto.label },
  { value: 'comprado', label: STATUS_REGISTRY.comprado.label },
];

export const PRODUCT_STATUS_OPTIONS: { value: ProductStatus; label: string }[] = [
  { value: 'em_uso', label: STATUS_REGISTRY.em_uso.label },
  { value: 'em_entrega', label: STATUS_REGISTRY.em_entrega.label },
  { value: 'manutencao', label: STATUS_REGISTRY.manutencao.label },
  { value: 'guardado', label: STATUS_REGISTRY.guardado.label },
  { value: 'vendido', label: STATUS_REGISTRY.vendido.label },
];

export function resolveStatementStatus(status?: CardStatement['status']): SystemStatusKey {
  if (!status) return 'empty';
  return status;
}

export function resolveBillStatus(bill: Pick<HouseBill, 'status' | 'dueDate'>, todayIso?: string): SystemStatusKey {
  if (bill.status === 'paid') return 'paid';
  const today = todayIso ?? new Date().toLocaleDateString('sv-SE');
  if (bill.dueDate && bill.dueDate < today) return 'overdue';
  return 'pending';
}
