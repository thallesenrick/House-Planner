import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import {
  Box,
  Database,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Heart,
  LayoutDashboard,
  Menu,
  PanelLeft,
  Plus,
  ReceiptText,
  RotateCcw,
  Settings,
  Search,
  X,
} from 'lucide-react';
import { Category, NavTab, Transaction } from './types';
import { CATEGORIES, getPaymentMethods } from './data/seed';
import { GRADIENT_PRESETS, getGradientPreset, gradientFill, type GradientPresetId } from './data/appearance';
import { SidebarQuickControls } from './components/SidebarQuickControls';
import { useCasaStore } from './hooks/useCasaStore';
import { CommandPalette } from './components/CommandPalette';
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
    title: 'Visão geral',
    subtitle: 'Central de gestão da sua casa: cartões, contas fixas, gastos por categoria, vitrine 3D e ambientes',
  },
  cards: { title: 'Carteira', subtitle: 'Gerencie cartões, faturas, parcelamentos e limites' },
  'house-bills': { title: 'Contas de casa', subtitle: 'Energia, água e internet organizadas por mês' },
  wishlist: {
    title: 'Desejos',
    subtitle: 'Lista de desejos com preços no PIX, modelos 3D e conversão rápida em compra',
  },
  products: {
    title: 'Produtos',
    subtitle: 'Inventário de itens já adquiridos, garantias, status e organização por cômodo',
  },
};

export function App() {
  const reducedMotion = useReducedMotion();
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
  const [roomsFocusToken, setRoomsFocusToken] = useState(0);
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
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const settingsRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(value => !value);
      }
      if (event.key === 'Escape') { setMobileDrawerOpen(false); setSettingsOpen(false); }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  const darkMode = state.settings.themeMode === 'dark';
  const activeGradient = getGradientPreset(state.settings.accentGradient);
  const accentColor = activeGradient.color;

  const handleSelectGradient = (gradientId: GradientPresetId) => {
    const preset = getGradientPreset(gradientId);
    updateSettings({ accentGradient: preset.id, accentColor: preset.color });
  };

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
    const luminance = [r, g, b].map(value => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }).reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index], 0);
    root.style.setProperty('--accent-solid-contrast', (luminance + 0.05) / 0.0592 > 1.05 / (luminance + 0.05) ? '#111827' : '#ffffff');
    root.style.setProperty('--accent-contrast', '#ffffff');
    root.style.setProperty('--accent-gradient', gradientFill(activeGradient));
    root.style.setProperty('--accent-gradient-start', activeGradient.start);
    root.style.setProperty('--accent-gradient-end', activeGradient.end);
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
  }, [darkMode, accentColor, activeGradient]);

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
    color: string;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Visão geral', shortLabel: 'Início', icon: LayoutDashboard, color: '#007AFF' },
    {
      id: 'cards',
      label: 'Carteira',
      shortLabel: 'Carteira',
      icon: CreditCard,
      color: '#5E5CE6',
      badge: state.cards.length > 0 ? state.cards.length : undefined,
    },
    { id: 'house-bills', label: 'Contas de casa', shortLabel: 'Contas', icon: ReceiptText, color: '#FF9500' },
    {
      id: 'wishlist',
      label: 'Desejos',
      shortLabel: 'Desejos',
      icon: Heart,
      color: '#FF2D55',
      badge: activeWishlistCount,
    },
    {
      id: 'products',
      label: 'Produtos',
      shortLabel: 'Produtos',
      icon: Box,
      color: '#34C759',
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

  const currentPageMeta = PAGE_META[activeTab];

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div className="sidebar-content flex h-full flex-col justify-between overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div>
        {/* macOS Tahoe 26 Floating Glass Sidebar Header */}
        <div
          className={`sidebar-brand flex h-15 items-center ${
            collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3.5'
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
              className="h-8 w-8 shrink-0 transition-transform duration-200 hover:scale-105"
            />
            {!collapsed && (
              <div className="min-w-0">
                <div className="sidebar-brand-title font-display text-[15px] font-semibold leading-tight tracking-[-0.02em]">
                  MORA
                </div>
                <p className="sidebar-brand-sub truncate text-[11.5px] font-medium leading-tight">
                  {state.settings.houseName || 'Minha Casa'}
                </p>
              </div>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Fechar menu"
              className="sidebar-header-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          ) : !collapsed ? (
            <button
              type="button"
              onClick={toggleSidebar}
              title="Recolher barra lateral"
              aria-label="Recolher barra lateral"
              className="sidebar-header-btn hidden h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors lg:flex"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Clean iOS 26 / macOS Tahoe Navigation List */}
        <div className="sidebar-navigation">
          <nav aria-label="Menu principal" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <motion.button
                  key={item.id}
                  aria-current={active ? 'page' : undefined}
                  aria-label={
                    collapsed
                      ? `${item.label}${item.badge !== undefined ? `, ${item.badge}` : ''}`
                      : undefined
                  }
                  type="button"
                  whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  onClick={() => handleSelectTab(item.id)}
                  title={
                    collapsed
                      ? `${item.label}${item.badge !== undefined ? ` (${item.badge})` : ''}`
                      : undefined
                  }
                  className={`sidebar-nav-item group relative flex w-full cursor-pointer items-center text-[13.5px] font-medium transition-colors ${
                    collapsed
                      ? 'justify-center px-0 py-2.5'
                      : 'justify-between gap-2.5 px-3 py-2'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={isMobile ? 'activeMobileSidebarPill' : 'activeSidebarPill'}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="apple-sidebar-active absolute inset-0"
                    />
                  )}

                  <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                    <Icon className="sidebar-nav-icon h-[18px] w-[18px] shrink-0" />
                    {!collapsed && (
                      <span
                        className={`sidebar-item-label truncate ${
                          active ? 'font-semibold' : ''
                        }`}
                      >
                        {item.label}
                      </span>
                    )}
                  </span>

                  {!collapsed && item.badge !== undefined && (
                    <span className="sidebar-count relative z-10 text-[12px] font-medium tabular-nums">
                      {item.badge}
                    </span>
                  )}

                  {collapsed && item.badge !== undefined && item.badge > 0 && (
                    <span
                      className="sidebar-collapsed-badge absolute top-1 right-1 z-10 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9.5px] font-semibold text-white tabular-nums"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    >
                      {item.badge}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Minimal macOS 26 Liquid Glass Footer */}
      <div className="sidebar-bottom">
        <button
          type="button"
          onClick={handleOpenNewTx}
          title="Novo gasto"
          className={`btn-shimmer sidebar-primary-cta flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold transition-transform active:scale-[0.97] ${
            collapsed ? 'h-10 w-10 mx-auto p-0' : 'px-4 py-2.5'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Novo gasto</span>}
        </button>

        <SidebarQuickControls
          dark={darkMode}
          collapsed={collapsed}
          activeGradientId={activeGradient.id}
          onThemeChange={() => updateSettings({ themeMode: darkMode ? 'light' : 'dark' })}
          onGradientChange={handleSelectGradient}
        />

        <div
          className={`sidebar-sync-row flex items-center gap-2 px-1.5 text-[11px] ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 rounded-full ${syncStatus === 'saving' ? 'animate-pulse' : ''}`}
              style={{
                backgroundColor:
                  syncStatus === 'saving' ? 'var(--accent-amber)' : 'var(--accent-green)',
              }}
            />
            {!collapsed && <span>{syncStatus === 'saving' ? 'Salvando…' : 'Sincronizado'}</span>}
          </span>
          {!collapsed && lastSavedAt && <span className="tabular-nums opacity-75">{lastSavedAt}</span>}
        </div>
      </div>
    </div>
  );

  return (
    <PrivacyProvider hideValues={hideValues} toggleHideValues={toggleHideValues}>
    <MotionConfig reducedMotion="user">
    <a href="#main-content" className="skip-link">Ir para o conteúdo</a>
      <div className="app-shell relative flex min-h-screen w-full overflow-x-clip">
        <div className="app-backdrop pointer-events-none fixed inset-0 z-0" aria-hidden="true"><div className="app-backdrop-image" /></div>
        {/* macOS Tahoe 26 Floating Liquid Glass Sidebar */}
        <motion.aside
          aria-label="Navegação lateral"
          data-collapsed={sidebarCollapsed}
          className="apple-sidebar-chrome sticky top-3 z-30 hidden shrink-0 lg:block"
          initial={false}
          animate={{
            width: sidebarCollapsed ? '68px' : '226px',
          }}
          transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 34 }}
        >
          {renderSidebarContent(sidebarCollapsed, false)}
        </motion.aside>

        {/* MOBILE FLOATING LIQUID GLASS SIDEBAR DRAWER */}
        <AnimatePresence>
          {mobileDrawerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md lg:hidden"
            >
              <motion.aside
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: 'spring', stiffness: 400, damping: 36 }}
                onClick={(e) => e.stopPropagation()}
                className="glass-popover m-3 h-[calc(100%-24px)] w-[264px] overflow-hidden rounded-[26px]"
              >
                {renderSidebarContent(false, true)}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        {/* RIGHT SHELL: FLOATING LIQUID GLASS TOPBAR + CONTENT WORKSPACE + QUIET FOOTER */}
        <div className="workspace-shell relative z-10 flex min-w-0 flex-1 flex-col">
          {/* Floating macOS Tahoe 26 Top AppBar — Perfectly aligned on top-3 baseline with Floating Sidebar */}
          <div className="topbar-float-wrap sticky top-0 z-20 px-3 pt-3 sm:px-6 lg:px-8">
            <header className="apple-topbar-chrome mx-auto flex h-[60px] w-full max-w-[1440px] items-center">
              <div className="toolbar-inner flex w-full items-center justify-between gap-3 px-4 sm:px-5">
              {/* Left: Native macOS PanelLeft Sidebar Toggle + Page Title */}
              <div className="toolbar-location flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(true)}
                  aria-label="Abrir menu lateral"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/[0.06] dark:hover:bg-white/[0.09] lg:hidden"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  <Menu className="h-[18px] w-[18px]" />
                </button>

                {sidebarCollapsed && (
                  <>
                    <button
                      type="button"
                      onClick={toggleSidebar}
                      title="Mostrar barra lateral"
                      aria-label="Mostrar barra lateral"
                      aria-expanded={!sidebarCollapsed}
                      className="hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/[0.06] dark:hover:bg-white/[0.09] lg:flex"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      <PanelLeft className="h-[18px] w-[18px]" />
                    </button>

                    <span
                      aria-hidden="true"
                      className="hidden h-4 w-px lg:block"
                      style={{ backgroundColor: 'var(--chrome-hairline)' }}
                    />
                  </>
                )}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.14 }}
                    className="flex min-w-0 items-center gap-2"
                  >
                    <span className="toolbar-section-icon" aria-hidden="true">
                      {React.createElement(navItems.find(item => item.id === activeTab)!.icon, { className: 'h-4 w-4' })}
                    </span>
                    <span className="truncate font-display text-[15px] font-semibold tracking-tight sm:text-[16px]">
                      {currentPageMeta.title}
                    </span>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right: Quick Action Pill + Apple Liquid Glass Grouped Control Capsule */}
              <div className="relative flex shrink-0 items-center gap-2" ref={settingsRef}>
                <button type="button" onClick={() => setCommandOpen(true)} className="toolbar-search" aria-label="Buscar telas e ações (Ctrl K)">
                  <Search size={16} /><span className="hidden sm:inline">Buscar no MORA</span><kbd className="hidden md:inline">⌘ K / Ctrl K</kbd>
                </button>

                <div className="liquid-glass-capsule flex items-center gap-0.5 rounded-full p-1">
                  <button
                    type="button"
                    onClick={toggleHideValues}
                    title={hideValues ? 'Mostrar valores' : 'Ocultar valores'}
                    aria-label={hideValues ? 'Mostrar valores' : 'Ocultar valores'}
                    aria-pressed={hideValues}
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all hover:bg-black/[0.06] active:scale-90 dark:hover:bg-white/[0.10]"
                    style={{
                      backgroundColor: hideValues ? 'var(--accent-tint-15)' : 'transparent',
                      color: hideValues ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                    }}
                  >
                    {hideValues ? <EyeOff className="h-[15px] w-[15px]" /> : <Eye className="h-[15px] w-[15px]" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettingsOpen((o) => !o)}
                    title="Central de Controle"
                    aria-label="Configurações"
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all hover:bg-black/[0.06] active:scale-90 dark:hover:bg-white/[0.10]"
                    style={{
                      backgroundColor: settingsOpen ? 'var(--accent-primary)' : 'transparent',
                      color: settingsOpen ? '#ffffff' : 'var(--ink-secondary)',
                    }}
                  >
                    <Settings
                      className={`h-[15px] w-[15px] transition-transform duration-300 ${
                        settingsOpen ? 'rotate-90' : ''
                      }`}
                    />
                  </button>
                </div>

                <AnimatePresence>
                  {settingsOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                      className="glass-popover absolute top-full right-0 z-50 mt-3 w-80 overflow-hidden rounded-[28px]"
                    >
                      {/* Apple Control Center Header */}
                      <div
                        className="flex items-center justify-between border-b px-5 py-3.5"
                        style={{
                          borderColor: 'var(--border-soft)',
                        }}
                      >
                        <span className="flex items-center gap-2 font-display text-[14px] font-semibold tracking-tight">
                          <Settings className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                          Central de Controle
                        </span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--accent-tint-10)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          MORA
                        </span>
                      </div>

                      <div className="space-y-4 p-4">
                        {/* Gradient Appearance Picker */}
                        <div>
                          <span
                            className="mb-2 block text-[11px] font-semibold"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            Gradiente de destaque
                          </span>
                          <div className="grid grid-cols-3 gap-2">
                            {GRADIENT_PRESETS.map((preset) => {
                              const selected = preset.id === activeGradient.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() => handleSelectGradient(preset.id)}
                                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition-all"
                                  style={{
                                    borderColor: selected ? preset.color : 'var(--border-soft)',
                                    background: selected ? 'var(--accent-tint-10)' : 'var(--bg-surface-alt)',
                                  }}
                                >
                                  <span
                                    className="h-6 w-10 rounded-full shadow-xs"
                                    style={{ background: gradientFill(preset) }}
                                  />
                                  <span className="text-[11px] font-semibold">{preset.name}</span>
                                </button>
                              );
                            })}
                          </div>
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
          </div>

          {/* Main Balanced Content Workspace (flex-1 keeps footer always pinned to bottom) */}
          <main id="main-content" tabIndex={-1} className="workspace-content relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-4 pt-5 pb-28 sm:px-7 sm:pt-6 lg:px-10 lg:pb-14">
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
                    roomsFocusToken={roomsFocusToken}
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
                      setRoomsFocusToken(value => value + 1);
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
                      setRoomsFocusToken(value => value + 1);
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

          {/* Minimal Apple Status Footer */}
          <footer className="relative z-[5] mt-auto px-4 pt-2 pb-24 sm:px-6 lg:px-8 lg:pb-6">
            <div
              className="mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-2 border-t pt-4 text-[11px] sm:flex-row sm:items-center"
              style={{ borderColor: 'var(--border-soft)', color: 'var(--ink-muted)' }}
            >
              <span>© {new Date().getFullYear()} MORA · Gestor completo do seu lar</span>
              <span role="status" className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    syncStatus === 'saving' ? 'animate-pulse' : ''
                  }`}
                  style={{
                    backgroundColor:
                      syncStatus === 'saving' ? 'var(--accent-amber)' : 'var(--accent-green)',
                  }}
                />
                {syncStatus === 'saving'
                  ? 'Salvando alterações…'
                  : syncStatus === 'saved_db'
                  ? `Salvo localmente${lastSavedAt ? ` · ${lastSavedAt}` : ''}`
                  : 'Salvo no navegador'}
              </span>
            </div>
          </footer>
        </div>

        {/* iOS 26 / iPadOS 26 Floating Liquid Glass Dock */}
        <nav className="liquid-glass-chrome fixed right-3 bottom-3 left-3 z-40 flex items-center justify-around rounded-full p-1.5 lg:hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleSelectTab(item.id)}
                className="relative flex flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold transition-colors"
                style={{
                  color: active ? '#ffffff' : 'var(--ink-secondary)',
                }}
              >
                {active && (
                  <motion.span
                    layoutId="appleMobileDockLens"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-full"
                    style={{
                      backgroundColor: 'var(--accent-tint-15)',
                      boxShadow: 'inset 0 0.5px 0 rgba(255,255,255,0.55)',
                    }}
                  />
                )}
                <Icon className="relative z-10 h-[17px] w-[17px]" />
                <span className="relative z-10">{item.shortLabel}</span>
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
    <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} onNavigate={handleSelectTab}
      onNewExpense={handleOpenNewTx} onAppearance={() => {
        setSidebarCollapsed(false);
        if (window.innerWidth < 1024) setMobileDrawerOpen(true);
      }} />
    </MotionConfig>
    </PrivacyProvider>
  );
}

export default App;
