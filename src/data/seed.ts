import type { CasaState, Category, CreditCard, FloorPlanState } from '../types';

export const CATEGORIES: Category[] = [
  'Shopee', 'Shein', 'iFood', '99 Corridas', '99 Food',
  'Uber', 'Alimentação', 'Outros',
  'Contas Fixas', 'Mercado & Dispensa', 'Eletrodomésticos', 'Móveis', 'Decoração',
  'Eletrônicos', 'Utensílios', 'Manutenção & Obra', 'Limpeza', 'Assinaturas Casa',
];

export const ACCENT_PRESETS = [
  { label: 'Verde (Padrão)', value: '#16A34A' },
  { label: 'Azul', value: '#2563EB' },
  { label: 'Violeta', value: '#7C3AED' },
  { label: 'Rosa', value: '#DB2777' },
  { label: 'Vermelho', value: '#DC2626' },
  { label: 'Laranja', value: '#EA580C' },
  { label: 'Âmbar', value: '#D97706' },
  { label: 'Turquesa', value: '#0D9488' },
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
    accentColor: '#16A34A',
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
