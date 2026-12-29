import { ProductVisual } from './ProductVisual';
import { HeroRoom3D } from './HeroRoom3D';
import { CurrencyInput } from './CurrencyInput';
import { RoomManager, EmptyChart } from './RoomManager';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Box,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard as CreditCardIcon,
  Heart,
  Home,
  Layers,
  LayoutGrid,
  Palette,
  Pause,
  Play,
  Plus,
  Rotate3d,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Tag,
  Wallet,
} from 'lucide-react';
import {
  CardIssuer,
  CasaState,
  Category,
  CreditCard,
  CustomStore,
  InstallmentPlan,
  NavTab,
  Room,
  Transaction,
  WishlistItem,
} from '../types';
import { CARD_COLORS, CATEGORIES } from '../data/seed';
import { getGradientPreset } from '../data/appearance';
import {
  AnimatedListItem,
  CountUp,
  SpotlightCard,
} from './reactbits';
import {
  installmentAmountForMonth,
  remainingInstallmentAmount,
  CATEGORY_COLORS,
  formatDateBR,
  ROOM_BADGE_COLORS,
} from '../utils/format';
import { usePrivacy } from '../contexts/PrivacyContext';
import { Modal } from './Modal';
import {
  ColorLayersPanel,
  FURNITURE_3D_MAP,
  Furniture3DCanvas,
} from './furniture3d';
import { StoreBadge } from './StoreBadge';
import { StoreSelect } from './StoreSelect';
import {
  ReserveChartCard,
  CategoryDonutCard,
  OrganicLineCard,
  StoreBarCard,
} from './DashboardCharts';
import {
  CardsAndDueRadar,
  SmartInsightsStrip,
  SpendingBehaviorRow,
} from './DashboardInsights';
import {
  HouseBillsChartCard,
  SpendByCardChartCard,
  TopCategoriesChartCard,
} from './DashboardHomeCharts';
import {
  computeMonthSummary,
  formatMonthLabel,
  getAvailableMonths,
  getDefaultDashboardMonth,
} from '../utils/dashboardMetrics';
import { BANK_ISSUERS, BankLogo } from './BankLogo';
import { CreditCardSummary, CreditCardVisual } from './CreditCardVisual';

interface DashboardViewProps {
  roomsFocusToken?: number;
  section?: 'dashboard' | 'cards' | 'history';
  state: CasaState;
  onSaveRoom: (name: string, previous?: string) => void;
  accentColor: string;
  onNavigate: (tab: NavTab) => void;
  onOpenNewTx: () => void;
  onAddCard: (card: Omit<CreditCard, 'id' | 'paidThisMonth'>) => void;
  onUpdateCard: (cardId: string, patch: Partial<CreditCard>) => void;
  onDeleteCard: (cardId: string) => void;
  onToggleCardPaid: (cardId: string) => void;
  onAddTransaction: (tx: Omit<Transaction, 'id'>) => void;
  onUpdateTransaction: (id: string, patch: Partial<Transaction>) => void;
  onAddInstallment: (plan: Omit<InstallmentPlan, 'id'>) => void;
  onUpdateWishlistItem: (id: string, patch: Partial<WishlistItem>) => void;
  onUpdateSettings: (patch: Partial<CasaState['settings']>) => void;
  customStores: CustomStore[];
  onAddStore: (store: Omit<CustomStore, 'id'>) => CustomStore;
}

const emptyCardForm = () => ({
  issuer: 'nubank' as CardIssuer,
  label: 'Nubank',
  last4: '',
  dueDay: 10,
  closingDay: 3,
  limit: 3000,
  color: '#820AD1',
});

const emptyInvoicePurchaseForm = () => ({
  title: '',
  amount: 0,
  installments: 1,
  date: new Date().toISOString().slice(0, 10),
  room: '' as Room,
  category: 'Mercado & Dispensa' as Category,
  store: '',
  brand: '',
  notes: '',
});

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  section = 'dashboard',
  roomsFocusToken = 0,
  onSaveRoom,
  accentColor,
  onNavigate,
  onOpenNewTx,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onToggleCardPaid,
  onAddTransaction,
  onUpdateTransaction,
  onAddInstallment,
  onUpdateWishlistItem,
  onUpdateSettings,
  customStores,
  onAddStore,
}) => {
  const [dashboardMode, setDashboardMode] = useState<'summary' | 'insights' | 'home'>('summary');
  useEffect(() => {
    if (!roomsFocusToken) return;
    setDashboardMode('home');
    const frame = requestAnimationFrame(() => document.getElementById('room-name')?.focus());
    return () => cancelAnimationFrame(frame);
  }, [roomsFocusToken]);
  const reducedMotion = useReducedMotion();
  const { fmt: formatBRL } = usePrivacy();
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [houseName, setHouseName] = useState(state.settings.houseName);
  const [monthlyHomeBudget, setMonthlyHomeBudget] = useState(
    state.settings.monthlyHomeBudget
  );
  const [emergencyReserve, setEmergencyReserve] = useState(
    state.settings.emergencyReserve
  );

  const [reserveGoal, setReserveGoal] = useState(state.settings.reserveGoal ?? 0);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardForm, setCardForm] = useState(emptyCardForm());

  const [purchaseCard, setPurchaseCard] = useState<CreditCardSummary | null>(null);
  const [purchaseForm, setPurchaseForm] = useState(emptyInvoicePurchaseForm());

  const [vitrineFilter, setVitrineFilter] = useState<string>('Todos');
  const [featuredWishId, setFeaturedWishId] = useState<string | null>(null);
  const [featuredSpin, setFeaturedSpin] = useState(false);
  const [featuredColorModalOpen, setFeaturedColorModalOpen] = useState(false);
  const [vitrinePaused, setVitrinePaused] = useState(false);
  const [vitrineHoverPaused, setVitrineHoverPaused] = useState(false);
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [featuredStageScope, animateFeaturedStage] = useAnimate();

  const VITRINE_DURATION_MS = 10000;
  const vitrineBarRef = useRef<HTMLDivElement>(null);
  const vitrineElapsedRef = useRef<number>(0);
  const vitrinePausedRef = useRef<boolean>(false);

  const vitrineRef = useRef<HTMLDivElement>(null);
  const [vitrineScroll, setVitrineScroll] = useState({
    left: false,
    right: true,
    progress: 0.25,
  });

  const VITRINE_FILTERS = useMemo(() => {
    const rooms = state.rooms.length > 0 ? state.rooms : ['Cozinha', 'Sala de Estar', 'Quarto'];
    return [...new Set(['Todos', ...rooms, 'Decoração'])];
  }, [state.rooms]);

  const filteredVitrineItems = useMemo(() => {
    const active = state.wishlist.filter((w) => w.status !== 'comprado');
    if (vitrineFilter === 'Todos') return active;
    if (vitrineFilter === 'Decoração') {
      return active.filter((w) => {
        const grp = w.model3d ? FURNITURE_3D_MAP[w.model3d]?.group : undefined;
        return w.category === 'Decoração' || grp === 'Decoração' || grp === 'Iluminação';
      });
    }
    return active.filter((w) => w.room === vitrineFilter);
  }, [state.wishlist, vitrineFilter]);

  const featuredIndex = useMemo(() => {
    if (filteredVitrineItems.length === 0) return -1;
    if (featuredWishId) {
      const idx = filteredVitrineItems.findIndex((w) => w.id === featuredWishId);
      if (idx !== -1) return idx;
    }
    return 0;
  }, [filteredVitrineItems, featuredWishId]);

  const featuredItem =
    featuredIndex >= 0 ? filteredVitrineItems[featuredIndex] : null;

  // Carousel strictly EXCLUDES the currently featured item and orders upcoming items first
  const carouselItems = useMemo(() => {
    if (filteredVitrineItems.length <= 1 || featuredIndex < 0) return [];
    const after = filteredVitrineItems.slice(featuredIndex + 1);
    const before = filteredVitrineItems.slice(0, featuredIndex);
    return [...after, ...before];
  }, [filteredVitrineItems, featuredIndex]);

  const isVitrineTimerPaused =
    dashboardMode !== 'home' ||
    vitrinePaused ||
    vitrineHoverPaused ||
    featuredColorModalOpen ||
    filteredVitrineItems.length <= 1;

  vitrinePausedRef.current = isVitrineTimerPaused;

  // Resumable 10s progress loop: freezes exact progress on hover and resumes seamlessly on mouse leave!
  useEffect(() => {
    vitrineElapsedRef.current = 0;
    if (vitrineBarRef.current) {
      vitrineBarRef.current.style.transform = 'scaleX(0)';
    }
    if (!featuredItem || filteredVitrineItems.length <= 1) return;

    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(100, now - lastNow);
      lastNow = now;

      if (!vitrinePausedRef.current && !document.hidden) {
        vitrineElapsedRef.current += dt;
        const pct = Math.min(1, vitrineElapsedRef.current / VITRINE_DURATION_MS);
        if (vitrineBarRef.current) {
          vitrineBarRef.current.style.transform = `scaleX(${pct})`;
        }

        if (vitrineElapsedRef.current >= VITRINE_DURATION_MS) {
          vitrineElapsedRef.current = 0;
          const nextIdx = (featuredIndex + 1) % filteredVitrineItems.length;
          const nextItem = filteredVitrineItems[nextIdx];
          if (nextItem) {
            setFeaturedWishId(nextItem.id);
            if (vitrineRef.current) {
              vitrineRef.current.scrollTo({ left: 0, behavior: 'smooth' });
            }
          }
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [featuredItem?.id, featuredIndex, filteredVitrineItems, VITRINE_DURATION_MS]);

  const promoteToFeatured = (id: string) => {
    vitrineElapsedRef.current = 0;
    if (vitrineBarRef.current) {
      vitrineBarRef.current.style.transform = 'scaleX(0)';
    }
    setFeaturedWishId(id);
    if (vitrineRef.current) {
      vitrineRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  };

  // Trigger smooth slide-in entrance on featured 3D swap WITHOUT remounting WebGL canvas
  useEffect(() => {
    if (!featuredItem || !featuredStageScope.current) return;
    animateFeaturedStage(
      featuredStageScope.current,
      { opacity: [0.3, 1], x: [28, 0], scale: [0.93, 1] },
      { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
    );
  }, [featuredItem?.id, animateFeaturedStage, featuredStageScope]);

  const updateVitrineScroll = useCallback(() => {
    const el = vitrineRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const left = el.scrollLeft > 4;
    const right = maxScroll > 4 && el.scrollLeft < maxScroll - 4;
    const progress =
      maxScroll <= 0
        ? 1
        : Math.max(0.18, Math.min(1, (el.scrollLeft + el.clientWidth) / el.scrollWidth));
    setVitrineScroll((prev) =>
      prev.left === left &&
      prev.right === right &&
      Math.abs(prev.progress - progress) < 0.01
        ? prev
        : { left, right, progress }
    );
  }, []);

  useEffect(() => {
    updateVitrineScroll();
    window.addEventListener('resize', updateVitrineScroll, { passive: true });
    return () => window.removeEventListener('resize', updateVitrineScroll);
  }, [updateVitrineScroll, filteredVitrineItems.length]);

  const scrollVitrine = (direction: -1 | 1) => {
    const el = vitrineRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const availableMonths = useMemo(() => getAvailableMonths(state), [state]);
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getDefaultDashboardMonth(state)
  );
  const activeMonth = availableMonths.includes(selectedMonth)
    ? selectedMonth
    : getDefaultDashboardMonth(state);

  const monthIdx = availableMonths.indexOf(activeMonth);
  const canPrevMonth = monthIdx >= 0 && monthIdx < availableMonths.length - 1;
  const canNextMonth = monthIdx > 0;

  const monthSummary = useMemo(
    () => computeMonthSummary(state, activeMonth),
    [state, activeMonth]
  );

  const [roomViewMode, setRoomViewMode] = useState<'auto' | 'wishlist' | 'spending'>('auto');

  const metrics = useMemo(() => {
    const monthTxs = state.transactions.filter((t) => (t.invoiceMonth ?? t.date.slice(0, 7)) === activeMonth);
    const monthExpenses = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);
    const monthIncomes = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);

    const activePlans = state.installments.filter(
      (p) => installmentAmountForMonth(p, activeMonth) > 0
    );
    const monthlyInstallmentsTotal = activePlans.reduce(
      (acc, p) => acc + installmentAmountForMonth(p, activeMonth),
      0
    );
    const remainingInstallmentsTotal = state.installments.reduce(
      (acc, p) =>
        acc + remainingInstallmentAmount(p),
      0
    );

    const cardInvoices = state.cards.map((card) => {
      const cardInstallments = activePlans
        .filter((p) => p.card === card.name)
        .reduce((acc, p) => acc + installmentAmountForMonth(p, activeMonth), 0);
      const cardDirectMonthTxs = monthTxs
        .filter(
          (t) =>
            t.type === 'expense' &&
            t.paymentMethod === card.name &&
            !t.installmentRef
        )
        .reduce((acc, t) => acc + t.amount, 0);
      const totalInvoice = cardInstallments + cardDirectMonthTxs;
      return {
        ...card,
        totalInvoice,
        installmentPortion: cardInstallments,
        directPortion: cardDirectMonthTxs,
        utilization: card.limit > 0 ? Math.min(100, (totalInvoice / card.limit) * 100) : 0,
      };
    });

    const openInvoicesTotal = cardInvoices
      .filter((c) => !c.paidThisMonth)
      .reduce((acc, c) => acc + c.totalInvoice, 0);

    const totalAllInvoices = cardInvoices.reduce((acc, c) => acc + c.totalInvoice, 0);

    const budgetBase = Math.max(state.settings.monthlyHomeBudget, monthIncomes);
    const committedMonth = monthExpenses + monthlyInstallmentsTotal;
    const freeBalance = budgetBase - committedMonth;
    const budgetPercent =
      budgetBase > 0 ? Math.min(100, (committedMonth / budgetBase) * 100) : 0;

    const activeWish = state.wishlist.filter((w) => w.status !== 'comprado');
    const wishlistTotal = activeWish.reduce((acc, w) => acc + w.estimatedPrice, 0);
    const wishlistPixTotal = activeWish.reduce(
      (acc, w) => acc + (w.targetPrice ?? w.estimatedPrice),
      0
    );
    const wishlistHighCount = activeWish.filter((w) => w.priority === 'alta').length;

    const hasRealSpending =
      monthTxs.some((t) => t.type === 'expense') || activePlans.length > 0;

    // Category breakdown (real expenses if present, otherwise planned wishlist)
    const catMap: Record<string, number> = {};
    if (hasRealSpending) {
      monthTxs
        .filter((t) => t.type === 'expense')
        .forEach((t) => {
          catMap[t.category] = (catMap[t.category] || 0) + t.amount;
        });
      activePlans.forEach((p) => {
        catMap[p.category] = (catMap[p.category] || 0) + installmentAmountForMonth(p, activeMonth);
      });
    } else {
      activeWish.forEach((w) => {
        catMap[w.category] = (catMap[w.category] || 0) + w.estimatedPrice;
      });
    }
    const categoryData = Object.entries(catMap)
      .map(([name, value]) => ({
        name,
        value: Number(value.toFixed(2)),
        color: CATEGORY_COLORS[name as keyof typeof CATEGORY_COLORS] || '#e05a2b',
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    // Compute BOTH planned wishlist per room AND real monthly spending per room
    const spendRoomMap: Record<string, { value: number; pix: number; count: number }> = {};
    const wishRoomMap: Record<string, { value: number; pix: number; count: number }> = {};
    state.rooms.forEach((r) => {
      spendRoomMap[r] = { value: 0, pix: 0, count: 0 };
      wishRoomMap[r] = { value: 0, pix: 0, count: 0 };
    });

    monthTxs
      .filter((t) => t.type === 'expense' && t.room)
      .forEach((t) => {
        const bucket = (spendRoomMap[t.room] ??= { value: 0, pix: 0, count: 0 });
        bucket.value += t.amount;
        bucket.count += 1;
      });
    activePlans
      .filter((p) => p.room)
      .forEach((p) => {
        const bucket = (spendRoomMap[p.room] ??= { value: 0, pix: 0, count: 0 });
        bucket.value += installmentAmountForMonth(p, activeMonth);
        bucket.count += 1;
      });

    activeWish.forEach((w) => {
      if (!w.room) return;
      const bucket = (wishRoomMap[w.room] ??= { value: 0, pix: 0, count: 0 });
      bucket.value += w.estimatedPrice;
      bucket.pix += w.targetPrice ?? w.estimatedPrice;
      bucket.count += 1;
    });

    const spendingRoomData = state.rooms
      .map((room) => ({
        room,
        value: Number((spendRoomMap[room]?.value ?? 0).toFixed(2)),
        pix: 0,
        count: spendRoomMap[room]?.count ?? 0,
        color: ROOM_BADGE_COLORS[room] || '#575248',
      }))
      .sort((a, b) => b.value - a.value);

    const wishlistRoomData = state.rooms
      .map((room) => ({
        room,
        value: Number((wishRoomMap[room]?.value ?? 0).toFixed(2)),
        pix: Number((wishRoomMap[room]?.pix ?? 0).toFixed(2)),
        count: wishRoomMap[room]?.count ?? 0,
        color: ROOM_BADGE_COLORS[room] || '#575248',
      }))
      .sort((a, b) => b.value - a.value);

    const hasRoomSpending = spendingRoomData.some((r) => r.count > 0);
    const roomData = hasRoomSpending ? spendingRoomData : wishlistRoomData;
    const maxRoomValue = Math.max(...roomData.map((r) => r.value), 1);

    return {
      monthExpenses,
      budgetBase,
      committedMonth,
      freeBalance,
      budgetPercent,
      monthlyInstallmentsTotal,
      remainingInstallmentsTotal,
      activePlansCount: activePlans.length,
      cardInvoices,
      openInvoicesTotal,
      totalAllInvoices,
      wishlistTotal,
      wishlistPixTotal,
      activeWishCount: activeWish.length,
      wishlistHighCount,
      hasRealSpending,
      hasRoomSpending,
      categoryData,
      roomData,
      spendingRoomData,
      wishlistRoomData,
      maxRoomValue,
    };
  }, [state, activeMonth]);

  const recentTransactions = useMemo(
    () => [...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [state.transactions]
  );

  // Real derived activity feed when ledger transactions are still empty
  const recentHouseActivity = useMemo(() => {
    const events: {
      id: string;
      icon: 'wish' | 'card' | 'budget';
      title: string;
      meta: string;
    }[] = [];

    state.cards.slice(-2).reverse().forEach((c) => {
      events.push({
        id: `act-card-${c.id}`,
        icon: 'card',
        title: `Cartão cadastrado: ${c.label} (••••${c.last4})`,
        meta: `Limite ${formatBRL(c.limit)}`,
      });
    });

    state.wishlist
      .filter((w) => w.status !== 'comprado')
      .slice(0, 3)
      .forEach((w) => {
        events.push({
          id: `act-wish-${w.id}`,
          icon: 'wish',
          title: `Na wishlist: ${w.title}`,
          meta: `${w.room} · ${formatBRL(w.targetPrice ?? w.estimatedPrice)}`,
        });
      });

    if (state.settings.monthlyHomeBudget > 0) {
      events.push({
        id: 'act-budget',
        icon: 'budget',
        title: `Orçamento mensal definido: ${formatBRL(state.settings.monthlyHomeBudget)}`,
        meta: state.settings.houseName,
      });
    }

    return events.slice(0, 4);
  }, [state.cards, state.wishlist, state.settings]);

  const safeCardIdx =
    metrics.cardInvoices.length > 0
      ? Math.min(activeCardIdx, metrics.cardInvoices.length - 1)
      : 0;
  const activeCard = metrics.cardInvoices[safeCardIdx] || null;

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      houseName: houseName.trim() || state.settings.houseName,
      monthlyHomeBudget: monthlyHomeBudget,
      emergencyReserve: emergencyReserve,
      reserveGoal,
    });
    setBudgetModalOpen(false);
  };

  const openNewCardModal = () => {
    setEditingCardId(null);
    setCardForm(emptyCardForm());
    setCardModalOpen(true);
  };

  const openEditCardModal = (card: CreditCardSummary) => {
    setEditingCardId(card.id);
    setCardForm({
      issuer: card.issuer || 'nubank',
      label: card.label,
      last4: card.last4,
      dueDay: card.dueDay,
      closingDay: card.closingDay,
      limit: card.limit,
      color: card.color,
    });
    setCardModalOpen(true);
  };

  const handleSelectIssuer = (issuerId: CardIssuer) => {
    const bank = BANK_ISSUERS.find((b) => b.id === issuerId);
    if (!bank) return;
    setCardForm((prev) => {
      const isDefaultName =
        !prev.label.trim() ||
        BANK_ISSUERS.some((b) => b.defaultLabel.toLowerCase() === prev.label.trim().toLowerCase());
      return {
        ...prev,
        issuer: issuerId,
        color: bank.defaultColor,
        label: isDefaultName ? bank.defaultLabel : prev.label,
      };
    });
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    const label = cardForm.label.trim();
    if (!label) return;
    const payload = {
      name: label,
      label,
      issuer: cardForm.issuer,
      last4: cardForm.last4.replace(/\D/g, '').slice(0, 4) || '0000',
      dueDay: Math.min(31, Math.max(1, cardForm.dueDay || 10)),
      closingDay: Math.min(31, Math.max(1, cardForm.closingDay || 3)),
      limit: Math.max(0, cardForm.limit || 0),
      color: cardForm.color,
    };

    if (editingCardId) {
      onUpdateCard(editingCardId, payload);
    } else {
      onAddCard(payload);
    }
    setCardForm(emptyCardForm());
    setEditingCardId(null);
    setCardModalOpen(false);
  };

  const handleConfirmInvoicePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseCard || !purchaseForm.title.trim() || purchaseForm.amount <= 0) return;

    if (purchaseForm.installments > 1) {
      onAddInstallment({
        title: purchaseForm.title.trim(),
        brand: purchaseForm.brand.trim() || purchaseForm.store.trim() || '—',
        store: purchaseForm.store.trim() || '—',
        category: purchaseForm.category,
        room: purchaseForm.room,
        card: purchaseCard.name,
        totalAmount: purchaseForm.amount,
        totalInstallments: purchaseForm.installments,
        paidInstallments: 0,
        startDate: purchaseForm.date,
        dueDay: purchaseCard.dueDay,
        notes: purchaseForm.notes.trim() || undefined,
      });
    } else {
      onAddTransaction({
        date: purchaseForm.date,
        title: purchaseForm.title.trim(),
        type: 'expense',
        amount: purchaseForm.amount,
        category: purchaseForm.category,
        room: purchaseForm.room,
        paymentMethod: purchaseCard.name,
        status: 'pendente',
        brand: purchaseForm.brand.trim() || undefined,
        store: purchaseForm.store.trim() || undefined,
        notes: purchaseForm.notes.trim() || undefined,
      });
    }
    setPurchaseCard(null);
    setPurchaseForm(emptyInvoicePurchaseForm());
  };

  const cardsPanel = (<>        <SpotlightCard interactive={false} className="h-full p-5">
          <div className="flex h-full flex-col justify-between">
            <div className="mb-4 flex items-start gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px]"
                style={{
                  borderColor: 'var(--accent-border-30)',
                  backgroundColor: 'var(--accent-tint-15)',
                  color: 'var(--accent-primary)',
                }}
              >
                <CreditCardIcon className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold tracking-tight">
                  Faturas & Cartões da Casa
                </h2>
                <p className="font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Cadastre apenas os cartões que você realmente usa para acompanhar faturas e limites automaticamente.
                </p>
              </div>
            </div>

            {metrics.cardInvoices.length === 0 ? (
              <div
                className="flex flex-1 flex-col items-center justify-center rounded-xl border-[1.5px] border-dashed px-5 py-6 text-center"
                style={{
                  borderColor: 'var(--accent-border-30)',
                  backgroundColor: 'var(--accent-tint-10)',
                }}
              >
                <CreditCardIcon
                  className="mb-2 h-6 w-6 opacity-65"
                  style={{ color: 'var(--accent-primary)' }}
                />
                <p className="font-display text-sm font-bold">Nenhum cartão cadastrado ainda</p>
                <p className="mt-1 max-w-xs font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Adicione seu cartão Nubank ou Banco do Brasil para acompanhar faturas e limites.
                </p>
                <button
                  type="button"
                  onClick={openNewCardModal}
                  className="retro-btn mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-mono text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--accent-tint-15)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Cadastrar Cartão
                </button>
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-between gap-3">
                <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
                  {activeCard && (
                    <div className="w-full max-w-[300px] shrink-0">
                      <CreditCardVisual
                        card={activeCard}
                        onAddPurchase={(c) => {
                          setPurchaseForm(emptyInvoicePurchaseForm());
                          setPurchaseCard(c);
                        }}
                        onEdit={openEditCardModal}
                        onDelete={(c) => {
                          if (window.confirm(`Remover o cartão "${c.label}"?`)) {
                            onDeleteCard(c.id);
                          }
                        }}
                        onTogglePaid={onToggleCardPaid}
                      />
                    </div>
                  )}

                  <div className="flex flex-1 flex-col items-center justify-center gap-2.5 sm:items-start">
                    <button
                      type="button"
                      onClick={openNewCardModal}
                      className="retro-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-mono text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--accent-tint-15)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Cadastrar Cartão
                    </button>
                    <p className="text-center font-mono text-[10px] sm:text-left" style={{ color: 'var(--ink-muted)' }}>
                      Use os <strong>3 pontinhos</strong> no cartão para pagar fatura, adicionar compra ou editar.
                    </p>
                  </div>
                </div>

                {/* Pagination Dots for multiple cards */}
                {metrics.cardInvoices.length > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-1">
                    {metrics.cardInvoices.map((c, idx) => {
                      const isCurrent = idx === safeCardIdx;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setActiveCardIdx(idx)}
                          title={c.label}
                          aria-label={`Ver cartão ${c.label}`}
                          className="h-2 cursor-pointer rounded-full transition-all"
                          style={{
                            width: isCurrent ? '22px' : '8px',
                            backgroundColor: isCurrent
                              ? 'var(--accent-primary)'
                              : 'var(--border-soft)',
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </SpotlightCard></>);
  const historyPanel = (<>        <SpotlightCard interactive={false} className="h-full p-5">
          <div className="flex h-full flex-col justify-between">
            <div>
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px]"
                    style={{
                      borderColor: 'var(--accent-border-30)',
                      backgroundColor: 'var(--accent-tint-15)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <Clock className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold leading-tight">
                      Histórico Recente de Registros
                    </h3>
                    <p className="font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      Últimas movimentações da planilha doméstica.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('cards')}
                  className="retro-btn shrink-0 rounded-full px-3 py-1 font-mono text-[11px] font-bold"
                  style={{ backgroundColor: 'var(--accent-tint-15)', color: 'var(--accent-primary)' }}
                >
                  Ver Cartões ({state.transactions.length})
                </button>
              </div>

              {recentTransactions.length === 0 ? (
                <div className="space-y-2.5">
                  {recentHouseActivity.map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: 'var(--border-soft)',
                        backgroundColor: 'var(--bg-surface-alt)',
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
                          style={{
                            borderColor: 'var(--accent-border-30)',
                            backgroundColor: 'var(--bg-surface)',
                            color:
                              act.icon === 'card'
                                ? 'var(--accent-green)'
                                : act.icon === 'budget'
                                ? '#EAB308'
                                : 'var(--accent-primary)',
                          }}
                        >
                          {act.icon === 'card' ? (
                            <CreditCardIcon className="h-3.5 w-3.5" />
                          ) : act.icon === 'budget' ? (
                            <Tag className="h-3.5 w-3.5" />
                          ) : (
                            <ShoppingBag className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <span className="truncate text-xs font-semibold">{act.title}</span>
                      </div>
                      <span
                        className="shrink-0 font-mono text-[10px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {act.meta}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="divide-y" style={{ borderColor: 'var(--border-soft)' }}>
                  {recentTransactions.map((tx, idx) => (
                    <AnimatedListItem
                      key={tx.id}
                      index={idx}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {tx.imageUrl || tx.model3d ? (
                          <ProductVisual
                            imageUrl={tx.imageUrl}
                            modelId={tx.model3d}
                            colors={tx.model3dColors}
                            onColorsChange={(model3dColors) =>
                              onUpdateTransaction(tx.id, { model3dColors })
                            }
                            size="xs"
                            title={tx.title}
                          />
                        ) : (
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                            style={{
                              borderColor: 'var(--border-strong)',
                              backgroundColor:
                                tx.type === 'income'
                                  ? 'rgba(22, 163, 74, 0.14)'
                                  : 'var(--accent-tint-10)',
                              color:
                                tx.type === 'income'
                                  ? 'var(--accent-green)'
                                  : 'var(--accent-primary)',
                            }}
                          >
                            {tx.type === 'income' ? (
                              <ArrowUpRight className="h-4 w-4" />
                            ) : (
                              <ArrowDownRight className="h-4 w-4" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{tx.title}</p>
                          <div
                            className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            <span>{formatDateBR(tx.date)}</span>
                            <span>•</span>
                            <span>{tx.room}</span>
                            {tx.store && (
                              <>
                                <span>•</span>
                                <StoreBadge store={tx.store} size="xs" />
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className="font-mono text-xs font-bold tabular-nums"
                          style={{
                            color:
                              tx.type === 'income'
                                ? 'var(--accent-green)'
                                : 'var(--ink-primary)',
                          }}
                        >
                          {tx.type === 'income' ? '+' : '-'} {formatBRL(tx.amount)}
                        </span>
                      </div>
                    </AnimatedListItem>
                  ))}
                </div>
              )}
            </div>

            {recentTransactions.length === 0 && (
              <div className="mt-4 flex items-center justify-between border-t pt-3" style={{ borderColor: 'var(--border-soft)' }}>
                <span className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                  Nenhum gasto/entrada lançado na planilha ainda
                </span>
                <button
                  type="button"
                  onClick={onOpenNewTx}
                  className="retro-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold text-white"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Primeiro Registro
                </button>
              </div>
            )}
          </div>
        </SpotlightCard></>);
  return (
    <div className="dashboard-motion space-y-6">
      {section === 'cards' && cardsPanel}
      {section === 'history' && historyPanel}
      {section === 'dashboard' && <>
      {/* Theme-aware atmospheric lounge hero with eye-level interactive 3D interior. */}
      {(() => {
        const heroPreset = getGradientPreset(state.settings.accentGradient);
        const heroDark = state.settings.themeMode === 'dark';
        return (
          <div className="overview-hero overview-hero-editorial overview-hero-themed hero-stage relative flex min-h-[340px] flex-col justify-between overflow-hidden lg:flex-row lg:items-center">
            {/* Layered theme-tinted aurora glass waves & glowing house silhouette backdrop */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1200 400"
              preserveAspectRatio="xMaxYMid slice"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <linearGradient id="moraHeroWaveBack" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={heroPreset.start} stopOpacity="0" />
                  <stop offset="52%" stopColor={heroPreset.start} stopOpacity={heroDark ? '0.26' : '0.16'} />
                  <stop offset="100%" stopColor={heroPreset.end} stopOpacity={heroDark ? '0.46' : '0.26'} />
                </linearGradient>
                <linearGradient id="moraHeroWaveMid" x1="10%" y1="100%" x2="95%" y2="10%">
                  <stop offset="0%" stopColor={heroPreset.start} stopOpacity={heroDark ? '0.08' : '0.05'} />
                  <stop offset="48%" stopColor={heroPreset.start} stopOpacity={heroDark ? '0.32' : '0.18'} />
                  <stop offset="100%" stopColor={heroPreset.end} stopOpacity={heroDark ? '0.52' : '0.3'} />
                </linearGradient>
                <linearGradient id="moraHeroWaveFront" x1="0%" y1="100%" x2="100%" y2="25%">
                  <stop offset="0%" stopColor={heroPreset.end} stopOpacity={heroDark ? '0.12' : '0.06'} />
                  <stop offset="55%" stopColor={heroPreset.start} stopOpacity={heroDark ? '0.34' : '0.16'} />
                  <stop offset="100%" stopColor={heroPreset.end} stopOpacity={heroDark ? '0.48' : '0.26'} />
                </linearGradient>
                <linearGradient id="moraHouseGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={heroPreset.start} stopOpacity="0.95" />
                  <stop offset="60%" stopColor={heroPreset.end} stopOpacity="0.82" />
                  <stop offset="100%" stopColor={heroPreset.end} stopOpacity="0.22" />
                </linearGradient>
                <filter id="moraSoftGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="4.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Back sweeping translucent animated aurora wave */}
              <g className="hero-wave-layer hero-wave-back">
                <path
                  d="M 430 430 C 610 210, 845 52, 1185 8 L 1320 8 L 1320 430 Z"
                  fill="url(#moraHeroWaveBack)"
                  stroke={heroDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.7)'}
                  strokeWidth="1.25"
                />
              </g>

              {/* Glowing architectural house roofline + 4-pane window behind the furniture */}
              <g className="hero-house-glow" filter="url(#moraSoftGlow)" opacity={heroDark ? '0.9' : '0.7'}>
                <path
                  d="M 758 134 L 880 40 L 1002 134"
                  fill="none"
                  stroke="url(#moraHouseGlow)"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="863" y="90" width="13" height="13" rx="3" fill={heroPreset.start} opacity="0.92" />
                <rect x="880" y="90" width="13" height="13" rx="3" fill={heroPreset.end} opacity="0.92" />
                <rect x="863" y="107" width="13" height="13" rx="3" fill={heroPreset.start} opacity="0.74" />
                <rect x="880" y="107" width="13" height="13" rx="3" fill={heroPreset.end} opacity="0.74" />
              </g>

              {/* Mid luminous curved animated glass wave */}
              <g className="hero-wave-layer hero-wave-mid">
                <path
                  d="M 390 430 C 525 238, 705 114, 845 148 C 982 182, 1088 76, 1290 34 L 1320 430 Z"
                  fill="url(#moraHeroWaveMid)"
                  stroke={heroDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.78)'}
                  strokeWidth="1.35"
                />
              </g>

              {/* Lower soft animated glass wave sweep */}
              <g className="hero-wave-layer hero-wave-front">
                <path
                  d="M 330 430 C 490 264, 688 210, 855 246 C 1020 282, 1125 198, 1300 156 L 1320 430 Z"
                  fill="url(#moraHeroWaveFront)"
                  stroke={heroDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.58)'}
                  strokeWidth="1.05"
                />
              </g>
            </svg>

            {/* Left Copy & Theme Glass Controls */}
            <div className="overview-copy relative z-20 max-w-[440px] lg:w-[42%]">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="hero-theme-badge inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold">
                  <Home className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                  <span>{state.settings.houseName || 'Minha Casa'}</span>
                </span>
                {monthSummary.deltaPct !== null && (
                  <span
                    className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor:
                        monthSummary.deltaAmount <= 0
                          ? 'rgba(36, 138, 61, 0.14)'
                          : 'rgba(215, 0, 21, 0.14)',
                      color:
                        monthSummary.deltaAmount <= 0
                          ? 'var(--accent-green)'
                          : 'var(--accent-berry)',
                    }}
                  >
                    {monthSummary.deltaAmount > 0 ? '+' : ''}
                    {monthSummary.deltaPct}% vs. {formatMonthLabel(monthSummary.prevMonth, 'short')}
                  </span>
                )}
              </div>

              <h1
                className="font-display text-[32px] font-bold leading-[1.06] tracking-[-0.036em] sm:text-[42px]"
                style={{ color: 'var(--ink-primary)' }}
              >
                Sua casa,{' '}
                <span
                  className="bg-clip-text text-transparent"
                  style={{ backgroundImage: 'var(--accent-gradient)' }}
                >
                  em dia.
                </span>
              </h1>
              <p
                className="mt-2.5 max-w-[360px] text-[14px] leading-relaxed"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Um olhar para o presente. Espaço para os seus planos, contas e conquistas.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setHouseName(state.settings.houseName);
                    setMonthlyHomeBudget(state.settings.monthlyHomeBudget);
                    setEmergencyReserve(state.settings.emergencyReserve);
                    setReserveGoal(state.settings.reserveGoal ?? 0);
                    setBudgetModalOpen(true);
                  }}
                  className="hero-theme-pill inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-all hover:-translate-y-0.5 active:scale-[0.97]"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: 'var(--ink-secondary)' }} />
                  Orçamento
                </button>

                {/* Theme Glass Month Stepper */}
                <div
                  className="hero-theme-pill inline-flex items-center gap-0.5 rounded-full px-1.5 py-1"
                  style={{ color: 'var(--ink-primary)' }}
                  aria-label="Selecionar competência da dashboard"
                >
                  <button
                    type="button"
                    disabled={!canPrevMonth}
                    onClick={() => canPrevMonth && setSelectedMonth(availableMonths[monthIdx + 1])}
                    aria-label="Mês anterior"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-1.5 text-[12.5px] font-semibold">
                    <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                    <select
                      aria-label="Competência da dashboard"
                      value={activeMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="cursor-pointer bg-transparent pr-1 outline-none"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {availableMonths.map((m) => (
                        <option key={m} value={m} style={{ color: '#111827' }}>
                          {formatMonthLabel(m, 'long')}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={!canNextMonth}
                    onClick={() => canNextMonth && setSelectedMonth(availableMonths[monthIdx - 1])}
                    aria-label="Próximo mês"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right Full-Height Interactive 3D Living Room (Eye-Level, Large, Theme-Synced) */}
            <div
              className="home-room-stage hero-room-fullstage relative z-10"
              role="img"
              aria-label="Sala moderna em 3D sincronizada com as cores do tema e objetos interativos no hover"
            >
              <HeroRoom3D
                accentColor={accentColor}
                gradientStart={heroPreset.start}
                gradientEnd={heroPreset.end}
                darkMode={heroDark}
                className="h-full w-full"
              />
            </div>
          </div>
        );
      })()}

      <div className="wallet-workspace-tabs dashboard-switcher" role="tablist" aria-label="Seções da visão geral">
        {(
          [
            { id: 'summary', label: 'Resumo', icon: LayoutGrid },
            { id: 'insights', label: 'Análises', icon: BarChart3 },
            { id: 'home', label: 'Ambientes', icon: Home, badge: state.rooms.length },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = dashboardMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-active={active}
              onClick={() => setDashboardMode(item.id)}
            >
              {active && (
                <motion.span
                  layoutId="home-dashboard-tab-indicator"
                  className="wallet-tab-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <Icon size={15} />
              <span>{item.label}</span>
              {'badge' in item && item.badge > 0 && (
                <span className="wallet-tab-badge tabular-nums">{item.badge}</span>
              )}
            </button>
          );
        })}
      </div>
      <section className="dashboard-section space-y-6" aria-label={dashboardMode === 'summary' ? 'Resumo' : dashboardMode === 'insights' ? 'Análises' : 'Ambientes'}>
      {dashboardMode === 'summary' && <>
      {/* Primary Executive KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          monthSummary.hasBudgetConfigured
            ? {
                title: 'Saldo livre do mês',
                badge: `${monthSummary.budgetPercent.toFixed(0)}% usado`,
                value: monthSummary.freeBalance,
                icon: Wallet,
                progress:
                  monthSummary.budgetBase > 0
                    ? (Math.max(0, monthSummary.freeBalance) / monthSummary.budgetBase) * 100
                    : 0,
                subline: `Comprometido: ${formatBRL(monthSummary.totalCommitted)} de ${formatBRL(monthSummary.budgetBase)}`,
                description: 'Saldo disponível no orçamento',
                action: () => {
                  setHouseName(state.settings.houseName);
                  setMonthlyHomeBudget(state.settings.monthlyHomeBudget);
                  setEmergencyReserve(state.settings.emergencyReserve);
                  setReserveGoal(state.settings.reserveGoal ?? 0);
                  setBudgetModalOpen(true);
                },
              }
            : {
                title: `Total em ${formatMonthLabel(activeMonth, 'short')}`,
                badge: `${monthSummary.txCount} lanç.`,
                value: monthSummary.totalCommitted,
                icon: Wallet,
                progress:
                  monthSummary.totalCommitted > 0
                    ? (monthSummary.paidTotal / monthSummary.totalCommitted) * 100
                    : 0,
                subline: `Fixos ${formatBRL(monthSummary.fixedTotal)} · Var. ${formatBRL(monthSummary.variableTotal)}`,
                description: 'Clique para definir seu orçamento mensal',
                action: () => {
                  setHouseName(state.settings.houseName);
                  setMonthlyHomeBudget(state.settings.monthlyHomeBudget);
                  setEmergencyReserve(state.settings.emergencyReserve);
                  setReserveGoal(state.settings.reserveGoal ?? 0);
                  setBudgetModalOpen(true);
                },
              },
          {
            title: 'Reserva do lar',
            badge: state.settings.reserveGoal
              ? `${Math.min(100, (state.settings.emergencyReserve / state.settings.reserveGoal) * 100).toFixed(1)}%`
              : 'Sem meta',
            value: state.settings.emergencyReserve,
            icon: ShieldCheck,
            progress: state.settings.reserveGoal
              ? (state.settings.emergencyReserve / state.settings.reserveGoal) * 100
              : 0,
            subline: state.settings.reserveGoal
              ? `Meta: ${formatBRL(state.settings.reserveGoal)}`
              : 'Clique para definir meta da reserva',
            description: state.settings.reserveGoal
              ? 'Meta: ' + formatBRL(state.settings.reserveGoal)
              : 'Defina a meta da reserva',
            action: () => {
              setHouseName(state.settings.houseName);
              setMonthlyHomeBudget(state.settings.monthlyHomeBudget);
              setEmergencyReserve(state.settings.emergencyReserve);
              setReserveGoal(state.settings.reserveGoal ?? 0);
              setBudgetModalOpen(true);
            },
          },
          {
            title: 'Parcelas no mês',
            badge: `${monthSummary.activePlansCount} ${monthSummary.activePlansCount === 1 ? 'plano' : 'planos'}`,
            value: monthSummary.installmentsTotal,
            icon: Layers,
            progress: monthSummary.installmentProgressPct,
            subline: `Em aberto total: ${formatBRL(monthSummary.remainingInstallmentsTotal)}`,
            description: 'Progresso dos parcelamentos quitados',
            action: () => onNavigate('cards'),
          },
          {
            title: 'Desejos da casa',
            badge:
              monthSummary.wishlistPixSavings > 0
                ? `-${formatBRL(monthSummary.wishlistPixSavings)} PIX`
                : `${monthSummary.boughtWishCount}/${state.wishlist.length}`,
            value: monthSummary.wishlistTotal,
            icon: Heart,
            progress: state.wishlist.length
              ? (monthSummary.boughtWishCount / state.wishlist.length) * 100
              : 0,
            subline:
              monthSummary.activeWishCount > 0
                ? `No PIX: ${formatBRL(monthSummary.wishlistPixTotal)} · ${monthSummary.activeWishCount} ativos`
                : 'Todos os desejos concluídos!',
            description: 'Progresso dos desejos realizados',
            action: () => onNavigate('wishlist'),
          },
        ].map((metric) => (
          <SpotlightCard key={metric.title} className="p-5">
            <button
              type="button"
              onClick={metric.action}
              className="w-full cursor-pointer text-left"
              title={metric.description}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: 'var(--accent-tint-10)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <metric.icon className="h-4 w-4" />
                  </span>
                  <span
                    className="truncate text-[13px] font-medium"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {metric.title}
                  </span>
                </div>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-tint-10)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {metric.badge}
                </span>
              </div>
              <div className="mt-3 font-display text-[26px] font-semibold leading-none tracking-[-0.025em] tabular-nums">
                <CountUp to={metric.value} currency />
              </div>
              <p
                className="mt-1.5 truncate text-[11.5px]"
                style={{ color: 'var(--ink-muted)' }}
              >
                {metric.subline}
              </p>
              <KpiProgress value={metric.progress} label={metric.description} />
            </button>
          </SpotlightCard>
        ))}
      </div>

      {/* RADAR OPERACIONAL: Cartões & Limites (Left) + Agenda de Vencimentos & Contas da Casa (Right) */}
      <CardsAndDueRadar
        state={state}
        activeMonth={activeMonth}
        onNavigate={onNavigate}
      />

      {/* SMART INSIGHTS STRIP — Automatic High-Signal Highlights */}
      <SmartInsightsStrip
        state={state}
        activeMonth={activeMonth}
        onNavigate={onNavigate}
        onOpenBudget={() => {
          setHouseName(state.settings.houseName);
          setMonthlyHomeBudget(state.settings.monthlyHomeBudget);
          setEmergencyReserve(state.settings.emergencyReserve);
          setReserveGoal(state.settings.reserveGoal ?? 0);
          setBudgetModalOpen(true);
        }}
      />

      </>}
      {dashboardMode === 'insights' && <>
      {/* GESTÃO DA CASA: Quantia Gasta por Cartão (Left) + Contas de Casa & Fixos (Right) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        <SpendByCardChartCard
          state={state}
          activeMonth={activeMonth}
          accentColor={accentColor}
          onNavigate={onNavigate}
        />
        <HouseBillsChartCard
          state={state}
          activeMonth={activeMonth}
          accentColor={accentColor}
          onNavigate={onNavigate}
        />
      </div>

      {/* CATEGORIAS EM DESTAQUE: Maiores Gastos do Mês com Logos (Left) + Donut & Raio-X (Right) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        <TopCategoriesChartCard
          state={state}
          activeMonth={activeMonth}
          accentColor={accentColor}
          onNavigate={onNavigate}
        />
        {(state.transactions.some(t => t.type === 'expense' && (t.invoiceMonth ?? t.date.slice(0, 7)) === activeMonth) || state.installments.some(p => p.paidInstallments < p.totalInstallments) || state.wishlist.some(w => w.status !== 'comprado')) ? (
          <CategoryDonutCard
            state={state}
            accentColor={accentColor}
            activeMonth={activeMonth}
          />
        ) : (
          <EmptyChart
            title="Distribuição do orçamento"
            description="Adicione seu primeiro lançamento para descobrir como o orçamento se distribui."
            action="Cadastrar lançamento"
            onClick={onOpenNewTx}
          />
        )}
      </div>

      {/* COMPORTAMENTO DE GASTOS: Ritmo Diário/Semanal/Mensal (Left) + Top Estabelecimentos/Maiores/Recentes (Right) */}
      <SpendingBehaviorRow
        state={state}
        activeMonth={activeMonth}
        accentColor={accentColor}
        onNavigate={onNavigate}
      />

      {/* ROW 3: Projeção Futura 8 Meses (Left) + Reserva do Lar por Mês (Right) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        {(state.wishlist.some(w => w.status !== 'comprado') || state.installments.some(p => p.paidInstallments < p.totalInstallments)) ? (<OrganicLineCard
          state={state}
          accentColor={accentColor}
          activeMonth={activeMonth}
        />) : <EmptyChart title="Planos que ganham forma" description="Seus desejos e parcelamentos vão desenhar este gráfico. Comece cadastrando um item." action="Ir para a wishlist" onClick={() => onNavigate('wishlist')} />}
        <ReserveChartCard state={state} accentColor={accentColor} activeMonth={activeMonth} />
      </div>

      </>}
      {dashboardMode === 'home' && <>
      {/* VITRINE 3D DA CASA — Clean Apple Showcase Card */}
      {state.wishlist.filter((w) => w.status !== 'comprado').length > 0 && (
        <SpotlightCard
          interactive={false}
          className="p-5"
        >
          {/* Header Row: Title + Apple Segmented Room Filters */}
          <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                style={{
                  backgroundColor: 'var(--accent-tint-10)',
                  color: 'var(--accent-primary)',
                }}
              >
                <Box className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-[16px] font-semibold tracking-tight">
                  Vitrine 3D da Casa
                </h2>
                <p className="text-[12px]" style={{ color: 'var(--ink-secondary)' }}>
                  Explore os itens planejados em 360° e personalize acabamentos.
                </p>
              </div>
            </div>

            {/* Apple Segmented Room / Category Filter Pills */}
            <div className="apple-segmented max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {VITRINE_FILTERS.map((tab) => {
                const active = vitrineFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    data-active={active}
                    onClick={() => {
                      setVitrineFilter(tab);
                      setFeaturedWishId(null);
                    }}
                    className="apple-segmented-btn shrink-0"
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Body: Featured Live 3D Showcase (Left) + Non-Duplicate Animated Carousel (Right) */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
            {/* Left Featured Live 3D Stage */}
            {featuredItem && (
              <div
                onMouseEnter={() => setVitrineHoverPaused(true)}
                onMouseLeave={() => setVitrineHoverPaused(false)}
                className="relative flex w-full shrink-0 flex-col justify-between overflow-hidden rounded-3xl border backdrop-blur-xl lg:w-[310px] xl:w-[335px]"
                style={{
                  borderColor: 'var(--glass-border)',
                  background:
                    'radial-gradient(circle at 50% 42%, var(--bg-surface) 0%, var(--accent-tint-15) 100%)',
                  boxShadow:
                    '0 14px 36px -14px var(--accent-glow), inset 0 1.5px 0 rgba(255,255,255,0.85)',
                }}
              >
                {/* Single 10-Second Hover-Resumable Progress Bar on Top of Featured Image */}
                {filteredVitrineItems.length > 1 && (
                  <div
                    className="absolute top-0 right-0 left-0 z-20 h-1.5 overflow-hidden"
                    style={{ backgroundColor: 'var(--accent-tint-15)' }}
                  >
                    <div
                      ref={vitrineBarRef}
                      className="h-full w-full origin-left"
                      style={{
                        transform: 'scaleX(0)',
                        backgroundColor: 'var(--accent-primary)',
                        willChange: 'transform',
                      }}
                    />
                  </div>
                )}

                {/* Top Badges: DESTAQUE + Auto-Play Pause/Play + 360° Toggle */}
                <div className="absolute top-3.5 right-3 left-3 z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{
                        backgroundColor: 'var(--accent-primary)',
                        boxShadow: '0 6px 14px -4px var(--accent-glow)',
                      }}
                    >
                      Destaque
                    </span>
                    {filteredVitrineItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setVitrinePaused((p) => !p)}
                        title={
                          vitrinePaused
                            ? 'Retomar troca automática (10s)'
                            : 'Pausar troca automática'
                        }
                        className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-full border px-2 font-mono text-[9px] font-bold transition-colors"
                        style={{
                          borderColor: 'var(--accent-border-30)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        {vitrinePaused || vitrineHoverPaused ? (
                          <Play className="h-2.5 w-2.5" style={{ color: 'var(--accent-primary)' }} />
                        ) : (
                          <Pause className="h-2.5 w-2.5" style={{ color: 'var(--accent-primary)' }} />
                        )}
                        {vitrinePaused ? 'Pausado' : vitrineHoverPaused ? 'Pausa' : '10s'}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setFeaturedSpin((s) => !s)}
                    title={featuredSpin ? 'Pausar rotação 360°' : 'Girar em 360°'}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold transition-colors"
                    style={{
                      borderColor: 'var(--accent-border-30)',
                      backgroundColor: featuredSpin ? 'var(--accent-primary)' : 'var(--bg-surface)',
                      color: featuredSpin ? '#ffffff' : 'var(--accent-primary)',
                    }}
                  >
                    <Rotate3d className="h-3 w-3" />
                    360°
                  </button>
                </div>

                {/* Smooth slide-in animation wrapper keeping WebGL canvas mounted (0 flicker) */}
                <div ref={featuredStageScope} className="w-full">
                  <Furniture3DCanvas
                    modelId={featuredItem.model3d || 'decoracao'}
                    colors={featuredItem.model3dColors}
                    autoRotate={featuredSpin}
                    className="h-56 w-full lg:h-60"
                  />
                </div>

                {/* Animated Bottom Caption Bar + Progress Strip */}
                <div
                  className="border-t backdrop-blur-md"
                  style={{
                    borderColor: 'var(--border-soft)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`caption-${featuredItem.id}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {featuredItem.code && (
                            <span
                              className="shrink-0 whitespace-nowrap rounded px-1.5 py-[1px] font-mono text-[9px] font-bold"
                              style={{
                                backgroundColor: 'var(--accent-tint-15)',
                                color: 'var(--accent-primary)',
                              }}
                            >
                              {featuredItem.code}
                            </span>
                          )}
                          <span className="truncate font-display text-xs font-bold">
                            {featuredItem.title}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                          <StoreBadge store={featuredItem.store} size="xs" />
                          <span>·</span>
                          <strong style={{ color: 'var(--accent-green)' }}>
                            {formatBRL(featuredItem.targetPrice ?? featuredItem.estimatedPrice)}
                          </strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFeaturedColorModalOpen(true)}
                        title="Personalizar cores deste bloco 3D"
                        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-105"
                        style={{
                          borderColor: 'var(--accent-border-30)',
                          backgroundColor: 'var(--accent-tint-15)',
                          color: 'var(--accent-primary)',
                        }}
                      >
                        <Palette className="h-4 w-4" />
                      </button>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Right Scrollable Cards Strip (strictly excludes featured item!) */}
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
              {filteredVitrineItems.length === 0 ? (
                <div
                  className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-10 text-center backdrop-blur-md"
                  style={{
                    borderColor: 'var(--accent-border-30)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <p className="font-display text-sm font-bold">
                    Nenhum item em &ldquo;{vitrineFilter}&rdquo; ainda
                  </p>
                  <button
                    type="button"
                    onClick={() => setVitrineFilter('Todos')}
                    className="retro-btn mt-3 rounded-full px-4 py-1.5 font-mono text-[11px] font-bold text-white"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    Mostrar Todos
                  </button>
                </div>
              ) : carouselItems.length === 0 ? (
                <div
                  className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-10 text-center backdrop-blur-md"
                  style={{
                    borderColor: 'var(--accent-border-30)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <p className="font-display text-sm font-bold">
                    Item único em &ldquo;{vitrineFilter}&rdquo; já está em destaque!
                  </p>
                  <p className="mt-1 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                    Arraste o modelo 3D ao lado ou clique na paleta para personalizar as cores.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-1 items-stretch gap-2">
                    <button
                      type="button"
                      onClick={() => scrollVitrine(-1)}
                      disabled={!vitrineScroll.left}
                      aria-label="Rolar vitrine para a esquerda"
                      className="retro-btn flex w-9 shrink-0 items-center justify-center rounded-2xl transition-all disabled:cursor-not-allowed disabled:opacity-35"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>

                    <div
                      ref={vitrineRef}
                      onScroll={updateVitrineScroll}
                      className="flex flex-1 gap-3 overflow-x-auto scroll-smooth pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      <AnimatePresence mode="popLayout" initial={false}>
                        {carouselItems.map((w, idx) => {
                          const isNext = idx === 0;
                          return (
                            <motion.div
                              layout
                              key={w.id}
                              initial={{ opacity: 0, scale: 0.92, x: 20 }}
                              animate={{ opacity: 1, scale: 1, x: 0 }}
                              exit={{ opacity: 0, scale: 0.9, x: -24 }}
                              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                              onClick={() => promoteToFeatured(w.id)}
                              className="flex w-44 shrink-0 cursor-pointer flex-col justify-between rounded-2xl border p-3 backdrop-blur-md transition-all hover:-translate-y-1"
                              style={{
                                borderColor: isNext
                                  ? 'var(--accent-border-30)'
                                  : 'var(--glass-border)',
                                backgroundColor: 'var(--bg-surface)',
                                boxShadow: isNext
                                  ? '0 10px 24px -10px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.85)'
                                  : '0 8px 20px -10px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255,255,255,0.8)',
                              }}
                            >
                              <div>
                                <div className="mb-2 flex items-center justify-between font-mono text-[10px]">
                                  <span
                                    className="font-bold"
                                    style={{
                                      color: isNext ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                                    }}
                                  >
                                    {isNext ? 'PRÓXIMO' : w.code || w.room}
                                  </span>
                                  <span
                                    className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase text-white"
                                    style={{
                                      backgroundColor:
                                        w.priority === 'alta'
                                          ? '#EF4444'
                                          : w.priority === 'media'
                                          ? '#EAB308'
                                          : '#2563EB',
                                    }}
                                  >
                                    {w.priority === 'alta'
                                      ? 'ALTA'
                                      : w.priority === 'media'
                                      ? 'MÉDIA'
                                      : 'BAIXA'}
                                  </span>
                                </div>
                                <ProductVisual
                                  imageUrl={w.imageUrl}
                            modelId={w.model3d}
                                  colors={w.model3dColors}
                                  onColorsChange={(model3dColors) =>
                                    onUpdateWishlistItem(w.id, { model3dColors })
                                  }
                                  size="lg"
                                  title={w.title}
                                  className="mx-auto w-full"
                                />
                                <p className="mt-2 line-clamp-2 text-xs font-bold leading-tight">
                                  {w.title}
                                </p>
                                <div
                                  className="mt-1.5 font-mono text-[10px]"
                                  style={{ color: 'var(--ink-secondary)' }}
                                >
                                  <StoreBadge store={w.store} size="xs" />
                                </div>
                              </div>
                              <div
                                className="mt-2 flex items-baseline justify-between border-t pt-2 font-mono text-[11px]"
                                style={{ borderColor: 'var(--border-soft)' }}
                              >
                                <span className="font-bold" style={{ color: 'var(--accent-green)' }}>
                                  {formatBRL(w.targetPrice ?? w.estimatedPrice)}
                                </span>
                                <span className="text-[9px]" style={{ color: 'var(--ink-muted)' }}>
                                  PIX
                                </span>
                              </div>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>

                    <button
                      type="button"
                      onClick={() => scrollVitrine(1)}
                      disabled={!vitrineScroll.right}
                      aria-label="Rolar vitrine para a direita"
                      className="retro-btn flex w-9 shrink-0 items-center justify-center rounded-2xl transition-all disabled:cursor-not-allowed disabled:opacity-35"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Clean Footer Counter + View All (no duplicate progress bar) */}
                  <div className="flex items-center justify-end gap-3 px-2 pt-0.5">
                    <span className="shrink-0 font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      Item {featuredIndex + 1} de {filteredVitrineItems.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('wishlist')}
                      className="shrink-0 cursor-pointer font-mono text-[10px] font-bold hover:underline"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      Ver Todos ({state.wishlist.filter((w) => w.status !== 'comprado').length}) →
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </SpotlightCard>
      )}

      {/* ROW 4: Wishlist por Loja / Prioridade (Full or Paired with Rooms below) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        {(state.wishlist.some(w => w.status !== 'comprado')) ? (<StoreBarCard
          state={state}
          accentColor={accentColor}
          activeMonth={activeMonth}
        />) : <EmptyChart title="Cada compra tem seu lugar" description="Cadastre um desejo com sua loja e valor para comparar seus planos de compra." action="Ir para a wishlist" onClick={() => onNavigate('wishlist')} />}
        {(() => {
          const effectiveRoomMode =
            roomViewMode === 'auto'
              ? metrics.hasRoomSpending
                ? 'spending'
                : 'wishlist'
              : roomViewMode;
          const activeRoomList =
            effectiveRoomMode === 'spending'
              ? metrics.spendingRoomData
              : metrics.wishlistRoomData;
          const activeRoomMax = Math.max(...activeRoomList.map((r) => r.value), 1);

          return (
            <SpotlightCard interactive={false} className="h-full p-5">
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                        style={{
                          backgroundColor: 'var(--accent-tint-10)',
                          color: 'var(--accent-primary)',
                        }}
                      >
                        <Heart className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-display text-base font-bold leading-tight">
                          {effectiveRoomMode === 'spending'
                            ? 'Gastos por Cômodo'
                            : 'Wishlist por Cômodo'}
                        </h3>
                        <p
                          className="text-[12px]"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          {effectiveRoomMode === 'spending'
                            ? `Distribuição dos gastos com cômodo em ${formatMonthLabel(activeMonth, 'short')}.`
                            : 'Total planejado (Prazo e PIX) por ambiente da casa.'}
                        </p>
                      </div>
                    </div>

                    <div className="apple-segmented">
                      <button
                        type="button"
                        data-active={effectiveRoomMode === 'wishlist'}
                        onClick={() => setRoomViewMode('wishlist')}
                        className="apple-segmented-btn"
                      >
                        Planejado
                      </button>
                      <button
                        type="button"
                        data-active={effectiveRoomMode === 'spending'}
                        onClick={() => setRoomViewMode('spending')}
                        className="apple-segmented-btn"
                      >
                        Gastos do Mês
                      </button>
                    </div>
                  </div>

                  {!activeRoomList.some((room) => room.count > 0) && (
                    <div className="mb-4 rounded-xl border border-dashed bg-[var(--bg-surface-alt)] p-5 text-center">
                      <p className="mb-3 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                        {effectiveRoomMode === 'spending'
                          ? 'Os lançamentos deste mês ainda não têm cômodo associado. Associe um cômodo no Livro Caixa ou visualize a Wishlist planejada.'
                          : 'Seus planos por cômodo aparecem aqui quando você cadastrar o primeiro item.'}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          effectiveRoomMode === 'spending'
                            ? setRoomViewMode('wishlist')
                            : state.rooms.length
                            ? onNavigate('wishlist')
                            : document.getElementById('room-name')?.focus()
                        }
                        className="retro-btn rounded-xl px-4 py-2 text-xs font-bold text-white"
                        style={{ background: 'var(--accent-primary)' }}
                      >
                        {effectiveRoomMode === 'spending'
                          ? 'Ver Planejado por Cômodo'
                          : state.rooms.length
                          ? 'Cadastrar desejo'
                          : 'Criar primeiro cômodo'}
                      </button>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {activeRoomList.map((item, idx) => {
                      const pct =
                        item.value > 0
                          ? Math.max(5, (item.value / activeRoomMax) * 100)
                          : 0;
                      const barColor = idx === 0 && item.value > 0 ? accentColor : item.color;
                      return (
                        <div key={item.room}>
                          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{
                                  backgroundColor:
                                    item.value > 0 ? barColor : 'var(--border-soft)',
                                }}
                              />
                              <span
                                className="font-semibold"
                                style={{ opacity: item.value > 0 ? 1 : 0.6 }}
                              >
                                {item.room}
                              </span>
                              <span
                                className="font-mono text-[10px]"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                ({item.count} {item.count === 1 ? 'item' : 'itens'})
                              </span>
                            </div>
                            <div className="flex items-baseline gap-2 font-mono">
                              {effectiveRoomMode === 'wishlist' &&
                                item.pix > 0 &&
                                item.pix < item.value && (
                                  <span
                                    className="text-[10px] font-semibold tabular-nums"
                                    style={{ color: 'var(--accent-green)' }}
                                  >
                                    PIX {formatBRL(item.pix)}
                                  </span>
                                )}
                              <span
                                className="font-bold tabular-nums"
                                style={{
                                  color:
                                    item.value > 0
                                      ? 'var(--ink-primary)'
                                      : 'var(--ink-muted)',
                                }}
                              >
                                {formatBRL(item.value)}
                              </span>
                            </div>
                          </div>
                          <div
                            className="h-2 w-full overflow-hidden rounded-full border"
                            style={{
                              borderColor:
                                item.value > 0
                                  ? 'var(--border-strong)'
                                  : 'var(--border-soft)',
                              backgroundColor: 'var(--bg-surface-alt)',
                            }}
                          >
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: barColor,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <RoomManager rooms={state.rooms} onSave={onSaveRoom} />
              </div>
            </SpotlightCard>
          );
        })()}
      </div>

      </>}
      </section>

      {/* Featured 3D Color Customizer Modal */}
      {featuredItem && (
        <Modal
          open={featuredColorModalOpen}
          onClose={() => setFeaturedColorModalOpen(false)}
          title={featuredItem.title}
          subtitle={`PERSONALIZAR CORES 3D // ${FURNITURE_3D_MAP[featuredItem.model3d || 'decoracao']?.label?.toUpperCase()}`}
          maxWidthClass="max-w-3xl"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div
              className="relative flex flex-col justify-between overflow-hidden rounded-2xl border-[1.5px] md:col-span-7"
              style={{
                borderColor: 'var(--border-strong)',
                background:
                  'radial-gradient(circle at 50% 38%, var(--bg-surface) 0%, var(--accent-tint-10) 100%)',
              }}
            >
              <Furniture3DCanvas
                modelId={featuredItem.model3d || 'decoracao'}
                colors={featuredItem.model3dColors}
                autoRotate={featuredSpin}
                className="h-72 w-full md:h-[360px]"
              />
              <div
                className="flex items-center justify-between border-t px-3 py-2 font-mono text-[10px]"
                style={{
                  borderColor: 'var(--border-soft)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <span style={{ color: 'var(--ink-secondary)' }}>
                  Arraste para girar · salva automaticamente
                </span>
                <button
                  type="button"
                  onClick={() => setFeaturedSpin((s) => !s)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 font-bold uppercase"
                  style={{
                    borderColor: 'var(--accent-border-30)',
                    backgroundColor: featuredSpin ? 'var(--accent-primary)' : 'var(--accent-tint-10)',
                    color: featuredSpin ? '#fff' : 'var(--accent-primary)',
                  }}
                >
                  <Rotate3d className="h-3 w-3" />
                  360°
                </button>
              </div>
            </div>
            <ColorLayersPanel
              modelId={featuredItem.model3d || 'decoracao'}
              colors={featuredItem.model3dColors}
              onChange={(model3dColors) =>
                onUpdateWishlistItem(featuredItem.id, { model3dColors })
              }
              className="max-h-[404px] md:col-span-5"
            />
          </div>
        </Modal>
      )}

      </>}
      {/* Budget Settings Modal */}
      <Modal
        open={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        title="Configurar Casa & Orçamento"
        subtitle="Ajuste a identificação da residência e metas mensais"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div>
            <label className="mb-1 block font-mono text-xs font-semibold uppercase">
              Nome / Identificação da Casa
            </label>
            <input
              type="text"
              value={houseName}
              onChange={(e) => setHouseName(e.target.value)}
              className="retro-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              placeholder="Ex: MINHA CASA // APTO 101"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-xs font-semibold uppercase">
              Orçamento Mensal da Casa (R$)
            </label>
            <CurrencyInput
              min={0}
              value={monthlyHomeBudget}
              onValueChange={(value) => setMonthlyHomeBudget(value ?? 0)}
              className="retro-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-xs font-semibold uppercase">
              Reserva de Emergência do Lar (R$)
            </label>
            <CurrencyInput
              min={0}
              value={emergencyReserve}
              onValueChange={(value) => setEmergencyReserve(value ?? 0)}
              className="retro-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
            />
          </div>
          <div><label className="mb-1 block font-mono text-xs font-semibold uppercase">Meta da reserva do lar (R$)</label><CurrencyInput min={0} value={reserveGoal} onValueChange={value => setReserveGoal(value ?? 0)} className="retro-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBudgetModalOpen(false)}
              className="retro-btn rounded-xl px-4 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="retro-btn rounded-xl px-4 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Salvar Alterações
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Credit Card Modal with Live Physical Card Preview */}
      <Modal
        open={cardModalOpen}
        onClose={() => {
          setCardModalOpen(false);
          setEditingCardId(null);
        }}
        title={editingCardId ? 'Editar Cartão de Crédito' : 'Cadastrar Cartão de Crédito'}
        subtitle="Escolha o banco emissor e personalize a cor — o cartão aparece nas faturas e gastos"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveCard} className="space-y-4">
          {/* Live Card Preview */}
          <div className="flex justify-center">
            <CreditCardVisual
              previewOnly
              card={{
                id: 'preview',
                name: cardForm.label || 'Meu Cartão',
                label: cardForm.label || 'Meu Cartão',
                issuer: cardForm.issuer,
                last4: cardForm.last4 || '1234',
                dueDay: cardForm.dueDay,
                closingDay: cardForm.closingDay,
                limit: cardForm.limit,
                color: cardForm.color,
                paidThisMonth: false,
                totalInvoice: 0,
                installmentPortion: 0,
                directPortion: 0,
                utilization: 0,
              }}
            />
          </div>

          {/* Bank / Issuer Selector */}
          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase">
              Empresa / Banco do Cartão *
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {BANK_ISSUERS.map((bank) => {
                const active = cardForm.issuer === bank.id;
                return (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => handleSelectIssuer(bank.id)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all"
                    style={{
                      borderColor: active ? bank.defaultColor : 'var(--border-strong)',
                      backgroundColor: active ? bank.defaultColor : 'var(--bg-surface)',
                      color: active ? '#FFFFFF' : 'var(--ink-primary)',
                      boxShadow: active ? `0 10px 22px -6px ${bank.defaultColor}70` : 'none',
                    }}
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: active
                          ? 'rgba(255,255,255,0.16)'
                          : bank.defaultColor,
                      }}
                    >
                      <BankLogo
                        issuer={bank.id}
                        color={bank.id === 'bb' ? '#F7D117' : '#FFFFFF'}
                        className="h-5 w-6"
                      />
                    </span>
                    <div>
                      <div className="font-display text-xs font-bold">{bank.name}</div>
                      <div className="font-mono text-[9px] opacity-80">
                        {bank.id === 'nubank' ? 'Roxo / Ultravioleta' : 'Azul / Ourocard'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Nome / Apelido do Cartão *
              </label>
              <input
                required
                type="text"
                value={cardForm.label}
                onChange={(e) => setCardForm((f) => ({ ...f, label: e.target.value }))}
                placeholder="Ex: Nubank Casa, Ourocard BB..."
                className="retro-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Final (4 díg.)
              </label>
              <input
                type="text"
                maxLength={4}
                value={cardForm.last4}
                onChange={(e) => setCardForm((f) => ({ ...f, last4: e.target.value }))}
                placeholder="1234"
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Fechamento
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={cardForm.closingDay}
                onChange={(e) =>
                  setCardForm((f) => ({ ...f, closingDay: parseInt(e.target.value) || 1 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Vencimento
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={cardForm.dueDay}
                onChange={(e) =>
                  setCardForm((f) => ({ ...f, dueDay: parseInt(e.target.value) || 10 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Limite (R$)
              </label>
              <CurrencyInput
                min={0}
                value={cardForm.limit}
                onValueChange={(value) =>
                  setCardForm((f) => ({ ...f, limit: value ?? 0 }))
                }
                className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase">
              Cor do Cartão
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {CARD_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCardForm((f) => ({ ...f, color: c.value }))}
                  title={c.label}
                  className="h-8 w-8 cursor-pointer rounded-lg border-[1.5px] transition-transform hover:scale-110"
                  style={{
                    backgroundColor: c.value,
                    borderColor:
                      cardForm.color.toLowerCase() === c.value.toLowerCase()
                        ? 'var(--ink-primary)'
                        : 'transparent',
                    boxShadow:
                      cardForm.color.toLowerCase() === c.value.toLowerCase()
                        ? '2px 2px 0px var(--shadow-retro)'
                        : 'none',
                  }}
                />
              ))}
              <input
                type="color"
                title="Escolher outra cor"
                value={cardForm.color}
                onChange={(e) => setCardForm((f) => ({ ...f, color: e.target.value }))}
                className="h-8 w-10 cursor-pointer rounded-lg border bg-transparent"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setCardModalOpen(false);
                setEditingCardId(null);
              }}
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
              {editingCardId ? 'Salvar Alterações' : 'Salvar Cartão'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Add Purchase to Credit Card Invoice Modal */}
      <Modal
        open={Boolean(purchaseCard)}
        onClose={() => setPurchaseCard(null)}
        title="Adicionar Compra na Fatura"
        subtitle={
          purchaseCard
            ? `${purchaseCard.label} •••• ${purchaseCard.last4} · Vence dia ${purchaseCard.dueDay}`
            : ''
        }
        maxWidthClass="max-w-lg"
      >
        {purchaseCard && (
          <form onSubmit={handleConfirmInvoicePurchase} className="space-y-4">
            <div
              className="flex items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-white"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: purchaseCard.color,
              }}
            >
              <BankLogo
                issuer={purchaseCard.issuer}
                color={purchaseCard.issuer === 'bb' ? '#F7D117' : '#FFFFFF'}
                className="h-6 w-7"
              />
              <div>
                <div className="font-display text-sm font-bold">{purchaseCard.label}</div>
                <div className="font-mono text-[10px] opacity-85">
                  Final •••• {purchaseCard.last4} · Limite {formatBRL(purchaseCard.limit)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Descrição da Compra *
                </label>
                <input
                  required
                  type="text"
                  value={purchaseForm.title}
                  onChange={(e) =>
                    setPurchaseForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="Ex: Mercado, Geladeira, Luminária..."
                  className="retro-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Valor Total (R$) *
                </label>
                <CurrencyInput
                  required
                  min={0.01}
                  value={purchaseForm.amount}
                  onValueChange={(value) =>
                    setPurchaseForm((f) => ({
                      ...f,
                      amount: value ?? 0,
                    }))
                  }
                  placeholder="0,00"
                  className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Parcelas (1 = à vista)
                </label>
                <input
                  type="number"
                  min="1"
                  max="24"
                  value={purchaseForm.installments}
                  onChange={(e) =>
                    setPurchaseForm((f) => ({
                      ...f,
                      installments: Math.max(1, parseInt(e.target.value) || 1),
                    }))
                  }
                  className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Data
                </label>
                <input
                  type="date"
                  value={purchaseForm.date}
                  onChange={(e) =>
                    setPurchaseForm((f) => ({ ...f, date: e.target.value }))
                  }
                  className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Loja / Fornecedor
                </label>
                <StoreSelect
                  value={purchaseForm.store}
                  onChange={(store) => setPurchaseForm((f) => ({ ...f, store }))}
                  customStores={customStores}
                  onAddStore={onAddStore}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Cômodo
                </label>
                <select
                  required
                  value={purchaseForm.room}
                  onChange={(e) =>
                    setPurchaseForm((f) => ({ ...f, room: e.target.value as Room }))
                  }
                  className="retro-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="" disabled>Selecione um cômodo</option>
                  {state.rooms.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Categoria
                </label>
                <select
                  value={purchaseForm.category}
                  onChange={(e) =>
                    setPurchaseForm((f) => ({
                      ...f,
                      category: e.target.value as Category,
                    }))
                  }
                  className="retro-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              className="rounded-xl border px-3 py-2 font-mono text-xs"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-15)',
              }}
            >
              {purchaseForm.installments > 1 ? (
                <span>
                  Lançamento em <strong>Parcelamentos</strong>: {purchaseForm.installments}x de{' '}
                  <strong>
                    {formatBRL(purchaseForm.amount / purchaseForm.installments)}
                  </strong>{' '}
                  neste cartão.
                </span>
              ) : (
                <span>
                  Lançamento à vista na <strong>Fatura Atual</strong> ({formatBRL(purchaseForm.amount)}).
                </span>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPurchaseCard(null)}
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
                Lançar na Fatura
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

function KpiProgress({ value, label }: { value: number; label: string }) {
  const reduced = useReducedMotion();
  const percent = Math.max(0, Math.min(100, value));
  return (
    <div className="mt-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-1.5 overflow-hidden rounded-full"
        style={{ background: 'var(--bg-inset)' }}
      >
        <motion.div
          initial={{ width: reduced ? percent + '%' : '0%' }}
          animate={{ width: percent + '%' }}
          transition={{ duration: reduced ? 0 : 0.65, ease: 'easeOut' }}
          className="h-full rounded-full"
          style={{ background: 'var(--accent-primary)' }}
        />
      </div>
    </div>
  );
}
