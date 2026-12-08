import { CurrencyInput } from './CurrencyInput';
import { RoomManager, EmptyChart } from './RoomManager';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  Box,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard as CreditCardIcon,
  Heart,
  Layers,
  Palette,
  Pause,
  Play,
  Plus,
  Rotate3d,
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
import {
  AnimatedListItem,
  BlurText,
  CountUp,
  SpotlightCard,
} from './reactbits';
import {
  CATEGORY_COLORS,
  formatBRL,
  formatDateBR,
  ROOM_BADGE_COLORS,
} from '../utils/format';
import { Modal } from './Modal';
import {
  ColorLayersPanel,
  FURNITURE_3D_MAP,
  Furniture3DCanvas,
  Furniture3DThumb,
} from './furniture3d';
import { StoreBadge } from './StoreBadge';
import { StoreSelect } from './StoreSelect';
import {
  CategoryDonutCard,
  OrganicLineCard,
  StoreBarCard,
} from './DashboardCharts';
import { HeroRoom3D } from './HeroRoom3D';
import { BANK_ISSUERS, BankLogo } from './BankLogo';
import { CreditCardSummary, CreditCardVisual } from './CreditCardVisual';

interface DashboardViewProps {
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
  const reducedMotion = useReducedMotion();
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [houseName, setHouseName] = useState(state.settings.houseName);
  const [monthlyHomeBudget, setMonthlyHomeBudget] = useState(
    state.settings.monthlyHomeBudget
  );
  const [emergencyReserve, setEmergencyReserve] = useState(
    state.settings.emergencyReserve
  );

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

  const VITRINE_FILTERS = [
    'Todos',
    'Cozinha',
    'Sala',
    'Quarto',
    'Escritório',
    'Decoração',
    'Lavanderia',
  ] as const;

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

  const activeMonth = useMemo(() => {
    const dates = state.transactions.map((t) => t.date.slice(0, 7)).sort().reverse();
    return dates[0] || new Date().toISOString().slice(0, 7);
  }, [state.transactions]);

  const metrics = useMemo(() => {
    const monthTxs = state.transactions.filter((t) => t.date.startsWith(activeMonth));
    const monthExpenses = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);
    const monthIncomes = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);

    const activePlans = state.installments.filter(
      (p) => p.paidInstallments < p.totalInstallments
    );
    const monthlyInstallmentsTotal = activePlans.reduce(
      (acc, p) => acc + p.totalAmount / p.totalInstallments,
      0
    );
    const remainingInstallmentsTotal = activePlans.reduce(
      (acc, p) =>
        acc + (p.totalAmount / p.totalInstallments) * (p.totalInstallments - p.paidInstallments),
      0
    );

    const cardInvoices = state.cards.map((card) => {
      const cardInstallments = activePlans
        .filter((p) => p.card === card.name)
        .reduce((acc, p) => acc + p.totalAmount / p.totalInstallments, 0);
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
        catMap[p.category] = (catMap[p.category] || 0) + p.totalAmount / p.totalInstallments;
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

    // Group records using the rooms created by the user.
    const roomMap: Record<string, { value: number; count: number }> = {};
    state.rooms.forEach((r) => {
      roomMap[r] = { value: 0, count: 0 };
    });

    if (hasRealSpending) {
      monthTxs
        .filter((t) => t.type === 'expense')
        .forEach((t) => {
          (roomMap[t.room] ??= { value: 0, count: 0 }).value += t.amount;
          roomMap[t.room].count += 1;
        });
      activePlans.forEach((p) => {
        (roomMap[p.room] ??= { value: 0, count: 0 }).value += p.totalAmount / p.totalInstallments;
        roomMap[p.room].count += 1;
      });
    } else {
      activeWish.forEach((w) => {
        (roomMap[w.room] ??= { value: 0, count: 0 }).value += w.estimatedPrice;
        roomMap[w.room].count += 1;
      });
    }

    const roomData = state.rooms.map((room) => ({
      room,
      value: Number(roomMap[room].value.toFixed(2)),
      count: roomMap[room].count,
      color: ROOM_BADGE_COLORS[room] || '#575248',
    })).sort((a, b) => b.value - a.value);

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
      categoryData,
      roomData,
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

  return (
    <div className="dashboard-motion space-y-6">
      {/* HERO BANNER — Left Title & Pill CTAs + Right Live 3D Cozy Living Room */}
      <div className="hero-stage grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
        <div className="relative z-10 lg:col-span-5">
          <div
            className="mb-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider"
            style={{
              borderColor: 'var(--accent-border-30)',
              backgroundColor: 'var(--accent-tint-10)',
              color: 'var(--accent-primary)',
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            />
            Painel Financeiro // {state.settings.houseName || 'Minha Casa'}
          </div>

          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[42px] lg:leading-[1.1]">
            <BlurText text="Visão Geral da Casa" />
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed sm:text-[15px]" style={{ color: 'var(--ink-secondary)' }}>
            Controle consolidado de saldos, faturas de cartão, parcelas ativas e planejamento da sua lista de compras.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenNewTx}
              className="retro-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Plus className="h-4 w-4" />
              Novo Gasto / Entrada
            </button>
            <button
              type="button"
              onClick={() => {
                setHouseName(state.settings.houseName);
                setMonthlyHomeBudget(state.settings.monthlyHomeBudget);
                setEmergencyReserve(state.settings.emergencyReserve);
                setBudgetModalOpen(true);
              }}
              className="retro-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--accent-tint-15)',
                color: 'var(--ink-primary)',
              }}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
              Orçamento da Casa
            </button>
          </div>
        </div>

        {/* Live 3D Cozy Living Room Vignette reacting to Accent Color */}
        <motion.div initial={reducedMotion ? false : { opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }} className="hero-showcase relative isolate min-w-0 lg:col-span-7">
          <div aria-hidden="true" className="hero-orbit hero-orbit-one" />
          <div aria-hidden="true" className="hero-orbit hero-orbit-two" />
          <HeroRoom3D accentColor={accentColor} className="h-[320px] w-full sm:h-[400px] xl:h-[460px]" />
          <button type="button" onClick={() => onNavigate('wishlist')} className="hero-float hero-float-one retro-card flex items-center gap-3 rounded-2xl p-3 text-left sm:p-4">
            <span className="hero-float-icon"><Heart className="h-5 w-5" /></span>
            <span><span className="block font-mono text-[9px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>Sua próxima conquista</span><span className="mt-1 block text-xs font-bold sm:text-sm">{state.wishlist.filter(item => item.status !== 'comprado').length} desejos para o seu lar</span></span>
          </button>
          <button type="button" onClick={() => document.getElementById('room-name')?.focus()} className="hero-float hero-float-two retro-card flex items-center gap-2.5 rounded-2xl p-3 text-left sm:p-4">
            <span className="hero-float-icon"><Box className="h-5 w-5" /></span>
            <span><span className="block text-xs font-bold sm:text-sm">{state.rooms.length} {state.rooms.length === 1 ? 'ambiente' : 'ambientes'}</span><span className="mt-1 block font-mono text-[9px]" style={{ color: 'var(--ink-muted)' }}>Uma casa com a sua cara</span></span>
          </button>
          <span aria-hidden="true" className="hero-spark hero-spark-one">✦</span>
          <span aria-hidden="true" className="hero-spark hero-spark-two">✧</span>
          <div className="hero-scene-caption pointer-events-none absolute inset-x-0 bottom-3 text-center font-mono text-[9px] uppercase tracking-[.2em]" style={{ color: 'var(--ink-muted)' }}>Seu espaço, novas possibilidades</div>
        </motion.div>
      </div>

      {/* 4 KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SpotlightCard
          className="cursor-pointer p-4 sm:p-5"
          onClick={() => {
            setHouseName(state.settings.houseName);
            setMonthlyHomeBudget(state.settings.monthlyHomeBudget);
            setEmergencyReserve(state.settings.emergencyReserve);
            setBudgetModalOpen(true);
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-green)',
              }}
            >
              <Wallet className="h-3.5 w-3.5" />
            </span>
            <span className="font-mono text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Saldo Livre do Mês
            </span>
          </div>
          <div
            className="mt-2.5 font-mono text-2xl font-bold tracking-tight"
            style={{
              color: metrics.freeBalance >= 0 ? 'var(--accent-green)' : 'var(--accent-berry)',
            }}
          >
            <CountUp to={metrics.freeBalance} currency />
          </div>
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
              <span>Uso do orçamento</span>
              <span className="font-bold">{metrics.budgetPercent.toFixed(0)}%</span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full border"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface-alt)',
              }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${metrics.budgetPercent}%`,
                  backgroundColor:
                    metrics.budgetPercent > 88
                      ? 'var(--accent-berry)'
                      : metrics.budgetPercent > 70
                      ? 'var(--accent-amber)'
                      : 'var(--accent-green)',
                }}
              />
            </div>
          </div>
        </SpotlightCard>

        <SpotlightCard
          className="cursor-pointer p-4 sm:p-5"
          onClick={() => (state.cards.length === 0 ? openNewCardModal() : onNavigate('installments'))}
        >
          <div className="flex items-center gap-2">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: 'var(--accent-primary)',
              }}
            >
              <CreditCardIcon className="h-3.5 w-3.5" />
            </span>
            <span className="font-mono text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Faturas em Aberto
            </span>
          </div>
          <div className="mt-2.5 font-mono text-2xl font-bold tracking-tight" style={{ color: 'var(--accent-primary)' }}>
            <CountUp to={metrics.openInvoicesTotal} currency />
          </div>
          <div className="mt-2.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Cartões cadastrados: <strong className="font-mono">{state.cards.length}</strong>
          </div>
          <p className="mt-0.5 font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
            {state.cards.length === 0
              ? 'Clique para cadastrar seu primeiro cartão'
              : `${metrics.cardInvoices.filter((c) => !c.paidThisMonth).length} de ${metrics.cardInvoices.length} em aberto`}
          </p>
        </SpotlightCard>

        <SpotlightCard
          className="cursor-pointer p-4 sm:p-5"
          onClick={() => onNavigate('installments')}
        >
          <div className="flex items-center gap-2">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-10)',
                color: '#d4941e',
              }}
            >
              <Layers className="h-3.5 w-3.5" />
            </span>
            <span className="font-mono text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Parcelas no Mês
            </span>
          </div>
          <div className="mt-2.5 font-mono text-2xl font-bold tracking-tight">
            <CountUp to={metrics.monthlyInstallmentsTotal} currency />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs" style={{ color: 'var(--ink-secondary)' }}>
            <span>Saldo a quitar:</span>
            <span className="font-mono font-bold">
              {formatBRL(metrics.remainingInstallmentsTotal)}
            </span>
          </div>
          <p className="mt-0.5 font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
            {metrics.activePlansCount} compra(s) parcelada(s) ativa(s)
          </p>
        </SpotlightCard>

        <SpotlightCard
          className="cursor-pointer p-4 sm:p-5"
          onClick={() => onNavigate('wishlist')}
        >
          <div className="flex h-full items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-lg border"
                  style={{
                    borderColor: 'var(--accent-border-30)',
                    backgroundColor: 'var(--accent-tint-10)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Heart className="h-3.5 w-3.5" />
                </span>
                <span className="font-mono text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--ink-secondary)' }}>
                  Wishlist da Casa
                </span>
              </div>
              <div className="mt-2.5 font-mono text-2xl font-bold tracking-tight">
                <CountUp to={metrics.wishlistTotal} currency />
              </div>
              <div className="mt-2.5 flex items-center gap-2 text-xs" style={{ color: 'var(--accent-green)' }}>
                <span>No PIX:</span>
                <span className="font-mono font-bold">{formatBRL(metrics.wishlistPixTotal)}</span>
              </div>
              <p className="mt-0.5 font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                {metrics.activeWishCount} itens · {metrics.wishlistHighCount} prioridade alta
              </p>
            </div>
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--accent-tint-15)',
                color: 'var(--accent-primary)',
              }}
            >
              <ChevronRight className="h-4 w-4" />
            </span>
          </div>
        </SpotlightCard>
      </div>

      {/* VITRINE 3D DA CASA — Filter Pills + Left Featured Live 3D Stage + Right Carousel */}
      {state.wishlist.filter((w) => w.status !== 'comprado').length > 0 && (
        <SpotlightCard
          interactive={false}
          className="p-5"
          style={{
            backgroundImage: 'linear-gradient(var(--accent-tint-15), var(--accent-tint-15))',
          }}
        >
          {/* Header Row: Title + Room Filter Pills */}
          <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-start gap-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[1.5px]"
                style={{
                  borderColor: 'var(--accent-border-30)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--accent-primary)',
                }}
              >
                <Box className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight">
                  Vitrine 3D da Casa
                </h2>
                <p className="font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Explore o modelo 3D do móvel ou eletrodoméstico, inspecione em 360° e personalize cores.
                </p>
              </div>
            </div>

            {/* Room / Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {VITRINE_FILTERS.map((tab) => {
                const active = vitrineFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setVitrineFilter(tab);
                      setFeaturedWishId(null);
                    }}
                    className="cursor-pointer rounded-full border px-3 py-1 font-mono text-[11px] font-bold transition-all"
                    style={{
                      borderColor: active ? 'var(--accent-primary)' : 'var(--border-strong)',
                      backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-surface)',
                      color: active ? '#ffffff' : 'var(--ink-primary)',
                    }}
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
                                <Furniture3DThumb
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

      {/* ROW 3: Faturas & Cartões da Casa (Left) + Gastos por Categoria Donut (Right) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        <SpotlightCard interactive={false} className="h-full p-5">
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
        </SpotlightCard>

        {(state.transactions.some(t => t.type === 'expense' && t.date.startsWith(activeMonth)) || state.installments.some(p => p.paidInstallments < p.totalInstallments) || state.wishlist.some(w => w.status !== 'comprado')) ? (<CategoryDonutCard
          state={state}
          accentColor={accentColor}
          activeMonth={activeMonth}
        />) : <EmptyChart title="Distribuição do orçamento" description="Adicione seu primeiro lançamento para descobrir como o orçamento se distribui." action="Cadastrar lançamento" onClick={onOpenNewTx} />}
      </div>

      {/* ROW 4: Linhas: PIX vs. Valor Total (Left) + Barras: Total por Loja (Right) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        {(state.wishlist.some(w => w.status !== 'comprado') || state.installments.some(p => p.paidInstallments < p.totalInstallments)) ? (<OrganicLineCard
          state={state}
          accentColor={accentColor}
          activeMonth={activeMonth}
        />) : <EmptyChart title="Planos que ganham forma" description="Seus desejos e parcelamentos vão desenhar este gráfico. Comece cadastrando um item." action="Ir para a wishlist" onClick={() => onNavigate('wishlist')} />}
        {(state.wishlist.some(w => w.status !== 'comprado')) ? (<StoreBarCard
          state={state}
          accentColor={accentColor}
          activeMonth={activeMonth}
        />) : <EmptyChart title="Cada compra tem seu lugar" description="Cadastre um desejo com sua loja e valor para comparar seus planos de compra." action="Ir para a wishlist" onClick={() => onNavigate('wishlist')} />}
      </div>

      {/* ROW 5: Histórico Recente de Registros (Left) + Wishlist por Cômodo (Right) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        <SpotlightCard interactive={false} className="h-full p-5">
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
                  onClick={() => onNavigate('ledger')}
                  className="retro-btn shrink-0 rounded-full px-3 py-1 font-mono text-[11px] font-bold"
                  style={{ backgroundColor: 'var(--accent-tint-15)', color: 'var(--accent-primary)' }}
                >
                  Ver Planilha ({state.transactions.length})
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
                        {tx.model3d ? (
                          <Furniture3DThumb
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
        </SpotlightCard>

        {/* Wishlist grouped by the user's rooms. */}
        <SpotlightCard interactive={false} className="h-full p-5">
          <div className="flex h-full flex-col justify-between">
            <div>
              <div className="mb-4 flex items-start gap-2.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px]"
                  style={{
                    borderColor: 'var(--accent-border-30)',
                    backgroundColor: 'var(--accent-tint-15)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Heart className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold leading-tight">
                    {metrics.hasRealSpending ? 'Gastos por Cômodo' : 'Wishlist por Cômodo'}
                  </h3>
                  <p className="font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                    {metrics.hasRealSpending
                      ? 'Distribuição atual por ambiente da casa.'
                      : 'Total planejado por ambiente da casa.'}
                  </p>
                </div>
              </div>

              {!metrics.roomData.some(room => room.count > 0) && <div className="bg-[var(--bg-surface-alt)] rounded-xl border border-dashed p-6 text-center">
                <p className="mb-4 text-sm">Seus planos por cômodo aparecem aqui quando você cadastrar o primeiro item.</p>
                <button type="button" onClick={() => state.rooms.length ? onNavigate('wishlist') : document.getElementById('room-name')?.focus()} className="retro-btn rounded-xl px-4 py-2 text-sm font-bold" style={{ background: 'var(--accent-primary)', color: 'white' }}>{state.rooms.length ? 'Cadastrar desejo' : 'Criar primeiro cômodo'}</button>
              </div>}
              <div className="space-y-2.5">
                {metrics.roomData.map((item, idx) => {
                  const pct =
                    item.value > 0
                      ? Math.max(5, (item.value / metrics.maxRoomValue) * 100)
                      : 0;
                  const barColor = idx === 0 && item.value > 0 ? accentColor : item.color;
                  return (
                    <div key={item.room}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: item.value > 0 ? barColor : 'var(--border-soft)',
                            }}
                          />
                          <span
                            className="font-semibold"
                            style={{ opacity: item.value > 0 ? 1 : 0.6 }}
                          >
                            {item.room}
                          </span>
                          <span className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                            ({item.count} {item.count === 1 ? 'item' : 'itens'})
                          </span>
                        </div>
                        <span
                          className="font-mono font-bold tabular-nums"
                          style={{
                            color: item.value > 0 ? 'var(--ink-primary)' : 'var(--ink-muted)',
                          }}
                        >
                          {formatBRL(item.value)}
                        </span>
                      </div>
                      <div
                        className="h-2 w-full overflow-hidden rounded-full border"
                        style={{
                          borderColor:
                            item.value > 0 ? 'var(--border-strong)' : 'var(--border-soft)',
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
      </div>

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
