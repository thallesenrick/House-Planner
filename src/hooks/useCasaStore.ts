import productPhotos from '../data/productPhotos.json';
import { getGradientPreset } from '../data/appearance';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  CasaState,
  CreditCard,
  CustomStore,
  FloorPlanState,
  Transaction,
  InstallmentPlan,
  WishlistItem,
  HomeProduct,
  BudgetSettings,
  HouseAccount,
  HouseBill,
} from '../types';
import { DEFAULT_FLOOR_PLAN, INITIAL_STATE } from '../data/seed';
import { addManualCardEntry, detectCategory, importStatement, setStatementPaid, type ManualCardEntry } from '../utils/statements';
import type { StatementLine } from '../types';
import { initializeEntities, ensureRecurringCharges, saveHouseAccount, saveHouseBill, setHouseBillPaid } from '../utils/houseBills';
import {
  readFromIndexedDB,
  readFromLocalFileDB,
  writeToIndexedDB,
  writeToLocalFileDB,
} from '../utils/localDb';

const STORAGE_KEY = 'casa_os_ledger_v2';

export type SyncStatus = 'saving' | 'saved_db' | 'saved_browser';

function buildProductFromWishlist(wish: WishlistItem): HomeProduct {
  return {
    id: `prod-from-${wish.id}`,
    name: wish.title,
    brand: wish.brand || wish.store || '—',
    model: wish.code || 'Padrão',
    store: wish.store || '',
    productUrl: wish.productUrl || '',
    category: wish.category,
    room: wish.room,
    pricePaid: wish.targetPrice ?? wish.estimatedPrice,
    purchaseDate: wish.createdAt || new Date().toISOString().slice(0, 10),
    warrantyMonths: 12,
    paymentMethod: 'PIX',
    installments: 1,
    status: 'em_uso',
    rating: 5,
    notes: wish.notes,
    imageUrl: wish.imageUrl,
    model3d: wish.model3d,
    model3dColors: wish.model3dColors,
  };
}

function hydrateAndMigrate(parsed: CasaState | null): CasaState {
  const photos = productPhotos as Record<string, { imageUrl: string; sourceUrl: string; remoteImageUrl?: string }>;
  if (parsed) {
    const wishlist = (parsed.wishlist || []).map(w => {
      const photo = photos[w.id];
      if (!photo || (w.imageUrl !== undefined && w.imageUrl !== w.productUrl && w.imageUrl !== photo.remoteImageUrl)) return w;
      return { ...w, imageUrl: photo.imageUrl };
    });
    const products = (parsed.products || []).map(p => {
      if (p.imageUrl !== undefined) return p;
      const wish = wishlist.find(w => p.id === `prod-from-${w.id}` || (p.productUrl && p.productUrl === w.productUrl) || p.name === w.title);
      return wish?.imageUrl ? { ...p, imageUrl: wish.imageUrl } : p;
    });
    parsed = { ...parsed, wishlist, products };
  }
  if (!parsed || !Array.isArray(parsed.transactions) || !parsed.settings) {
    return initializeEntities(INITIAL_STATE);
  }

  const seedModelById = new Map(INITIAL_STATE.wishlist.map((w) => [w.id, w.model3d]));
  const seedModelByCode = new Map(
    INITIAL_STATE.wishlist.filter((w) => w.code).map((w) => [w.code!, w.model3d])
  );
  const hydratedWishlist = (parsed.wishlist || []).map((w) =>
    w.model3d
      ? w
      : {
          ...w,
          model3d:
            seedModelById.get(w.id) || (w.code ? seedModelByCode.get(w.code) : undefined),
        }
  );

  const savedPlan = parsed.floorPlan;
  const isOldGenericPlaceholder =
    savedPlan &&
    savedPlan.placedItems.length === 0 &&
    savedPlan.walls.length === 0 &&
    savedPlan.rooms.length === 3 &&
    savedPlan.rooms.some((r) => r.id === 'room-cozinha');

  const hydratedCards = (parsed.cards || []).map((c) => {
    if (c.issuer) return c;
    const low = `${c.label} ${c.name}`.toLowerCase();
    const inferredIssuer =
      low.includes('brasil') || low.includes('ourocard') || low.includes('bb')
        ? ('bb' as const)
        : ('nubank' as const);
    return { ...c, issuer: inferredIssuer };
  });

  // One-time migration to the new default green (#16A34A) from the 8-color palette
  const needsPaletteV2Migration = !parsed.settings.paletteV2Applied;
  const needsBrandCategoriesMigration = !parsed.settings.brandCategoriesV1Applied;

  const BRAND_CATEGORIES = new Set(['Shopee', 'Shein', 'iFood', '99 Corridas', '99 Food']);
  const upgradeBrandCategory = <T extends { title: string; store?: string; category: CasaState['transactions'][number]['category'] }>(
    item: T
  ): T => {
    if ((item.category as string) === '99 Ride') {
      return { ...item, category: '99 Corridas' };
    }
    if (!needsBrandCategoriesMigration) return item;
    if (item.category !== 'Outros' && item.category !== 'Alimentação' && item.category !== 'Uber') {
      return item;
    }
    const detected = detectCategory(`${item.title} ${item.store ?? ''}`);
    return BRAND_CATEGORIES.has(detected) ? { ...item, category: detected } : item;
  };

  const migratedTransactions = parsed.transactions.map(upgradeBrandCategory);
  const migratedInstallments = (parsed.installments || []).map(upgradeBrandCategory);
  const migratedStatements = parsed.statements
    ? parsed.statements.map((st) => ({
        ...st,
        lines: st.lines.map((line) =>
          line.kind === 'payment' ? line : upgradeBrandCategory(line)
        ),
      }))
    : parsed.statements;

  // One-time sync of wishlist items already marked 'comprado' into products inventory
  const needsPurchasedSync = !parsed.settings.purchasedSyncV1Applied;
  const existingProducts = parsed.products || [];
  const syncedProducts = [...existingProducts];
  if (needsPurchasedSync) {
    const existingNames = new Set(
      existingProducts.map((p) => p.name.trim().toLowerCase())
    );
    const existingIds = new Set(existingProducts.map((p) => p.id));
    for (const wish of hydratedWishlist) {
      if (wish.status !== 'comprado') continue;
      const derivedId = `prod-from-${wish.id}`;
      if (
        existingIds.has(derivedId) ||
        existingNames.has(wish.title.trim().toLowerCase())
      ) {
        continue;
      }
      syncedProducts.unshift(buildProductFromWishlist(wish));
      existingIds.add(derivedId);
      existingNames.add(wish.title.trim().toLowerCase());
    }
  }

  return initializeEntities({
    ...parsed,
    transactions: migratedTransactions,
    installments: migratedInstallments,
    statements: migratedStatements,
    products: syncedProducts,
    rooms: [...new Set([...(parsed.rooms || []), ...migratedTransactions.map(item => item.room), ...migratedInstallments.map(item => item.room), ...(parsed.wishlist || []).map(item => item.room), ...syncedProducts.map(item => item.room)].filter(Boolean))],
    cards: hydratedCards,
    settings: {
      ...INITIAL_STATE.settings,
      ...parsed.settings,
      accentColor: getGradientPreset(parsed.settings?.accentGradient).color,
      accentGradient: getGradientPreset(parsed.settings?.accentGradient).id,
      brandGreenApplied: true,
      paletteV2Applied: true,
      brandCategoriesV1Applied: true,
      purchasedSyncV1Applied: true,
    },
    wishlist: hydratedWishlist,
    floorPlan: !savedPlan || isOldGenericPlaceholder ? DEFAULT_FLOOR_PLAN : savedPlan,
  });
}

const loadInitialState = (): CasaState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initializeEntities(INITIAL_STATE);
    return hydrateAndMigrate(JSON.parse(raw) as CasaState);
  } catch {
    return initializeEntities(INITIAL_STATE);
  }
};

export function useCasaStore() {
  const [state, setState] = useState<CasaState>(loadInitialState);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('saved_browser');
  const [lastSavedAt, setLastSavedAt] = useState<string>('');
  const hydratedFromDbRef = useRef(false);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  // Background bootstrap from local file DB (data/casa-db.json) or IndexedDB
  useEffect(() => {
    let cancelled = false;
    hydratedFromDbRef.current = false;

    const initDb = async () => {
      const fileRes = await readFromLocalFileDB();
      if (cancelled) return;

      if (fileRes.exists && fileRes.data) {
        const migrated = hydrateAndMigrate(fileRes.data);
        hydratedFromDbRef.current = true;
        setState(migrated);
        setSyncStatus('saved_db');
        setLastSavedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
        return;
      }

      // Check IndexedDB if file DB doesn't exist yet
      const idbData = await readFromIndexedDB();
      if (cancelled) return;

      const seedToPersist = idbData ? hydrateAndMigrate(idbData) : latestStateRef.current;
      hydratedFromDbRef.current = true;
      if (idbData) {
        setState(seedToPersist);
      }

      const ok = await writeToLocalFileDB(seedToPersist);
      await writeToIndexedDB(seedToPersist);
      if (!cancelled) {
        setSyncStatus(ok ? 'saved_db' : 'saved_browser');
        setLastSavedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
      }
    };

    initDb();
    return () => {
      cancelled = true;
    };
  }, []);

  // Automatic background persistence (localStorage + IndexedDB + local disk JSON DB)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota
    }

    if (!hydratedFromDbRef.current) return;

    setSyncStatus('saving');
    const timer = window.setTimeout(async () => {
      await writeToIndexedDB(state);
      const ok = await writeToLocalFileDB(state);
      setSyncStatus(ok ? 'saved_db' : 'saved_browser');
      setLastSavedAt(
        new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      );
    }, 260);

    return () => window.clearTimeout(timer);
  }, [state]);

  // Keep the final browser snapshot without overwriting a newer disk import on reload.
  useEffect(() => {
    const handleBeforeUnload = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // ignore
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Settings
  useEffect(() => {
    const refreshRecurring = () => setState(previous => {
      const month = new Date().toLocaleDateString('sv-SE').slice(0, 7);
      const missing = previous.cards.some(card => (card.monthlyFee ?? 0) > 0 && (card.billingStartMonth ?? month) <= month && !previous.transactions.some(tx => tx.id === `recurring:${card.id}:${month}` || (tx.paymentMethod === card.name && (tx.invoiceMonth ?? tx.date.slice(0, 7)) === month && tx.notes?.includes('[mensalidade-recorrente]'))));
      return missing ? ensureRecurringCharges(previous) : previous;
    });
    window.addEventListener('focus', refreshRecurring);
    const timer = window.setInterval(refreshRecurring, 60_000);
    return () => { window.removeEventListener('focus', refreshRecurring); window.clearInterval(timer); };
  }, []);

  const updateHouseAccount = useCallback((account: HouseAccount) => {
    const next = saveHouseAccount(latestStateRef.current, account);
    latestStateRef.current = next; setState(next);
  }, []);
  const upsertHouseBill = useCallback((bill: Omit<HouseBill, 'id'> & { id?: string }) => {
    const next = saveHouseBill(latestStateRef.current, bill);
    latestStateRef.current = next; setState(next);
  }, []);
  const markHouseBillPaid = useCallback((id: string, paid: boolean) => {
    setState(previous => setHouseBillPaid(previous, id, paid));
  }, []);
  const addCardEntry = useCallback((cardId: string, month: string, entry: ManualCardEntry) => {
    const next = addManualCardEntry(latestStateRef.current, cardId, month, entry);
    latestStateRef.current = next;
    setState(next);
  }, []);
  const importCardStatement = useCallback((cardId: string, month: string, lines: StatementLine[], sourceFile: string, mode: 'new' | 'sync') => {
    const next = importStatement(latestStateRef.current, cardId, month, lines, sourceFile, mode);
    latestStateRef.current = next;
    setState(next);
  }, []);

  const markStatementPaid = useCallback((cardId: string, month: string, paid: boolean) => {
    setState(prev => setStatementPaid(prev, cardId, month, paid));
  }, []);

  const updateSettings = useCallback((patch: Partial<BudgetSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch, ...(patch.emergencyReserve !== undefined ? { reserveHistory: { ...prev.settings.reserveHistory, [new Date().toLocaleDateString('sv-SE').slice(0, 7)]: patch.emergencyReserve } } : {}) },
    }));
  }, []);

  // Credit Cards
  const addCard = useCallback((card: Omit<CreditCard, 'id' | 'paidThisMonth'>) => {
    const cleanLabel = card.label.trim();
    const newCard: CreditCard = {
      ...card,
      id: `card-${Date.now()}`,
      label: cleanLabel,
      name: card.name.trim() || cleanLabel,
      paidThisMonth: false,
    };
    setState((prev) => ensureRecurringCharges({
      ...prev,
      cards: [...prev.cards, newCard],
    }));
    return newCard;
  }, []);

  const updateCard = useCallback((id: string, patch: Partial<CreditCard>) => {
    setState((prev) => {
      const existing = prev.cards.find((c) => c.id === id);
      const nextName = patch.name?.trim() || patch.label?.trim();
      const renamed = existing && nextName && existing.name !== nextName;

      return ensureRecurringCharges({
        ...prev,
        cards: prev.cards.map((c) =>
          c.id === id
            ? {
                ...c,
                ...patch,
                label: patch.label !== undefined ? patch.label.trim() : c.label,
                name: nextName || c.name,
              }
            : c
        ),
        transactions: renamed
          ? prev.transactions.map((t) =>
              t.paymentMethod === existing.name ? { ...t, paymentMethod: nextName } : t
            )
          : prev.transactions,
        installments: renamed
          ? prev.installments.map((p) =>
              p.card === existing.name ? { ...p, card: nextName } : p
            )
          : prev.installments,
        cardStatementPayments: renamed
          ? prev.cardStatementPayments?.map(payment => payment.card === existing.name ? { ...payment, card: nextName } : payment)
          : prev.cardStatementPayments,
      });
    });
  }, []);

  const deleteCard = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== id),
    }));
  }, []);

  const toggleCardPaid = useCallback((cardId: string) => {
    setState((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.id === cardId ? { ...c, paidThisMonth: !c.paidThisMonth } : c
      ),
    }));
  }, []);

  // Transactions
  const addTransaction = useCallback((tx: Omit<Transaction, 'id'>) => {
    const newTx: Transaction = { ...tx, id: `tx-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));
    return newTx;
  }, []);

  const updateTransaction = useCallback((id: string, patch: Partial<Transaction>) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  }, []);

  // Installments
  const addInstallment = useCallback((plan: Omit<InstallmentPlan, 'id'>) => {
    const newPlan: InstallmentPlan = { ...plan, id: `inst-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      installments: [newPlan, ...prev.installments],
    }));
    return newPlan;
  }, []);

  const updateInstallment = useCallback((id: string, patch: Partial<InstallmentPlan>) => {
    setState((prev) => ({
      ...prev,
      installments: prev.installments.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }, []);

  const payOneInstallment = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.installments.find((p) => p.id === id);
      if (!target || target.paidInstallments >= target.totalInstallments) return prev;
      const nextPaid = target.paidInstallments + 1;
      const monthlyValue = target.totalAmount / target.totalInstallments;
      const today = new Date().toISOString().slice(0, 10);

      const generatedTx: Transaction = {
        id: `tx-inst-${Date.now()}`,
        date: today,
        title: `${target.title} (Parcela ${nextPaid}/${target.totalInstallments})`,
        type: 'expense',
        amount: Number(monthlyValue.toFixed(2)),
        category: target.category,
        room: target.room,
        paymentMethod: target.card,
        status: 'pago',
        brand: target.brand,
        store: target.store,
        installmentRef: `${nextPaid}/${target.totalInstallments}`,
        imageUrl: target.imageUrl,
        model3d: target.model3d,
        model3dColors: target.model3dColors,
      };

      return {
        ...prev,
        installments: prev.installments.map((p) =>
          p.id === id ? { ...p, paidInstallments: nextPaid } : p
        ),
        transactions: [generatedTx, ...prev.transactions],
      };
    });
  }, []);

  const deleteInstallment = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      installments: prev.installments.filter((p) => p.id !== id),
    }));
  }, []);

  // Wishlist
  const addWishlistItem = useCallback((item: Omit<WishlistItem, 'id' | 'createdAt'>) => {
    const newItem: WishlistItem = {
      ...item,
      id: `wish-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      wishlist: [newItem, ...prev.wishlist],
    }));
    return newItem;
  }, []);

  const updateWishlistItem = useCallback((id: string, patch: Partial<WishlistItem>) => {
    setState((prev) => {
      const current = prev.wishlist.find((w) => w.id === id);
      const updated = current ? { ...current, ...patch } : null;
      const nextProducts = [...prev.products];
      if (
        current &&
        updated &&
        current.status !== 'comprado' &&
        updated.status === 'comprado'
      ) {
        const derivedId = `prod-from-${updated.id}`;
        const exists = nextProducts.some(
          (p) =>
            p.id === derivedId ||
            p.name.trim().toLowerCase() === updated.title.trim().toLowerCase()
        );
        if (!exists) {
          nextProducts.unshift(buildProductFromWishlist(updated));
        }
      }
      return {
        ...prev,
        wishlist: prev.wishlist.map((w) => (w.id === id ? { ...w, ...patch } : w)),
        products: nextProducts,
      };
    });
  }, []);

  const deleteWishlistItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      wishlist: prev.wishlist.filter((w) => w.id !== id),
    }));
  }, []);

  const convertWishlistToPurchase = useCallback(
    (
      wish: WishlistItem,
      opts: {
        pricePaid: number;
        paymentMethod: Transaction['paymentMethod'];
        installments: number;
        addToInventory: boolean;
      }
    ) => {
      const today = new Date().toISOString().slice(0, 10);
      setState((prev) => {
        const nextTransactions = [...prev.transactions];
        const nextInstallments = [...prev.installments];
        const nextProducts = [...prev.products];
        const matchedCard = prev.cards.find((c) => c.name === opts.paymentMethod);

        if (opts.installments > 1) {
          nextInstallments.unshift({
            id: `inst-${Date.now()}`,
            title: wish.title,
            brand: wish.brand,
            store: wish.store,
            productUrl: wish.productUrl,
            category: wish.category,
            room: wish.room,
            card: opts.paymentMethod,
            totalAmount: opts.pricePaid,
            totalInstallments: opts.installments,
            paidInstallments: 0,
            startDate: today,
            dueDay: matchedCard?.dueDay ?? 10,
            notes: wish.notes,
            imageUrl: wish.imageUrl,
            model3d: wish.model3d,
            model3dColors: wish.model3dColors,
          });
        } else {
          nextTransactions.unshift({
            id: `tx-${Date.now()}`,
            date: today,
            title: wish.title,
            type: 'expense',
            amount: opts.pricePaid,
            category: wish.category,
            room: wish.room,
            paymentMethod: opts.paymentMethod,
            status: 'pago',
            brand: wish.brand,
            store: wish.store,
            notes: wish.notes,
            imageUrl: wish.imageUrl,
            model3d: wish.model3d,
            model3dColors: wish.model3dColors,
          });
        }

        if (opts.addToInventory) {
          nextProducts.unshift({
            id: `prod-${Date.now()}`,
            name: wish.title,
            brand: wish.brand,
            model: wish.code || 'Padrão',
            store: wish.store,
            productUrl: wish.productUrl,
            category: wish.category,
            room: wish.room,
            pricePaid: opts.pricePaid,
            purchaseDate: today,
            warrantyMonths: 12,
            paymentMethod: opts.paymentMethod,
            installments: opts.installments,
            status: 'em_entrega',
            rating: 5,
            notes: wish.notes,
            imageUrl: wish.imageUrl,
            model3d: wish.model3d,
            model3dColors: wish.model3dColors,
          });
        }

        return {
          ...prev,
          wishlist: prev.wishlist.map((w) =>
            w.id === wish.id ? { ...w, status: 'comprado' } : w
          ),
          transactions: nextTransactions,
          installments: nextInstallments,
          products: nextProducts,
        };
      });
    },
    []
  );

  // Products
  const addProduct = useCallback(
    (
      product: Omit<HomeProduct, 'id'>,
      syncOptions?: { createLedgerEntry?: boolean; createInstallmentPlan?: boolean }
    ) => {
      const newProd: HomeProduct = { ...product, id: `prod-${Date.now()}` };
      setState((prev) => {
        const nextTransactions = [...prev.transactions];
        const nextInstallments = [...prev.installments];
        const matchedCard = prev.cards.find((c) => c.name === product.paymentMethod);

        if (syncOptions?.createInstallmentPlan && (product.installments ?? 1) > 1) {
          nextInstallments.unshift({
            id: `inst-p-${Date.now()}`,
            title: product.name,
            brand: product.brand,
            store: product.store,
            productUrl: product.productUrl,
            category: product.category,
            room: product.room,
            card: product.paymentMethod,
            totalAmount: product.pricePaid,
            totalInstallments: product.installments ?? 2,
            paidInstallments: 0,
            startDate: product.purchaseDate,
            dueDay: matchedCard?.dueDay ?? 10,
            notes: product.notes,
            imageUrl: product.imageUrl,
            model3d: product.model3d,
            model3dColors: product.model3dColors,
          });
        } else if (syncOptions?.createLedgerEntry) {
          nextTransactions.unshift({
            id: `tx-p-${Date.now()}`,
            date: product.purchaseDate,
            title: product.name,
            type: 'expense',
            amount: product.pricePaid,
            category: product.category,
            room: product.room,
            paymentMethod: product.paymentMethod,
            status: 'pago',
            brand: product.brand,
            store: product.store,
            notes: product.notes,
            imageUrl: product.imageUrl,
            model3d: product.model3d,
            model3dColors: product.model3dColors,
          });
        }

        return {
          ...prev,
          products: [newProd, ...prev.products],
          transactions: nextTransactions,
          installments: nextInstallments,
        };
      });
      return newProd;
    },
    []
  );

  const updateProduct = useCallback((id: string, patch: Partial<HomeProduct>) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }, []);

  const deleteProduct = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  }, []);

  // Custom Stores
  const addCustomStore = useCallback((store: Omit<CustomStore, 'id'>) => {
    const cleanName = store.name.trim();
    const newStore: CustomStore = {
      ...store,
      id: `store-${Date.now()}`,
      name: cleanName,
      shortCode:
        store.shortCode?.trim().slice(0, 2).toUpperCase() ||
        cleanName
          .split(/\s+/)
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
    };
    setState((prev) => {
      const existing = prev.customStores || [];
      const dedup = existing.filter(
        (s) => s.name.toLowerCase() !== cleanName.toLowerCase()
      );
      return {
        ...prev,
        customStores: [...dedup, newStore],
      };
    });
    return newStore;
  }, []);

  const deleteCustomStore = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customStores: (prev.customStores || []).filter((s) => s.id !== id),
    }));
  }, []);

  const updateFloorPlan = useCallback(
    (updater: FloorPlanState | ((prev: FloorPlanState) => FloorPlanState)) => {
      setState((prev) => ({
        ...prev,
        floorPlan:
          typeof updater === 'function'
            ? updater(prev.floorPlan ?? DEFAULT_FLOOR_PLAN)
            : updater,
      }));
    },
    []
  );

  const saveRoom = useCallback((name: string, previous?: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState(prev => {
      if (prev.rooms.some(room => room !== previous && room.toLocaleLowerCase() === clean.toLocaleLowerCase())) return prev;
      const rename = <T extends { room: string }>(item: T): T => previous && item.room === previous ? { ...item, room: clean } : item;
      return {
        ...prev,
        rooms: previous ? prev.rooms.map(room => room === previous ? clean : room) : [...prev.rooms, clean],
        transactions: prev.transactions.map(rename),
        installments: prev.installments.map(rename),
        wishlist: prev.wishlist.map(rename),
        products: prev.products.map(rename),
        floorPlan: { ...prev.floorPlan, rooms: prev.floorPlan.rooms.map(room => room.roomType === previous ? { ...room, roomType: clean, name: room.name === previous ? clean : room.name } : room) },
      };
    });
  }, []);

  const resetDemoData = useCallback(() => {
    setState(INITIAL_STATE);
  }, []);

  const exportJSON = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mora-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  return {
    updateHouseAccount,
    upsertHouseBill,
    markHouseBillPaid,
    addCardEntry,
    importCardStatement,
    markStatementPaid,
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
    deleteCustomStore,
    updateFloorPlan,
    saveRoom,
    resetDemoData,
    exportJSON,
  };
}
