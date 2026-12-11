import type { Model3DColors, Model3DId } from './components/furniture3d/catalog';

export type NavTab = 'dashboard' | 'cards' | 'house-bills' | 'wishlist' | 'products';

export type Room = string;

export type Category =
  | 'Shopee'
  | 'Shein'
  | 'iFood'
  | '99 Corridas'
  | '99 Food'
  | 'Uber'
  | 'Alimentação'
  | 'Outros'
  | 'Contas Fixas'
  | 'Mercado & Dispensa'
  | 'Eletrodomésticos'
  | 'Móveis'
  | 'Decoração'
  | 'Eletrônicos'
  | 'Utensílios'
  | 'Manutenção & Obra'
  | 'Limpeza'
  | 'Assinaturas Casa';

export type PaymentMethod = string;

export type CardIssuer = 'nubank' | 'bb' | 'health' | 'mei';

export interface CreditCard {
  monthlyFee?: number;
  recurringTitle?: string;
  billingStartMonth?: string;
  holderName?: string;
  memberNumber?: string;
  network?: string;
  planLabel?: string;
  id: string;
  name: string; // used as paymentMethod identifier
  label: string;
  issuer: CardIssuer;
  last4: string;
  dueDay: number;
  closingDay: number;
  limit: number;
  color: string;
  paidThisMonth: boolean;
}

export interface Transaction {
  imageUrl?: string;
  sourceStatementKey?: string;
  invoiceMonth?: string;
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  type: 'expense' | 'income';
  amount: number;
  category: Category;
  room: Room;
  paymentMethod: PaymentMethod;
  status: 'pago' | 'pendente' | 'agendado';
  brand?: string;
  store?: string;
  notes?: string;
  installmentRef?: string;
  model3d?: Model3DId;
  model3dColors?: Model3DColors;
}

export interface InstallmentPlan {
  imageUrl?: string;
  invoiceEntries?: { month: string; installment: number; amount: number; date?: string; paid?: boolean }[];
  id: string;
  title: string;
  brand: string;
  store: string;
  productUrl?: string;
  category: Category;
  room: Room;
  card: PaymentMethod;
  totalAmount: number;
  totalInstallments: number;
  paidInstallments: number;
  startDate: string; // YYYY-MM-DD
  dueDay: number;
  notes?: string;
  model3d?: Model3DId;
  model3dColors?: Model3DColors;
}

export type WishlistPriority = 'alta' | 'media' | 'baixa';
export type WishlistStatus = 'pesquisando' | 'aguardando_promo' | 'pronto' | 'comprado';

export interface WishlistItem {
  id: string;
  code?: string; // ex: C-001, S-001, Q-001
  quantity?: number;
  title: string;
  brand: string;
  store: string;
  productUrl: string;
  imageUrl?: string;
  estimatedPrice: number; // Valor Total (R$)
  targetPrice?: number; // Valor PIX (R$) / Meta
  room: Room;
  category: Category;
  priority: WishlistPriority;
  status: WishlistStatus;
  notes?: string;
  createdAt: string;
  model3d?: Model3DId;
  model3dColors?: Model3DColors;
}

export type ProductStatus = 'em_uso' | 'em_entrega' | 'manutencao' | 'guardado' | 'vendido';

export interface HomeProduct {
  imageUrl?: string;
  id: string;
  name: string;
  brand: string;
  model: string;
  store: string;
  productUrl: string;
  invoiceUrl?: string;
  category: Category;
  room: Room;
  pricePaid: number;
  purchaseDate: string; // YYYY-MM-DD
  warrantyMonths: number;
  paymentMethod: PaymentMethod;
  installments?: number;
  status: ProductStatus;
  rating: number; // 1-5
  serialNumber?: string;
  notes?: string;
  model3d?: Model3DId;
  model3dColors?: Model3DColors;
}

export interface BudgetSettings {
  monthlyIncome: number;
  monthlyHomeBudget: number;
  emergencyReserve: number;
  reserveGoal?: number;
  reserveHistory?: Record<string, number>;
  houseName: string;
  accentColor?: string;
  accentGradient?: 'sunset' | 'lagoon' | 'aurora';
  themeMode?: 'light' | 'dark';
  brandGreenApplied?: boolean;
  paletteV2Applied?: boolean;
  brandCategoriesV1Applied?: boolean;
  purchasedSyncV1Applied?: boolean;
}

export type WallSide = 'north' | 'south' | 'east' | 'west';

export type OpeningKind =
  | 'gate'
  | 'dark_opening'
  | 'wood_door'
  | 'archway'
  | 'glass_grid_door'
  | 'window_grid'
  | 'window_high';

export interface RoomOpening {
  side: WallSide;
  kind: OpeningKind;
  offset?: number; // -0.5 to 0.5 normalized along wall length (0 = centered)
  width?: number; // meters
  height?: number; // meters
  sillHeight?: number; // meters from floor (for windows)
  cols?: number;
  rows?: number;
}

export type FloorPattern = 'solid' | 'wood_planks' | 'white_tile' | 'mint_tile';

export interface FloorRoom {
  id: string;
  name: string;
  roomType: Room;
  x: number;
  z: number;
  width: number;
  depth: number;
  wallHeight: number;
  floorColor: string;
  wallColor: string;
  floorPattern?: FloorPattern;
  openings?: RoomOpening[];
  skipWalls?: WallSide[];
}

export interface FloorWall {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  height: number;
  thickness: number;
  color: string;
}

export interface PlacedFurniture {
  id: string;
  sourceType: 'wishlist' | 'product';
  sourceId: string;
  roomId?: string;
  title: string;
  code?: string;
  price: number;
  model3d: Model3DId;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  scale: number;
}

export interface FloorPlanState {
  rooms: FloorRoom[];
  walls: FloorWall[];
  placedItems: PlacedFurniture[];
}

export interface CustomStore {
  id: string;
  name: string;
  color: string;
  shortCode?: string;
  logoUrl?: string;
  website?: string;
}

export interface CasaState {
  entitiesSetup?: boolean;
  fiesSetup?: boolean;
  houseAccounts?: HouseAccount[];
  houseBills?: HouseBill[];
  statements?: CardStatement[];
  cardStatementPayments?: { id: string; card: string; date: string; invoiceMonth: string; amount: number; title: string; notes: string }[];
  rooms: string[];
  settings: BudgetSettings;
  cards: CreditCard[];
  customStores?: CustomStore[];
  transactions: Transaction[];
  installments: InstallmentPlan[];
  wishlist: WishlistItem[];
  products: HomeProduct[];
  floorPlan: FloorPlanState;
}

export interface HouseAccount {
  id: string;
  provider: 'enel' | 'cagece' | 'mob';
  customerCode: string;
  defaultAmount?: number;
  dueDay?: number;
  notes?: string;
}

export interface HouseBill {
  id: string;
  accountId: string;
  month: string;
  amount: number;
  dueDate: string;
  status: 'pending' | 'paid';
  paidAt?: string;
  notes?: string;
}

export interface StatementLine {
  origin?: 'manual' | 'csv';
  appliesToInvoice?: boolean;
  key: string;
  date: string;
  title: string;
  amount: number;
  category: Category;
  kind: 'purchase' | 'installment' | 'payment' | 'credit';
  installment?: number;
  totalInstallments?: number;
  planId?: string;
}

export interface CardStatement {
  key: string;
  cardId: string;
  month: string;
  status: 'open' | 'partial' | 'paid';
  settledAmount?: number;
  paidAt?: string;
  sourceFile?: string;
  updatedAt?: string;
  lines: StatementLine[];
}
