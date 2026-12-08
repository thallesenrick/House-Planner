import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Box,
  Check,
  Database,
  Download,
  Heart,
  Layers,
  LayoutDashboard,
  Moon,
  Palette,
  RotateCcw,
  Settings,
  Sun,
  TableProperties,
} from 'lucide-react';
import { NavTab } from './types';
import { ACCENT_PRESETS, getPaymentMethods } from './data/seed';
import { useCasaStore } from './hooks/useCasaStore';
import { ClickSpark, ShinyText } from './components/reactbits';
import { CasaLogo, buildCasaLogoSvgString } from './components/CasaLogo';
import { setCustomStoresRegistry } from './components/StoreBadge';
import { DashboardView } from './components/DashboardView';
import { LedgerView } from './components/LedgerView';
import { InstallmentsView } from './components/InstallmentsView';
import { WishlistView } from './components/WishlistView';
import { ProductsView } from './components/ProductsView';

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
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addInstallment,
    updateInstallment,
    payOneInstallment,
    deleteInstallment,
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
  const [openTxFromDashboard, setOpenTxFromDashboard] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  const darkMode = state.settings.themeMode === 'dark';
  const accentColor = state.settings.accentColor || '#16A34A';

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

  const activeInstallmentsCount = state.installments.filter(
    (p) => p.paidInstallments < p.totalInstallments
  ).length;
  const activeWishlistCount = state.wishlist.filter((w) => w.status !== 'comprado').length;

  const navItems: {
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Início', icon: LayoutDashboard },
    {
      id: 'ledger',
      label: 'Planilha',
      shortLabel: 'Planilha',
      icon: TableProperties,
      badge: state.transactions.length,
    },
    {
      id: 'installments',
      label: 'Parcelamentos',
      shortLabel: 'Parcelas',
      icon: Layers,
      badge: activeInstallmentsCount,
    },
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

  const handleOpenNewTx = () => {
    if (!state.rooms.length) {
      setActiveTab('dashboard');
      requestAnimationFrame(() => document.getElementById('room-name')?.focus());
      return;
    }
    setActiveTab('ledger');
    setOpenTxFromDashboard(true);
  };

  const handleReset = () => {
    if (window.confirm('Limpar todos os cadastros e começar um caderno vazio?')) {
      resetDemoData();
    }
  };

  const toggleDarkMode = () => {
    updateSettings({ themeMode: darkMode ? 'light' : 'dark' });
  };

  return (
    <ClickSpark
      sparkColor={accentColor}
      sparkSize={11}
      sparkRadius={20}
      sparkCount={8}
      duration={380}
    >
      <div className="relative flex min-h-screen w-full flex-col overflow-x-clip">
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

        {/* Sticky Translucent Liquid-Glass Navigation Bar */}
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-2xl"
          style={{
            borderColor: 'var(--border-soft)',
            backgroundColor: darkMode
              ? 'rgba(9, 13, 22, 0.62)'
              : 'rgba(244, 247, 252, 0.64)',
          }}
        >
          <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-7 lg:px-10 xl:px-12">
            {/* Brand Logo */}
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex shrink-0 cursor-pointer items-center gap-2.5 text-left"
            >
              <CasaLogo
                color={accentColor}
                className="h-10 w-10 shrink-0 transition-transform hover:scale-105"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="font-display text-base font-extrabold tracking-tight sm:text-lg">
                    CASA.OS
                  </span>
                  <span
                    className="hidden rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase md:inline-block"
                    style={{
                      borderColor: 'var(--accent-border-30)',
                      backgroundColor: 'var(--accent-tint-10)',
                    }}
                  >
                    <ShinyText text="GLASS 3.0" />
                  </span>
                </div>
                <p
                  className="hidden whitespace-nowrap font-mono text-[10px] tracking-wider uppercase xl:block"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Planilha & Inventário do Lar
                </p>
              </div>
            </button>

            {/* Desktop Floating Frosted Pill Navigation */}
            <nav className="glass-pill hidden shrink-0 items-center gap-1 rounded-full p-1.5 lg:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className="relative flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-colors"
                    style={{
                      color: active ? '#ffffff' : 'var(--ink-secondary)',
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="activeNavPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full"
                        style={{
                          backgroundColor: 'var(--accent-primary)',
                          boxShadow: '0 8px 20px -4px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.35)',
                        }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5 whitespace-nowrap">
                      <Icon
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: active ? '#ffffff' : 'var(--accent-primary)' }}
                      />
                      <span>{item.label}</span>
                      {item.badge !== undefined && (
                        <span
                          className="ml-0.5 rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold"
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
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Single Clean Frosted Circular Settings Gear Button */}
            <div className="relative flex shrink-0 items-center" ref={settingsRef}>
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
                      <span className="font-mono text-[10px] font-bold uppercase" style={{ color: 'var(--ink-secondary)' }}>
                        CASA.OS
                      </span>
                    </div>

                    <div className="space-y-4 p-4">
                      {/* 1. Theme Selector */}
                      <div>
                        <span className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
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
                        <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider">
                          <span className="flex items-center gap-1.5" style={{ color: 'var(--ink-secondary)' }}>
                            <Palette className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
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
                                  {selected && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                                </span>
                                <span
                                  className="truncate w-full text-center font-mono text-[9px] font-bold tracking-tight"
                                  style={{ color: 'var(--ink-secondary)' }}
                                >
                                  {shortName}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <label className="mt-2.5 flex cursor-pointer items-center justify-between rounded-xl border px-3 py-1.5 font-mono text-[11px] font-semibold"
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
                        <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider">
                          <span className="flex items-center gap-1.5" style={{ color: 'var(--ink-secondary)' }}>
                            <Database className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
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
                          className="rounded-xl border p-2.5 font-mono text-[10px] space-y-1"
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
                            <span style={{ color: 'var(--ink-secondary)' }}>Último auto-save:</span>
                            <span className="font-bold">{lastSavedAt || 'Sincronizado'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span style={{ color: 'var(--ink-secondary)' }}>Registros:</span>
                            <span className="font-bold">
                              {state.wishlist.length} wish · {state.transactions.length} lanç. · {state.products.length} prod.
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span style={{ color: 'var(--ink-secondary)' }}>Cartões / Parcelas:</span>
                            <span className="font-bold">
                              {state.cards.length} cartões · {state.installments.length} parc.
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 4. Backup & Reload Actions */}
                      <div className="grid grid-cols-2 gap-2 border-t pt-3.5" style={{ borderColor: 'var(--border-soft)' }}>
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
        <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-4 pt-10 pb-28 sm:px-7 sm:pt-12 lg:px-10 xl:px-12 lg:pb-14">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'dashboard' && (
                <DashboardView
                  state={state}
                  onSaveRoom={saveRoom}
                  accentColor={accentColor}
                  onNavigate={setActiveTab}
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

              {activeTab === 'ledger' && (
                <LedgerView
                  transactions={state.transactions}
                  rooms={state.rooms}
                  onManageRooms={() => { setActiveTab('dashboard'); requestAnimationFrame(() => document.getElementById('room-name')?.focus()); }}
                  paymentMethods={paymentMethods}
                  customStores={customStores}
                  onAddStore={addCustomStore}
                  onAdd={addTransaction}
                  onUpdate={updateTransaction}
                  onDelete={deleteTransaction}
                  externalModalOpen={openTxFromDashboard}
                  onExternalModalClose={() => setOpenTxFromDashboard(false)}
                />
              )}

              {activeTab === 'installments' && (
                <InstallmentsView
                  installments={state.installments}
                  rooms={state.rooms}
                  onManageRooms={() => { setActiveTab('dashboard'); requestAnimationFrame(() => document.getElementById('room-name')?.focus()); }}
                  paymentMethods={paymentMethods}
                  customStores={customStores}
                  onAddStore={addCustomStore}
                  onAdd={addInstallment}
                  onUpdate={updateInstallment}
                  onPayOne={payOneInstallment}
                  onDelete={deleteInstallment}
                />
              )}

              {activeTab === 'wishlist' && (
                <WishlistView
                  wishlist={state.wishlist}
                  rooms={state.rooms}
                  onManageRooms={() => { setActiveTab('dashboard'); requestAnimationFrame(() => document.getElementById('room-name')?.focus()); }}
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
                  onManageRooms={() => { setActiveTab('dashboard'); requestAnimationFrame(() => document.getElementById('room-name')?.focus()); }}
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

        {/* Footer follows the selected accent color. */}
        <footer
          className="relative z-[5] mt-auto pt-10 pb-28 text-white lg:pb-8"
          style={{ backgroundColor: accentColor }}
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-7 lg:px-10 xl:px-12">
            <div className="flex flex-col justify-between gap-7 sm:flex-row sm:items-start">
              <div>
                <div className="font-display text-3xl font-extrabold tracking-tight">CASA.OS</div>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/85">Sua casa, seus planos. Um lugar para organizar cada conquista.</p>
              </div>
              <nav aria-label="Navegação do rodapé" className="flex flex-wrap gap-x-5 gap-y-3 text-xs font-semibold">
                {navItems.map(item => <button key={item.id} type="button" onClick={() => { setActiveTab(item.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="cursor-pointer text-white/90 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{item.label}</button>)}
              </nav>
            </div>
            <div className="mt-8 flex flex-col justify-between gap-3 border-t border-white/25 pt-5 font-mono text-[10px] text-white/85 sm:flex-row sm:items-center">
              <span>© {new Date().getFullYear()} CASA.OS · Feito para o seu lar.</span>
              <span role="status" className="flex items-center gap-2">
                <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full bg-white ${syncStatus === 'saving' ? 'animate-pulse' : ''}`} />
                {syncStatus === 'saving' ? 'Salvando alterações…' : syncStatus === 'saved_db' ? `Dados salvos neste computador${lastSavedAt ? ` · ${lastSavedAt}` : ''}` : 'Dados salvos neste navegador'}
              </span>
            </div>
          </div>
        </footer>

        {/* Mobile Floating Liquid-Glass Dock */}
        <nav className="glass-popover fixed right-3 bottom-3 left-3 z-40 flex items-center justify-around rounded-full p-1.5 lg:hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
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
      </div>
    </ClickSpark>
  );
}

export default App;
