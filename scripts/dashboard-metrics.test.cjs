const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./load-ts.cjs');

const { detectCategory } = loadTs('src/utils/statements.ts');
const { getStatusMeta, resolveBillStatus, TRANSACTION_STATUS_OPTIONS, WISHLIST_STATUS_OPTIONS, PRODUCT_STATUS_OPTIONS } = loadTs('src/utils/status.ts');

const {
  getAvailableMonths,
  getDefaultDashboardMonth,
  normalizeMerchantName,
  computeMonthSummary,
  computeCardSnapshots,
  computeUpcomingDueItems,
  computeTopMerchants,
  computeSpendingRhythm,
  computeEnhancedForecast,
  computeSmartInsights,
  computeSpendByCard,
  computeHouseBillsOverview,
  computeTopCategoriesForMonth,
} = loadTs('src/utils/dashboardMetrics.ts');

const baseState = () => ({
  rooms: ['Cozinha', 'Sala de Estar', 'Quarto'],
  settings: {
    houseName: 'Minha Casa',
    monthlyIncome: 0,
    monthlyHomeBudget: 4000,
    emergencyReserve: 2400,
    reserveGoal: 12000,
    reserveHistory: { '2026-12': 2400 },
  },
  cards: [
    {
      id: 'card-nu',
      name: 'Nubank Físico',
      label: 'Nubank Físico',
      issuer: 'nubank',
      last4: '1234',
      dueDay: 15,
      closingDay: 9,
      limit: 10000,
      color: '#820AD1',
      paidThisMonth: false,
    },
    {
      id: 'card-bb',
      name: 'Ourocard BB',
      label: 'Ourocard BB',
      issuer: 'bb',
      last4: '5678',
      dueDay: 15,
      closingDay: 8,
      limit: 3500,
      color: '#0038A8',
      paidThisMonth: false,
      monthlyFee: 600,
      recurringTitle: 'FIES',
    },
  ],
  houseAccounts: [
    { id: 'account-enel', provider: 'enel', customerCode: '123', dueDay: 14 },
    { id: 'account-mob', provider: 'mob', customerCode: '456', defaultAmount: 95, dueDay: 14 },
  ],
  houseBills: [],
  transactions: [
    {
      id: 'tx-1',
      date: '2026-12-04',
      invoiceMonth: '2026-12',
      title: 'Uber Uber *Trip Help.U',
      type: 'expense',
      amount: 32.5,
      category: 'Uber',
      room: '',
      paymentMethod: 'Nubank Físico',
      status: 'pendente',
    },
    {
      id: 'tx-2',
      date: '2026-12-04',
      invoiceMonth: '2026-12',
      title: 'Dl *Uberrides',
      type: 'expense',
      amount: 17.5,
      category: 'Uber',
      room: '',
      paymentMethod: 'Nubank Físico',
      status: 'pendente',
    },
    {
      id: 'tx-3',
      date: '2026-12-06',
      invoiceMonth: '2026-12',
      title: 'Ifd*Divina Grill Comer',
      type: 'expense',
      amount: 85,
      category: 'Alimentação',
      room: '',
      paymentMethod: 'Nubank Físico',
      status: 'pendente',
    },
    {
      id: 'tx-4',
      date: '2026-12-01',
      invoiceMonth: '2026-12',
      title: 'FIES',
      type: 'expense',
      amount: 600,
      category: 'Contas Fixas',
      room: '',
      paymentMethod: 'Ourocard BB',
      status: 'pendente',
      notes: '[mensalidade-recorrente]',
    },
    {
      id: 'tx-5',
      date: '2026-11-10',
      invoiceMonth: '2026-11',
      title: 'Supermercado Pinheiro',
      type: 'expense',
      amount: 500,
      category: 'Mercado & Dispensa',
      room: '',
      paymentMethod: 'Nubank Físico',
      status: 'pago',
    },
  ],
  installments: [
    {
      id: 'plan-1',
      title: 'Shopee *Utiliday',
      brand: 'Shopee',
      store: 'Shopee',
      category: 'Utensílios',
      room: 'Cozinha',
      card: 'Nubank Físico',
      totalAmount: 200,
      totalInstallments: 2,
      paidInstallments: 1,
      startDate: '2026-11-15',
      dueDay: 15,
      invoiceEntries: [
        { month: '2026-11', installment: 1, amount: 100, paid: true },
        { month: '2026-12', installment: 2, amount: 100, paid: false },
      ],
    },
    {
      id: 'plan-2',
      title: 'Hna*Oboticario',
      brand: 'O Boticário',
      store: 'O Boticário',
      category: 'Outros',
      room: '',
      card: 'Nubank Físico',
      totalAmount: 300,
      totalInstallments: 3,
      paidInstallments: 0,
      startDate: '2026-12-15',
      dueDay: 15,
      invoiceEntries: [
        { month: '2026-12', installment: 1, amount: 100, paid: false },
        { month: '2027-01', installment: 2, amount: 100, paid: false },
      ],
    },
  ],
  wishlist: [
    {
      id: 'w-1',
      title: 'Geladeira',
      brand: 'Electrolux',
      store: 'Magalu',
      productUrl: '',
      estimatedPrice: 3200,
      targetPrice: 2900,
      room: 'Cozinha',
      category: 'Eletrodomésticos',
      priority: 'alta',
      status: 'aguardando_promo',
      createdAt: '2026-12-01',
    },
    {
      id: 'w-2',
      title: 'Armário',
      brand: 'Madesa',
      store: 'Madesa',
      productUrl: '',
      estimatedPrice: 1200,
      targetPrice: 1200,
      room: 'Cozinha',
      category: 'Móveis',
      priority: 'alta',
      status: 'comprado',
      createdAt: '2026-12-01',
    },
  ],
  products: [],
  floorPlan: { rooms: [], walls: [], placedItems: [] },
});

test('normalizes Brazilian statement merchant names cleanly', () => {
  assert.equal(normalizeMerchantName('Uber Uber *Trip Help.U'), 'Uber');
  assert.equal(normalizeMerchantName('Dl *Uberrides'), 'Uber');
  assert.equal(normalizeMerchantName('Ifd*Divina Grill Comer'), 'iFood');
  assert.equal(normalizeMerchantName('Pix no Crédito - 99 FOOD LTDA'), '99 Food');
  assert.equal(normalizeMerchantName('99*Pop Trip'), '99 Corridas');
  assert.equal(normalizeMerchantName('Shopee *Wedailybr'), 'Shopee');
  assert.equal(normalizeMerchantName('Shein.com Brasil'), 'Shein');
  assert.equal(normalizeMerchantName('Pix no Crédito - Maria Silva'), 'Maria Silva');
});

test('detectCategory maps Shopee, Shein, iFood, 99 Corridas and 99 Food accurately', () => {
  assert.equal(detectCategory('Shopee *Wedailybr'), 'Shopee');
  assert.equal(detectCategory('SHEIN *Moda Brasil'), 'Shein');
  assert.equal(detectCategory('Ifd*Divina Grill Comer'), 'iFood');
  assert.equal(detectCategory('iFood - NuPay'), 'iFood');
  assert.equal(detectCategory('Pix no Crédito - 99 FOOD LTDA'), '99 Food');
  assert.equal(detectCategory('99Pop Corrida Centro'), '99 Corridas');
  assert.equal(detectCategory('99*App Viagem'), '99 Corridas');
  assert.equal(detectCategory('Dl *Uberrides'), 'Uber');
});

test('unified status registry returns consistent labels and semantic tones', () => {
  assert.equal(getStatusMeta('pago').label, 'Pago');
  assert.equal(getStatusMeta('paid').label, 'Pago');
  assert.equal(getStatusMeta('pago').tone, 'success');
  assert.equal(getStatusMeta('comprado').tone, 'success');
  assert.equal(getStatusMeta('quitado').tone, 'success');
  assert.equal(getStatusMeta('pendente').label, 'Aguardando pagamento');
  assert.equal(getStatusMeta('open').label, 'Aguardando pagamento');
  assert.equal(getStatusMeta('aguardando_promo').label, 'Aguardando oferta');
  assert.equal(getStatusMeta('em_entrega').label, 'Aguardando entrega');
  assert.equal(resolveBillStatus({ status: 'pending', dueDate: '2026-12-01' }, '2026-12-09'), 'overdue');
  assert.equal(resolveBillStatus({ status: 'paid', dueDate: '2026-12-01' }, '2026-12-09'), 'paid');
  assert.equal(TRANSACTION_STATUS_OPTIONS.length, 3);
  assert.equal(WISHLIST_STATUS_OPTIONS.length, 4);
  assert.equal(PRODUCT_STATUS_OPTIONS.length, 5);
});

test('computes month summary, fixed/variable/installments breakdown, MoM delta, and PIX savings', () => {
  const state = baseState();
  const summary = computeMonthSummary(state, '2026-12');
  assert.equal(summary.fixedTotal, 600);
  assert.equal(summary.variableTotal, 135);
  assert.equal(summary.installmentsTotal, 200);
  assert.equal(summary.totalCommitted, 935);
  assert.equal(summary.freeBalance, 3065);
  assert.equal(summary.prevMonthTotal, 600); // 500 direct + 100 paid installment entry
  assert.equal(summary.deltaAmount, 335);
  assert.equal(summary.wishlistTotal, 3200);
  assert.equal(summary.wishlistPixTotal, 2900);
  assert.equal(summary.wishlistPixSavings, 300);
  assert.equal(summary.boughtWishCount, 1);
  assert.equal(summary.activeWishCount, 1);
});

test('aggregates top merchants accurately across transactions and installments', () => {
  const state = baseState();
  const merchants = computeTopMerchants(state, '2026-12', 6);
  assert.equal(merchants[0].name, 'FIES');
  assert.equal(merchants[0].total, 600);
  const uber = merchants.find((m) => m.name === 'Uber');
  assert.ok(uber);
  assert.equal(uber.total, 50);
  assert.equal(uber.count, 2);
  assert.equal(uber.avgTicket, 25);
});

test('computes card snapshots, credit utilization, and upcoming due items', () => {
  const state = baseState();
  const cards = computeCardSnapshots(state, '2026-12');
  assert.equal(cards.totalLimit, 13500);
  assert.equal(cards.cards.length, 2);
  const nu = cards.cards.find((c) => c.card.id === 'card-nu');
  assert.equal(nu.invoiceTotal, 335); // 32.5 + 17.5 + 85 + 100 + 100
  assert.equal(nu.status, 'open');

  const due = computeUpcomingDueItems(state, '2026-12', '2026-12-09');
  assert.ok(due.some((d) => d.title === 'Mob' && d.status === 'unbilled' && d.amount === 95));
  assert.ok(due.some((d) => d.title === 'Nubank Físico' && d.daysUntil === 6));
});

test('computes spending rhythm, forecast relief, and smart insights', () => {
  const state = baseState();
  const months = getAvailableMonths(state, '2026-12');
  assert.deepEqual(months, ['2027-01', '2026-12', '2026-11']);
  assert.equal(getDefaultDashboardMonth(state, '2026-12'), '2026-12');

  const rhythm = computeSpendingRhythm(state, '2026-12');
  assert.equal(rhythm.daily.length, 3);
  assert.equal(rhythm.peakDay.spent, 600);
  assert.equal(rhythm.byWeekday.length, 7);

  const forecast = computeEnhancedForecast(state, '2026-12', 6);
  assert.equal(forecast.endingThisMonth.length, 1);
  assert.equal(forecast.endingThisMonth[0].title, 'Shopee');
  assert.equal(forecast.endingThisMonthTotal, 100);
  assert.equal(forecast.recurringBaseline, 695); // 600 FIES + 95 Mob

  const insights = computeSmartInsights(state, '2026-12');
  assert.equal(insights.length, 4);
  assert.ok(insights.some((i) => i.id === 'pix-savings'));
  assert.ok(insights.some((i) => i.id === 'ending-installments'));
});


test('computes spend by card, house bills overview, and top categories for the month', () => {
  const state = baseState();
  const cardSpend = computeSpendByCard(state, '2026-12');
  assert.equal(cardSpend.totalSpent, 935);
  assert.equal(cardSpend.items[0].label, 'Ourocard BB');
  assert.equal(cardSpend.items[0].total, 600);
  assert.equal(cardSpend.items[1].label, 'Nubank Físico');
  assert.equal(cardSpend.items[1].direct, 135);
  assert.equal(cardSpend.items[1].installments, 200);

  const bills = computeHouseBillsOverview(state, '2026-12', '2026-12-09');
  assert.equal(bills.utilities.length, 2);
  assert.equal(bills.utilitiesTotal, 95); // Mob defaultAmount
  assert.equal(bills.fixedCommitmentsTotal, 600); // FIES
  assert.equal(bills.totalHomeFixed, 695);

  const cats = computeTopCategoriesForMonth(state, '2026-12');
  assert.equal(cats.totalSpent, 935);
  assert.equal(cats.items[0].category, 'Contas Fixas');
  assert.equal(cats.items[0].total, 600);
});
