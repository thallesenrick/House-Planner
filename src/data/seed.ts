import type { CasaState, Category, CreditCard, FloorPlanState } from '../types';
import { BRAND_APPEARANCE } from './appearance';

export const CATEGORIES: Category[] = [
  'Shopee', 'Shein', 'iFood', '99 Corridas', '99 Food',
  'Uber', 'Alimentação', 'Outros',
  'Contas Fixas', 'Mercado & Dispensa', 'Eletrodomésticos', 'Móveis', 'Decoração',
  'Eletrônicos', 'Utensílios', 'Manutenção & Obra', 'Limpeza', 'Assinaturas Casa',
];

export const ACCENT_PRESETS = [
  { label: 'Azul Apple (Padrão)', value: '#007AFF' },
  { label: 'Verde', value: '#34C759' },
  { label: 'Índigo', value: '#5856D6' },
  { label: 'Roxo', value: '#AF52DE' },
  { label: 'Rosa', value: '#FF2D55' },
  { label: 'Vermelho', value: '#FF3B30' },
  { label: 'Laranja', value: '#FF9500' },
  { label: 'Ciano', value: '#30B0C7' },
];

export const CARD_COLORS = [
  { label: 'Roxo', value: '#820AD1' },
  { label: 'Azul', value: '#003DA5' },
  { label: 'Preto', value: '#18181B' },
  ...ACCENT_PRESETS,
];

export function getPaymentMethods(cards: CreditCard[]): string[] {
  return [...new Set(['PIX', 'Dinheiro', 'Débito', 'Boleto', ...cards.map((card) => card.name)])];
}

export const DEFAULT_FLOOR_PLAN: FloorPlanState = {
  rooms: [],
  walls: [],
  placedItems: [],
};

// Start without personal or sample financial records. Existing saved data is hydrated by the store.
export const INITIAL_STATE: CasaState = {
  rooms: [],
  settings: {
    houseName: 'Minha Casa',
    monthlyIncome: 0,
    monthlyHomeBudget: 0,
    emergencyReserve: 0,
    accentColor: BRAND_APPEARANCE.color,
    accentGradient: BRAND_APPEARANCE.id,
    themeMode: 'light',
    brandGreenApplied: true,
    paletteV2Applied: true,
  },
  cards: [],
  customStores: [],
  transactions: [],
  installments: [],
  wishlist: [],
  products: [],
  floorPlan: DEFAULT_FLOOR_PLAN,
};
