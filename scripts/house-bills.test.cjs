const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./load-ts.cjs');
const { initializeEntities, ensureRecurringCharges, saveHouseBill, setHouseBillPaid, saveHouseAccount, dueDateForMonth } = loadTs('src/utils/houseBills.ts');
const empty = () => ({ cards: [], transactions: [], installments: [], rooms: [], settings: {}, products: [], wishlist: [], floorPlan: {} });

test('entity setup adds the health plan and three accounts exactly once', () => {
  const first = initializeEntities(empty());
  const second = initializeEntities(first);
  assert.equal(first.cards.length, 1);
  assert.equal(second.cards.length, 1);
  assert.equal(second.cards[0].issuer, 'health');
  assert.equal(second.cards[0].monthlyFee, 380);
  assert.equal(second.cards[0].dueDay, 0);
  assert.equal(second.houseAccounts.length, 3);
  assert.equal(second.houseBills.length, 0);
  assert.equal(second.transactions.length, 1);
  assert.equal(second.transactions[0].amount, 380);
});

test('health charges roll forward without duplicating or rewriting past charges', () => {
  const state = empty();
  state.cards.push({ id: 'health', issuer: 'health', name: 'Saúde', label: 'Saúde', monthlyFee: 380, billingStartMonth: '2026-12' });
  let next = ensureRecurringCharges(state, '2026-12-08');
  next = ensureRecurringCharges(next, '2026-12-09');
  assert.equal(next.transactions.length, 1);
  next.transactions[0].status = 'pago';
  next.cards[0].monthlyFee = 400;
  next = ensureRecurringCharges(next, '2027-01-05');
  assert.equal(next.transactions.length, 2);
  assert.equal(next.transactions[0].amount, 380);
  assert.equal(next.transactions[0].status, 'pago');
  assert.equal(next.transactions[1].amount, 400);
  assert.equal(next.transactions[1].invoiceMonth, '2027-01');
});

test('scheduled health plans do not create charges before their start month', () => {
  const state = empty();
  state.cards.push({ id: 'future', issuer: 'health', name: 'Saúde', label: 'Saúde', monthlyFee: 380, billingStartMonth: '2027-02' });
  assert.equal(ensureRecurringCharges(state, '2027-01-15').transactions.length, 0);
});

test('an imported monthly health fee is not charged a second time', () => {
  const state = empty();
  state.cards.push({ id: 'health', issuer: 'health', name: 'Saúde', label: 'Saúde', monthlyFee: 380, billingStartMonth: '2026-12' });
  state.transactions.push({ id: 'imported', paymentMethod: 'Saúde', invoiceMonth: '2026-12', date: '2026-12-08', title: 'Mensalidade do plano', type: 'expense', amount: 380, category: 'Contas Fixas', status: 'pendente' });
  const result = ensureRecurringCharges(ensureRecurringCharges(state, '2026-12-09'), '2026-12-10');
  assert.equal(result.transactions.length, 1);
  assert.equal(result.transactions[0].id, 'imported');
});

test('saving and paying a house bill keeps one corresponding ledger transaction', () => {
  let state = initializeEntities(empty());
  const initialTx = state.transactions.length;
  state = saveHouseBill(state, { accountId: 'account-enel', month: '2026-12', dueDate: '2026-12-15', amount: 87.76, status: 'pending' });
  const bill = state.houseBills[0];
  state = setHouseBillPaid(state, bill.id, true);
  assert.equal(state.transactions.length, initialTx + 1);
  assert.equal(state.transactions.find(tx => tx.id === `house-bill:${bill.id}`).status, 'pago');
  state = saveHouseBill(state, { ...state.houseBills[0], amount: 90 });
  assert.equal(state.transactions.find(tx => tx.id === `house-bill:${bill.id}`).amount, 90);
  state = setHouseBillPaid(state, bill.id, false);
  assert.equal(state.houseBills[0].paidAt, undefined);
  assert.equal(state.transactions.length, initialTx + 1);
  assert.equal(state.transactions.find(tx => tx.id === `house-bill:${bill.id}`).status, 'pendente');
});

test('duplicate bills and invalid account settings are rejected', () => {
  let state = initializeEntities(empty());
  const bill = { accountId: 'account-cagece', month: '2026-12', dueDate: '2026-12-15', amount: 100, status: 'pending' };
  state = saveHouseBill(state, bill);
  assert.throws(() => saveHouseBill(state, bill));
  assert.throws(() => saveHouseBill(state, { ...bill, accountId: 'unknown' }));
  assert.throws(() => saveHouseBill(state, { ...bill, month: '2027-01', amount: -10 }));
  assert.throws(() => saveHouseAccount(state, { ...state.houseAccounts[0], dueDay: 32 }));
  assert.throws(() => saveHouseAccount(state, { ...state.houseAccounts[0], defaultAmount: -1 }));
});

test('due dates use the last day when the configured day is absent in a month', () => {
  assert.equal(dueDateForMonth('2027-02', 31), '2027-02-28');
  assert.equal(dueDateForMonth('2028-02', 31), '2028-02-29');
  assert.equal(dueDateForMonth('2026-12', undefined), '');
});

test('Ourocard receives one monthly FIES charge and preserves later edits', () => {
  const state = empty();
  state.cards.push({ id: 'bb', issuer: 'bb', name: 'Ourocard BB', label: 'Ourocard BB' });
  const first = initializeEntities(state);
  const second = initializeEntities(first);
  const card = second.cards.find(card => card.id === 'bb');
  assert.equal(card.monthlyFee, 600);
  assert.equal(card.recurringTitle, 'FIES');
  assert.equal(second.transactions.filter(tx => tx.paymentMethod === card.name && tx.title === 'FIES').length, 1);
  assert.equal(second.transactions.find(tx => tx.title === 'FIES').amount, 600);
  card.monthlyFee = 650;
  assert.equal(initializeEntities(second).cards.find(card => card.id === 'bb').monthlyFee, 650);
});

test('FIES rolls into the next month and does not duplicate an imported FIES payment', () => {
  const state = empty();
  state.cards.push({ id: 'bb', issuer: 'bb', name: 'Ourocard BB', label: 'Ourocard BB', monthlyFee: 600, recurringTitle: 'FIES', billingStartMonth: '2026-12' });
  state.transactions.push({ id: 'imported-fies', paymentMethod: 'Ourocard BB', invoiceMonth: '2026-12', title: 'FIES financiamento', type: 'expense', amount: 600 });
  const result = ensureRecurringCharges(ensureRecurringCharges(state, '2026-12-09'), '2027-01-05');
  assert.equal(result.transactions.length, 2);
  assert.equal(result.transactions.filter(tx => tx.invoiceMonth === '2027-01' && tx.title === 'FIES').length, 1);
});
