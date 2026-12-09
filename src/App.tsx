import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Heart,
  LayoutDashboard,
  Menu,
  Moon,
  Palette,
  Plus,
  ReceiptText,
  RotateCcw,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { Category, NavTab, Transaction } from './types';
import { ACCENT_PRESETS, CATEGORIES, getPaymentMethods } from './data/seed';
import { useCasaStore } from './hooks/useCasaStore';
import { ClickSpark, ShinyText } from './components/reactbits';
import { CasaLogo, buildCasaLogoSvgString } from './components/CasaLogo';
import { setCustomStoresRegistry } from './components/StoreBadge';
import { DashboardView } from './components/DashboardView';
import { CardsView } from './components/CardsView';
import { HouseBillsView } from './components/HouseBillsView';
import { WishlistView } from './components/WishlistView';
import { ProductsView } from './components/ProductsView';
import { Modal } from './components/Modal';
import { CurrencyInput } from './components/CurrencyInput';
import { PrivacyProvider } from './contexts/PrivacyContext';
import { TRANSACTION_STATUS_OPTIONS } from './utils/status';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 22, g: 163, b: 74 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function darkenHex(hex: string, factor = 0.86): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r * factor), clamp(g * factor), clamp(b * factor)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

const SIDEBAR_STORAGE_KEY = 'casa_os_sidebar_collapsed';
const PRIVACY_STORAGE_KEY = 'mora_hide_values';

const PAGE_META: Record<NavTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard MORA',
    subtitle: 'Central de gestão da sua casa: cartões, contas fixas, gastos por categoria, vitrine 3D e ambientes',
  },
  cards: { title: 'Cartões', subtitle: 'Gerencie cartões, faturas, parcelamentos e limites' },
  'house-bills': { title: 'Contas de casa', subtitle: 'Energia, água e internet organizadas por mês' },
  wishlist: {
    title: 'Wishlist',
    subtitle: 'Lista de desejos com preços no PIX, modelos 3D e conversão rápida em compra',
  },
  products: {
    title: 'Produtos',
    subtitle: 'Inventário de itens já adquiridos, garantias, status e organização por cômodo',
  },
};

export function App() {
  const {
    state,
    syncStatus,
    lastSavedAt,
    updateSettings,
    addCard,
    updateCard,
    deleteCard,
    toggleCardPaid,
    importCardStatement,
    markStatementPaid,
    addCardEntry,
    updateHouseAccount,
    upsertHouseBill,
    markHouseBillPaid,
    addTransaction,
    updateTransaction,
    addInstallment,
    addWishlistItem,
    updateWishlistItem,
    deleteWishlistItem,
    convertWishlistToPurchase,
    addProduct,
    updateProduct,
    deleteProduct,
    addCustomStore,
    saveRoom,
    resetDemoData,
    exportJSON,
  } = useCasaStore();

  // Keep global StoreBadge logo registry synced with user's custom stores
  setCustomStoresRegistry(state.customStores);
  const customStores = state.customStores || [];

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [quickTxModalOpen, setQuickTxModalOpen] = useState(false);
  const [quickTxForm, setQuickTxForm] = useState<{
    title: string;
    amount: number;
    type: 'expense' | 'income';
    date: string;
    category: Category;
    room: string;
    paymentMethod: string;
    status: Transaction['status'];
    notes: string;
  }>(() => ({
    title: '',
    amount: 0,
    type: 'expense',
    date: new Date().toLocaleDateString('sv-SE'),
    category: 'Outros',
    room: '',
    paymentMethod: 'PIX',
    status: 'pendente',
    notes: '',
  }));
  const [hideValues, setHideValues] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PRIVACY_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const settingsRef = useRef<HTMLDivElement>(null);

  const darkMode = state.settings.themeMode === 'dark';
  const accentColor = state.settings.accentColor || '#16A34A';

  const toggleHideValues = () => {
    setHideValues((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PRIVACY_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Apply light/dark theme + global custom accent CSS variables across all screens
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const { r, g, b } = hexToRgb(accentColor);
    root.style.setProperty('--accent-primary', accentColor);
    root.style.setProperty('--accent-primary-hover', darkenHex(accentColor, 0.88));
    root.style.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, ${darkMode ? 0.36 : 0.24})`);
    root.style.setProperty('--accent-ring', `rgba(${r}, ${g}, ${b}, ${darkMode ? 0.28 : 0.20})`);
    root.style.setProperty('--bg-accent-wash', `rgba(${r}, ${g}, ${b}, ${darkMode ? 0.11 : 0.08})`);
    root.style.setProperty('--accent-tint-06', `rgba(${r}, ${g}, ${b}, ${darkMode ? 0.09 : 0.06})`);
    root.style.setProperty('--accent-tint-10', `rgba(${r}, ${g}, ${b}, ${darkMode ? 0.14 : 0.10})`);
    root.style.setProperty('--accent-tint-15', `rgba(${r}, ${g}, ${b}, ${darkMode ? 0.20 : 0.14})`);
    root.style.setProperty('--accent-border-30', `rgba(${r}, ${g}, ${b}, ${darkMode ? 0.40 : 0.28})`);
    root.style.setProperty(
      '--spotlight-color',
      `rgba(${r}, ${g}, ${b}, ${darkMode ? 0.18 : 0.12})`
    );
    root.style.setProperty(
      '--grid-hover',
      `rgba(${r}, ${g}, ${b}, ${darkMode ? 0.11 : 0.075})`
    );

    // Update browser tab favicon dynamically to match the active accent color
    const svgStr = buildCasaLogoSvgString(accentColor);
    const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      iconLink.type = 'image/svg+xml';
      document.head.appendChild(iconLink);
    }
    iconLink.href = dataUri;
  }, [darkMode, accentColor]);

  // Close settings dropdown on outside click
  useEffect(() => {
    if (!settingsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [settingsOpen]);

  const paymentMethods = getPaymentMethods(state.cards);

  const activeWishlistCount = state.wishlist.filter((w) => w.status !== 'comprado').length;

  const navItems: {
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Início', icon: LayoutDashboard },
    { id: 'cards', label: 'Cartões', shortLabel: 'Cartões', icon: CreditCard },
    { id: 'house-bills', label: 'Contas de casa', shortLabel: 'Contas', icon: ReceiptText },
    {
      id: 'wishlist',
      label: 'Wishlist',
      shortLabel: 'Wishlist',
      icon: Heart,
      badge: activeWishlistCount,
    },
    {
      id: 'products',
      label: 'Produtos',
      shortLabel: 'Produtos',
      icon: Box,
      badge: state.products.length,
    },
  ];

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenNewTx = () => {
    setMobileDrawerOpen(false);
    setQuickTxForm({
      title: '',
      amount: 0,
      type: 'expense',
      date: new Date().toLocaleDateString('sv-SE'),
      category: 'Outros',
      room: state.rooms[0] ?? '',
      paymentMethod: paymentMethods[0] ?? 'PIX',
      status: 'pendente',
      notes: '',
    });
    setQuickTxModalOpen(true);
  };

  const handleSaveQuickTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTxForm.title.trim() || quickTxForm.amount <= 0) return;
    addTransaction({
      title: quickTxForm.title.trim(),
      amount: quickTxForm.amount,
      type: quickTxForm.type,
      date: quickTxForm.date,
      category: quickTxForm.category,
      room: quickTxForm.room,
      paymentMethod: quickTxForm.paymentMethod,
      status: quickTxForm.status,
      notes: quickTxForm.notes.trim() || undefined,
    });
    setQuickTxModalOpen(false);
  };

  const handleReset = () => {
    if (window.confirm('Limpar todos os cadastros e começar um caderno vazio?')) {
      resetDemoData();
    }
  };

  const toggleDarkMode = () => {
    updateSettings({ themeMode: darkMode ? 'light' : 'dark' });
  };

  const currentPageMeta = PAGE_META[activeTab];

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-3.5 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div>
        {/* Brand Logo in Sidebar */}
        <div
          className={`mb-7 flex items-center ${
            collapsed ? 'justify-center' : 'justify-between gap-2 px-1'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectTab('dashboard')}
            title="MORA — Gestor de Casa"
            className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
          >
            <CasaLogo
              color={accentColor}
              className="h-10 w-10 shrink-0 transition-transform hover:scale-105"
            />
            {!collapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="font-display text-base font-extrabold tracking-tight">
                    MORA
                  </span>
                  <span
                    className="rounded-full border px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase"
                    style={{
                      borderColor: 'var(--accent-border-30)',
                      backgroundColor: 'var(--accent-tint-10)',
                    }}
                  >
                    <ShinyText text="GESTOR DE CASA" />
                  </span>
                </div>
                <p
                  className="truncate font-mono text-[9.5px] tracking-wider uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {state.settings.houseName || 'Minha Casa'}
                </p>
              </div>
            )}
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Fechar menu"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--ink-secondary)',
              }}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Section */}
        {!collapsed && (
          <span
            className="mb-2 block px-3 font-mono text-[10px] font-bold tracking-widest uppercase"
            style={{ color: 'var(--ink-muted)' }}
          >
            Navegação
          </span>
        )}

        <nav aria-label="Menu principal" className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                title={
                  collapsed
                    ? `${item.label}${item.badge !== undefined ? ` (${item.badge})` : ''}`
                    : undefined
                }
                className={`group relative flex w-full cursor-pointer items-center rounded-2xl text-xs font-semibold transition-all ${
                  collapsed
                    ? 'justify-center px-2 py-3'
                    : 'justify-between gap-2.5 px-3.5 py-2.5'
                } ${!active ? 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]' : ''}`}
                style={{
                  color: active ? '#ffffff' : 'var(--ink-secondary)',
                }}
              >
                {active && (
                  <motion.span
                    layoutId={isMobile ? 'activeMobileSidebarPill' : 'activeSidebarPill'}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-2xl"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      boxShadow:
                        '0 10px 22px -6px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.35)',
                    }}
                  />
                )}

                <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                  <Icon
                    className="h-4 w-4 shrink-0 transition-transform group-hover:scale-105"
                    style={{ color: active ? '#ffffff' : 'var(--accent-primary)' }}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>

                {!collapsed && item.badge !== undefined && (
                  <span
                    className="relative z-10 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                    style={{
                      backgroundColor: active
                        ? 'rgba(255,255,255,0.22)'
                        : 'var(--accent-tint-10)',
                      color: active ? '#ffffff' : 'var(--accent-primary)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}

                {collapsed && item.badge !== undefined && item.badge > 0 && (
                  <span
                    className="absolute top-1.5 right-1.5 z-10 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[8.5px] font-bold text-white"
                    style={{
                      backgroundColor: active ? 'rgba(0,0,0,0.35)' : 'var(--accent-primary)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Sidebar Action + Sync Status */}
      <div className="mt-6 space-y-3 border-t pt-4" style={{ borderColor: 'var(--border-soft)' }}>
        <button
          type="button"
          onClick={handleOpenNewTx}
          title="Novo gasto"
          className={`retro-btn btn-shimmer flex w-full items-center justify-center gap-2 rounded-full text-xs font-bold text-white ${
            collapsed ? 'h-10 p-0' : 'px-4 py-2.5'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Novo gasto</span>}
        </button>

        <div
          className={`flex items-center gap-2 px-1 font-mono text-[9.5px] ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
          style={{ color: 'var(--ink-muted)' }}
        >
          <span className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${syncStatus === 'saving' ? 'animate-pulse' : ''}`}
              style={{
                backgroundColor:
                  syncStatus === 'saving' ? 'var(--accent-amber)' : 'var(--accent-green)',
              }}
            />
            {!collapsed && <span>{syncStatus === 'saving' ? 'Salvando…' : 'Auto-save'}</span>}
          </span>
          {!collapsed && lastSavedAt && <span>{lastSavedAt}</span>}
        </div>
      </div>
    </div>
  );

  return (
    <PrivacyProvider hideValues={hideValues} toggleHideValues={toggleHideValues}>
    <ClickSpark
      sparkColor={accentColor}
      sparkSize={11}
      sparkRadius={20}
      sparkCount={8}
      duration={380}
    >
      <div className="relative flex min-h-screen w-full overflow-x-clip">
        {/* Luminous Atmospheric Liquid-Glass Aurora Backdrop (0% CPU, GPU composited) */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div
            className="aurora-orb absolute -top-28 -left-24 h-[520px] w-[520px] rounded-full blur-[110px]"
            style={{ backgroundColor: accentColor, opacity: darkMode ? 0.18 : 0.15 }}
          />
          <div
            className="aurora-orb absolute top-16 -right-24 h-[480px] w-[480px] rounded-full blur-[120px]"
            style={{
              backgroundColor: darkMode ? '#3b82f6' : '#818cf8',
              opacity: darkMode ? 0.14 : 0.14,
              animationDelay: '-5s',
            }}
          />
          <div
            className="aurora-orb absolute -bottom-32 left-1/3 h-[540px] w-[540px] rounded-full blur-[130px]"
            style={{
              backgroundColor: accentColor,
              opacity: darkMode ? 0.14 : 0.12,
              animationDelay: '-10s',
            }}
          />
          {/* Whisper-soft architectural glass grid */}
          <div
            className="absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                'linear-gradient(to right, var(--grid-stroke) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-stroke) 1px, transparent 1px)',
              backgroundSize: '56px 56px',
            }}
          />
        </div>

        {/* DESKTOP RETRACTABLE LIQUID-GLASS SIDEBAR */}
        <aside
          aria-label="Navegação lateral"
          className="sticky top-0 z-30 hidden h-screen shrink-0 border-r backdrop-blur-2xl transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block"
          style={{
            width: sidebarCollapsed ? '84px' : '256px',
            borderColor: 'var(--border-soft)',
            backgroundColor: darkMode
              ? 'rgba(9, 13, 22, 0.72)'
              : 'rgba(255, 255, 255, 0.72)',
          }}
        >
          <button
            type="button"
            onClick={toggleSidebar}
            title={sidebarCollapsed ? 'Expandir barra lateral' : 'Retrair barra lateral'}
            aria-label={sidebarCollapsed ? 'Expandir barra lateral' : 'Retrair barra lateral'}
            aria-expanded={!sidebarCollapsed}
            className="retro-btn absolute top-6 -right-3.5 z-40 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full"
            style={{
              backgroundColor: 'var(--bg-surface-solid)',
              color: 'var(--accent-primary)',
            }}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>

          {renderSidebarContent(sidebarCollapsed, false)}
        </aside>

        {/* MOBILE SLIDE-OVER SIDEBAR DRAWER */}
        <AnimatePresence>
          {mobileDrawerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm lg:hidden"
            >
              <motion.aside
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                className="h-full w-[268px] border-r backdrop-blur-2xl"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: darkMode
                    ? 'rgba(12, 17, 29, 0.96)'
                    : 'rgba(255, 255, 255, 0.96)',
                }}
              >
                {renderSidebarContent(false, true)}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        {/* RIGHT SHELL: TOPBAR + WORKSPACE + FOOTER */}
        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          {/* Sticky Translucent Liquid-Glass Topbar */}
          <header
            className="sticky top-0 z-20 border-b backdrop-blur-2xl"
            style={{
              borderColor: 'var(--border-soft)',
              backgroundColor: darkMode
                ? 'rgba(9, 13, 22, 0.62)'
                : 'rgba(244, 247, 252, 0.68)',
            }}
          >
            <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-7 lg:px-10">
              {/* Left: Mobile menu button + Dynamic Page Title & Subtitle */}
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(true)}
                  aria-label="Abrir menu lateral"
                  className="retro-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full lg:hidden"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Menu className="h-4 w-4" />
                </button>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="min-w-0"
                  >
                    <h1 className="truncate font-display text-lg font-extrabold leading-tight tracking-tight sm:text-xl">
                      {currentPageMeta.title}
                    </h1>
                    <p
                      className="hidden truncate text-xs sm:block"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {currentPageMeta.subtitle}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right: Privacy Eye Toggle + Theme Quick Toggle + Settings Gear Button */}
              <div className="relative flex shrink-0 items-center gap-2" ref={settingsRef}>
                <button
                  type="button"
                  onClick={toggleHideValues}
                  title={hideValues ? 'Mostrar valores na dashboard' : 'Ocultar valores na dashboard'}
                  aria-label={hideValues ? 'Mostrar valores' : 'Ocultar valores'}
                  aria-pressed={hideValues}
                  className="retro-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: hideValues ? 'var(--accent-tint-15)' : 'var(--bg-surface)',
                    color: hideValues ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  {hideValues ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={toggleDarkMode}
                  title={darkMode ? 'Mudar para Glass Claro' : 'Mudar para Glass Escuro'}
                  aria-label={darkMode ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
                  className="retro-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setSettingsOpen((o) => !o)}
                  title="Configurações"
                  aria-label="Configurações"
                  className="retro-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: settingsOpen ? 'var(--accent-primary)' : 'var(--bg-surface)',
                    color: settingsOpen ? '#ffffff' : 'var(--accent-primary)',
                  }}
                >
                  <Settings
                    className={`h-4.5 w-4.5 transition-transform duration-300 ${
                      settingsOpen ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {settingsOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="glass-popover absolute top-full right-0 z-50 mt-3 w-80 overflow-hidden rounded-3xl"
                    >
                      {/* Dropdown Header */}
                      <div
                        className="flex items-center justify-between border-b px-4 py-3"
                        style={{
                          borderColor: 'var(--border-soft)',
                          backgroundColor: 'var(--accent-tint-10)',
                        }}
                      >
                        <span className="flex items-center gap-2 font-display text-sm font-bold">
                          <Settings className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                          Configurações
                        </span>
                        <span
                          className="font-mono text-[10px] font-bold uppercase"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          MORA
                        </span>
                      </div>

                      <div className="space-y-4 p-4">
                        {/* 1. Theme Selector */}
                        <div>
                          <span
                            className="mb-2 block font-mono text-[10px] font-bold tracking-wider uppercase"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            Tema da Interface
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => updateSettings({ themeMode: 'light' })}
                              className="retro-btn flex items-center justify-center gap-1.5 rounded-full py-2 font-mono text-[11px] font-bold"
                              style={{
                                backgroundColor: !darkMode
                                  ? 'var(--accent-primary)'
                                  : 'var(--bg-surface-alt)',
                                color: !darkMode ? '#ffffff' : 'var(--ink-primary)',
                              }}
                            >
                              <Sun className="h-3.5 w-3.5" />
                              Glass Claro
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSettings({ themeMode: 'dark' })}
                              className="retro-btn flex items-center justify-center gap-1.5 rounded-full py-2 font-mono text-[11px] font-bold"
                              style={{
                                backgroundColor: darkMode
                                  ? 'var(--accent-primary)'
                                  : 'var(--bg-surface-alt)',
                                color: darkMode ? '#ffffff' : 'var(--ink-primary)',
                              }}
                            >
                              <Moon className="h-3.5 w-3.5" />
                              Glass Escuro
                            </button>
                          </div>
                        </div>

                        {/* 2. Accent Color Picker */}
                        <div className="border-t pt-3.5" style={{ borderColor: 'var(--border-soft)' }}>
                          <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold tracking-wider uppercase">
                            <span
                              className="flex items-center gap-1.5"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              <Palette
                                className="h-3.5 w-3.5"
                                style={{ color: 'var(--accent-primary)' }}
                              />
                              Cor de Destaque
                            </span>
                            <span style={{ color: 'var(--ink-muted)' }}>
                              {ACCENT_PRESETS.find(
                                (p) => p.value.toLowerCase() === accentColor.toLowerCase()
                              )?.label.replace(' (Padrão)', '') || 'Personalizada'}
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-2">
                            {ACCENT_PRESETS.map((preset) => {
                              const selected =
                                accentColor.toLowerCase() === preset.value.toLowerCase();
                              const shortName = preset.label.replace(' (Padrão)', '');
                              return (
                                <button
                                  key={preset.value}
                                  type="button"
                                  title={preset.label}
                                  onClick={() => updateSettings({ accentColor: preset.value })}
                                  className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-1 transition-all hover:scale-105"
                                  style={{
                                    borderColor: selected
                                      ? 'var(--accent-primary)'
                                      : 'var(--border-soft)',
                                    backgroundColor: 'var(--bg-surface)',
                                    boxShadow: selected
                                      ? '0 0 0 2px var(--accent-ring)'
                                      : 'none',
                                  }}
                                >
                                  <span
                                    className="flex h-7 w-full items-center justify-center rounded-lg border border-black/15"
                                    style={{ backgroundColor: preset.value }}
                                  >
                                    {selected && (
                                      <Check className="h-3.5 w-3.5 text-white drop-shadow" />
                                    )}
                                  </span>
                                  <span
                                    className="w-full truncate text-center font-mono text-[9px] font-bold tracking-tight"
                                    style={{ color: 'var(--ink-secondary)' }}
                                  >
                                    {shortName}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          <label
                            className="mt-2.5 flex cursor-pointer items-center justify-between rounded-xl border px-3 py-1.5 font-mono text-[11px] font-semibold"
                            style={{
                              borderColor: 'var(--border-soft)',
                              backgroundColor: 'var(--accent-tint-10)',
                            }}
                          >
                            <span>Cor Personalizada</span>
                            <input
                              type="color"
                              value={accentColor}
                              onChange={(e) => updateSettings({ accentColor: e.target.value })}
                              className="h-6 w-11 cursor-pointer rounded border bg-transparent"
                              style={{ borderColor: 'var(--border-strong)' }}
                            />
                          </label>
                        </div>

                        {/* 3. Local Database Info */}
                        <div className="border-t pt-3.5" style={{ borderColor: 'var(--border-soft)' }}>
                          <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold tracking-wider uppercase">
                            <span
                              className="flex items-center gap-1.5"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              <Database
                                className="h-3.5 w-3.5"
                                style={{ color: 'var(--accent-primary)' }}
                              />
                              Banco de Dados Local
                            </span>
                            <span
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px]"
                              style={{
                                backgroundColor: 'var(--accent-tint-15)',
                                color: 'var(--accent-primary)',
                              }}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  syncStatus === 'saving' ? 'animate-pulse' : ''
                                }`}
                                style={{
                                  backgroundColor:
                                    syncStatus === 'saving'
                                      ? 'var(--accent-amber)'
                                      : 'var(--accent-green)',
                                }}
                              />
                              {syncStatus === 'saving'
                                ? 'Salvando'
                                : syncStatus === 'saved_db'
                                ? 'Conectado'
                                : 'Navegador'}
                            </span>
                          </div>

                          <div
                            className="space-y-1 rounded-xl border p-2.5 font-mono text-[10px]"
                            style={{
                              borderColor: 'var(--accent-border-30)',
                              backgroundColor: 'var(--accent-tint-15)',
                            }}
                          >
                            <div className="flex justify-between">
                              <span style={{ color: 'var(--ink-secondary)' }}>Arquivo local:</span>
                              <span className="font-bold">data/casa-db.json</span>
                            </div>
                            <div className="flex justify-between">
                              <span style={{ color: 'var(--ink-secondary)' }}>
                                Último auto-save:
                              </span>
                              <span className="font-bold">{lastSavedAt || 'Sincronizado'}</span>
                            </div>
                            <div className="flex justify-between">
                              <span style={{ color: 'var(--ink-secondary)' }}>Registros:</span>
                              <span className="font-bold">
                                {state.wishlist.length} wish · {state.transactions.length} lanç. ·{' '}
                                {state.products.length} prod.
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span style={{ color: 'var(--ink-secondary)' }}>
                                Cartões / Parcelas:
                              </span>
                              <span className="font-bold">
                                {state.cards.length} cartões · {state.installments.length} parc.
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 4. Backup & Reload Actions */}
                        <div
                          className="grid grid-cols-2 gap-2 border-t pt-3.5"
                          style={{ borderColor: 'var(--border-soft)' }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              exportJSON();
                              setSettingsOpen(false);
                            }}
                            className="retro-btn inline-flex items-center justify-center gap-1.5 rounded-xl py-2 font-mono text-[11px] font-bold"
                            style={{
                              backgroundColor: 'var(--accent-tint-15)',
                              color: 'var(--accent-primary)',
                            }}
                          >
                            <Download className="h-3.5 w-3.5" />
                            Backup JSON
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSettingsOpen(false);
                              handleReset();
                            }}
                            className="retro-btn inline-flex items-center justify-center gap-1.5 rounded-xl py-2 font-mono text-[11px] font-bold"
                            style={{
                              backgroundColor: 'var(--bg-surface-alt)',
                              color: 'var(--accent-berry)',
                            }}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reload Base
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </header>

          {/* Main Balanced Content Workspace (flex-1 keeps footer always pinned to bottom) */}
          <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-4 pt-5 pb-28 sm:px-7 sm:pt-6 lg:px-10 lg:pb-14">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {activeTab === 'cards' && <CardsView state={state} onAddCard={addCard} onUpdateCard={updateCard} onImport={importCardStatement} onPaid={markStatementPaid} onAddEntry={addCardEntry} />}
                {activeTab === 'house-bills' && <HouseBillsView state={state} onSaveAccount={updateHouseAccount} onSaveBill={upsertHouseBill} onPaid={markHouseBillPaid} />}
                {activeTab === 'dashboard' && (
                  <DashboardView
                    state={state}
                    onSaveRoom={saveRoom}
                    accentColor={accentColor}
                    onNavigate={handleSelectTab}
                    onOpenNewTx={handleOpenNewTx}
                    onAddCard={addCard}
                    onUpdateCard={updateCard}
                    onDeleteCard={deleteCard}
                    onToggleCardPaid={toggleCardPaid}
                    onAddTransaction={addTransaction}
                    onUpdateTransaction={updateTransaction}
                    onAddInstallment={addInstallment}
                    onUpdateWishlistItem={updateWishlistItem}
                    onUpdateSettings={updateSettings}
                    customStores={customStores}
                    onAddStore={addCustomStore}
                  />
                )}

                {activeTab === 'wishlist' && (
                  <WishlistView
                    wishlist={state.wishlist}
                    rooms={state.rooms}
                    onManageRooms={() => {
                      setActiveTab('dashboard');
                      requestAnimationFrame(() => document.getElementById('room-name')?.focus());
                    }}
                    paymentMethods={paymentMethods}
                    customStores={customStores}
                    onAddStore={addCustomStore}
                    onAdd={addWishlistItem}
                    onUpdate={updateWishlistItem}
                    onDelete={deleteWishlistItem}
                    onConvertToPurchase={convertWishlistToPurchase}
                  />
                )}

                {activeTab === 'products' && (
                  <ProductsView
                    products={state.products}
                    rooms={state.rooms}
                    onManageRooms={() => {
                      setActiveTab('dashboard');
                      requestAnimationFrame(() => document.getElementById('room-name')?.focus());
                    }}
                    paymentMethods={paymentMethods}
                    customStores={customStores}
                    onAddStore={addCustomStore}
                    onAdd={addProduct}
                    onUpdate={updateProduct}
                    onDelete={deleteProduct}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>

          {/* Footer follows the selected accent color */}
          <footer
            className="relative z-[5] mt-auto pt-10 pb-28 text-white lg:pb-8"
            style={{ backgroundColor: accentColor }}
          >
            <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-7 lg:px-10">
              <div className="flex flex-col justify-between gap-7 sm:flex-row sm:items-start">
                <div className="flex items-start gap-3">
                  <CasaLogo color={accentColor} className="h-10 w-10 shrink-0 drop-shadow-sm" />
                  <div>
                    <div className="font-display text-2xl font-extrabold leading-none tracking-tight">
                      MORA
                    </div>
                    <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-white/85">
                      Gestor completo da sua casa — contas, cartões, finanças, ambientes e conquistas em um só lugar.
                    </p>
                  </div>
                </div>
                <nav
                  aria-label="Navegação do rodapé"
                  className="flex flex-wrap gap-x-5 gap-y-3 text-xs font-semibold"
                >
                  {navItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className="cursor-pointer text-white/90 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                      {item.label}
                    </button>
                  ))}
                </nav>
              </div>
              <div className="mt-8 flex flex-col justify-between gap-3 border-t border-white/25 pt-5 font-mono text-[10px] text-white/85 sm:flex-row sm:items-center">
                <span>© {new Date().getFullYear()} MORA · Gestor completo do seu lar.</span>
                <span role="status" className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 shrink-0 rounded-full bg-white ${
                      syncStatus === 'saving' ? 'animate-pulse' : ''
                    }`}
                  />
                  {syncStatus === 'saving'
                    ? 'Salvando alterações…'
                    : syncStatus === 'saved_db'
                    ? `Dados salvos neste computador${lastSavedAt ? ` · ${lastSavedAt}` : ''}`
                    : 'Dados salvos neste navegador'}
                </span>
              </div>
            </div>
          </footer>
        </div>

        {/* Mobile Floating Liquid-Glass Dock */}
        <nav className="glass-popover fixed right-3 bottom-3 left-3 z-40 flex items-center justify-around rounded-full p-1.5 lg:hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className="flex flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-full py-2 font-mono text-[10px] font-bold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-primary)' : 'transparent',
                  color: active ? '#ffffff' : 'var(--ink-secondary)',
                }}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
        {/* Quick New Expense / Income Modal */}
        <Modal
          open={quickTxModalOpen}
          onClose={() => setQuickTxModalOpen(false)}
          title="Novo Gasto / Entrada"
          subtitle="Registre rapidamente um lançamento financeiro da casa"
          maxWidthClass="max-w-lg"
        >
          <form onSubmit={handleSaveQuickTx} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(['expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setQuickTxForm((f) => ({ ...f, type: t }))}
                  className="retro-btn rounded-xl py-2 font-mono text-xs font-bold"
                  style={{
                    backgroundColor:
                      quickTxForm.type === t ? 'var(--accent-primary)' : 'var(--bg-surface-alt)',
                    color: quickTxForm.type === t ? '#ffffff' : 'var(--ink-secondary)',
                  }}
                >
                  {t === 'expense' ? 'Despesa' : 'Entrada'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Descrição *
                </label>
                <input
                  required
                  type="text"
                  value={quickTxForm.title}
                  onChange={(e) => setQuickTxForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Ex: Mercado, Uber, Salário..."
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
                  value={quickTxForm.amount}
                  onValueChange={(v) => setQuickTxForm((f) => ({ ...f, amount: v ?? 0 }))}
                  className="retro-input w-full rounded-xl px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Data
                </label>
                <input
                  type="date"
                  required
                  value={quickTxForm.date}
                  onChange={(e) => setQuickTxForm((f) => ({ ...f, date: e.target.value }))}
                  className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Categoria
                </label>
                <select
                  value={quickTxForm.category}
                  onChange={(e) =>
                    setQuickTxForm((f) => ({ ...f, category: e.target.value as Category }))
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
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Pagamento
                </label>
                <select
                  value={quickTxForm.paymentMethod}
                  onChange={(e) =>
                    setQuickTxForm((f) => ({ ...f, paymentMethod: e.target.value }))
                  }
                  className="retro-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  {paymentMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Cômodo
                </label>
                <select
                  value={quickTxForm.room}
                  onChange={(e) => setQuickTxForm((f) => ({ ...f, room: e.target.value }))}
                  className="retro-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="">Geral / Sem cômodo</option>
                  {state.rooms.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                  Status
                </label>
                <select
                  value={quickTxForm.status}
                  onChange={(e) =>
                    setQuickTxForm((f) => ({
                      ...f,
                      status: e.target.value as Transaction['status'],
                    }))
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
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickTxModalOpen(false)}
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
                Salvar Lançamento
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </ClickSpark>
    </PrivacyProvider>
  );
}

export default App;
