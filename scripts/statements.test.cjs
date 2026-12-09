const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./load-ts.cjs');
const { parseStatementCsv, importStatement, getStatements, statementTotal, statementBalance, statementPaidAmount, setStatementPaid, addManualCardEntry } = loadTs('src/utils/statements.ts');
const card = { id: 'card-a', name: 'Nubank', label: 'Nubank', issuer: 'nubank', last4: '1234', dueDay: 15, closingDay: 8, limit: 5000, color: '#820AD1', paidThisMonth: false };
const empty = () => ({ cards: [card, { ...card, id: 'card-b', name: 'Outro', label: 'Outro' }], transactions: [], installments: [], rooms: [], settings: {}, products: [], wishlist: [], floorPlan: {} });
const csv = rows => 'date,title,amount\n' + rows.join('\n');
const december = parseStatementCsv(csv(['2026-11-30,Loja - Parcela 1/3,"65,24"', '2026-11-29,Dl *Uberrides,"20,00"', '2026-11-29,Dl *Uberrides,"20,00"', '2026-11-11,Pagamento recebido,"- 1.234,50"']));
const january = parseStatementCsv(csv(['2026-12-08,Loja - Parcela 2/3,"65,23"', '2026-12-08,Comida Casa Silvana,"18,00"']));

test('parses decimal commas, payments, identical legitimate charges and quoted titles', () => {
  assert.equal(december.length, 4);
  assert.equal(december[3].amount, -1234.5);
  assert.equal(december[3].kind, 'payment');
  assert.notEqual(december[1].key, december[2].key);
  const quoted = parseStatementCsv('data;descrição;valor\n30/11/2026;"Loja; nome ""A""";12,34');
  assert.equal(quoted[0].title, 'Loja; nome "A"');
  assert.equal(quoted[0].date, '2026-11-30');
});

test('invalid files fail before changing state', () => {
  for (const input of ['a,b,c\n1,2,3', csv(['2026-02-30,Loja,12']), csv(['2026-12-01,Loja - Parcela 4/3,12']), csv(['2026-12-01,Loja,12,34']), 'date,title,amount\n', 'date,title,amount\n2026-12-01,"Loja,12']) assert.throws(() => parseStatementCsv(input));
});

test('reimport is idempotent, but keeps repeated real purchases', () => {
  const original = empty();
  const first = importStatement(original, card.id, '2026-12', december, 'dez.csv', 'new');
  const second = importStatement(first, card.id, '2026-12', december, 'dez.csv', 'sync');
  assert.equal(original.transactions.length, 0);
  assert.equal(second.installments.length, 1);
  assert.equal(second.transactions.length, 2);
  assert.equal(second.cardStatementPayments.length, 1);
  assert.equal(statementTotal(getStatements(second, card)[0]), 105.24);
  assert.deepEqual(second.transactions, first.transactions);
});

test('joins consecutive invoice installments, retaining exact cents per month', () => {
  const first = importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'new');
  const second = importStatement(first, card.id, '2027-01', january, 'jan.csv', 'new');
  assert.equal(second.installments.length, 1);
  assert.deepEqual(second.installments[0].invoiceEntries.map(entry => entry.amount), [65.24, 65.23]);
  assert.equal(statementTotal(getStatements(second, card).find(item => item.month === '2027-01')), 83.23);
});

test('sync removes stale rows from selected invoice and preserves other months/cards', () => {
  let state = importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'new');
  state = importStatement(state, card.id, '2027-01', january, 'jan.csv', 'new');
  state = importStatement(state, 'card-b', '2026-12', december, 'other.csv', 'new');
  const before = getStatements(state, state.cards[1]);
  state = importStatement(state, card.id, '2026-12', [december[0]], 'update.csv', 'sync');
  assert.equal(state.transactions.filter(tx => tx.paymentMethod === card.name && tx.invoiceMonth === '2026-12').length, 0);
  assert.equal(statementTotal(getStatements(state, card).find(item => item.month === '2027-01')), 83.23);
  assert.deepEqual(getStatements(state, state.cards[1]), before);
});

test('payment status belongs to one month/card and can be reversed', () => {
  let state = importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'new');
  state = importStatement(state, card.id, '2027-01', january, 'jan.csv', 'new');
  state = setStatementPaid(state, card.id, '2026-12', true);
  assert.equal(getStatements(state, card).find(item => item.month === '2026-12').status, 'paid');
  assert.equal(getStatements(state, card).find(item => item.month === '2027-01').status, 'open');
  assert.equal(state.installments[0].paidInstallments, 1);
  assert.equal(state.transactions.find(tx => tx.invoiceMonth === '2027-01').status, 'pendente');
  assert.equal(statementTotal(getStatements(state, card).find(item => item.month === '2026-12')), 105.24);
  state = importStatement(state, card.id, '2026-12', december, 'update.csv', 'sync');
  assert.equal(state.installments[0].paidInstallments, 1);
  assert.equal(getStatements(state, card).find(item => item.month === '2026-12').status, 'paid');
  state = setStatementPaid(state, card.id, '2026-12', false);
  assert.equal(state.installments[0].paidInstallments, 0);
});

test('new and sync modes enforce invoice existence', () => {
  assert.throws(() => importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'sync'));
  const state = importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'new');
  assert.throws(() => importStatement(state, card.id, '2026-12', december, 'dez.csv', 'new'));
});

test('sync corrects installment amount without creating another plan', () => {
  const first = importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'new');
  const corrected = december.map(line => line.kind === 'installment' ? { ...line, amount: 70 } : line);
  const result = importStatement(first, card.id, '2026-12', corrected, 'update.csv', 'sync');
  assert.equal(result.installments.length, 1);
  assert.equal(result.installments[0].invoiceEntries[0].amount, 70);
});

test('paying a later invoice does not falsely settle an earlier installment', () => {
  let state = importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'new');
  state = importStatement(state, card.id, '2027-01', january, 'jan.csv', 'new');
  state = setStatementPaid(state, card.id, '2027-01', true);
  assert.equal(state.installments[0].paidInstallments, 0);
  assert.equal(state.installments[0].invoiceEntries.find(entry => entry.month === '2026-12').paid, false);
  assert.equal(state.installments[0].invoiceEntries.find(entry => entry.month === '2027-01').paid, true);
  assert.equal(getStatements(state, card).find(item => item.month === '2026-12').status, 'open');
});

test('legacy records appear as invoices and do not duplicate on sync', () => {
  const state = empty();
  state.transactions.push({ id: 'legacy', invoiceMonth: '2026-12', date: '2026-11-29', title: 'Uber', amount: 20, type: 'expense', category: 'Uber', paymentMethod: card.name, status: 'pendente' });
  state.installments.push({ id: 'old-plan', title: 'Loja', totalAmount: 195.69, totalInstallments: 3, paidInstallments: 1, startDate: '2026-12-15', card: card.name, invoiceEntries: [{ month: '2027-01', installment: 2, amount: 65.23 }], category: 'Outros' });
  assert.equal(getStatements(state, card).length, 2);
  const result = importStatement(state, card.id, '2026-12', december, 'dez.csv', 'sync');
  assert.equal(result.installments.length, 1);
  assert.equal(result.installments[0].paidInstallments, 0);
  assert.equal(result.transactions.length, 2);
});

test('manual purchases and partial payments update only the selected invoice', () => {
  let state = importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'new');
  state = importStatement(state, card.id, '2027-01', january, 'jan.csv', 'new');
  state = addManualCardEntry(state, card.id, '2026-12', { kind: 'purchase', title: 'Compra manual', date: '2026-12-08', amount: 10, category: 'Outros' });
  state = addManualCardEntry(state, card.id, '2026-12', { kind: 'payment', title: 'Pagamento parcial', date: '2026-12-08', amount: 10, category: 'Outros' });
  const statement = getStatements(state, card).find(item => item.month === '2026-12');
  assert.equal(statementTotal(statement), 115.24);
  assert.equal(statementPaidAmount(statement), 10);
  assert.equal(statementBalance(statement), 105.24);
  assert.equal(statement.status, 'partial');
  assert.equal(state.transactions.filter(tx => tx.type === 'income').length, 0);
  assert.equal(getStatements(state, card).find(item => item.month === '2027-01').status, 'open');
  state = importStatement(state, card.id, '2026-12', december, 'update.csv', 'sync');
  const after = getStatements(state, card).find(item => item.month === '2026-12');
  assert.equal(statementBalance(after), 105.24);
  assert.equal(after.lines.filter(line => line.origin === 'manual').length, 2);
});

test('new purchases reopen a settled invoice for just the additional amount', () => {
  let state = importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'new');
  state = setStatementPaid(state, card.id, '2026-12', true);
  state = addManualCardEntry(state, card.id, '2026-12', { kind: 'purchase', title: 'Compra extra', date: '2026-12-08', amount: 10, category: 'Outros' });
  const invoice = getStatements(state, card)[0];
  assert.equal(invoice.status, 'partial');
  assert.equal(statementBalance(invoice), 10);
  assert.equal(statementPaidAmount(invoice), 105.24);
});

test('manual installments reconcile to the purchase total and merge with a later CSV', () => {
  let state = addManualCardEntry(empty(), card.id, '2026-12', { kind: 'purchase', title: 'Cadeira', date: '2026-11-30', amount: 10, category: 'Móveis', installments: 3 });
  assert.deepEqual(state.installments[0].invoiceEntries.map(entry => entry.amount), [3.33, 3.33, 3.34]);
  const lines = parseStatementCsv(csv(['2026-11-30,Cadeira - Parcela 1/3,"3,33"']));
  for (let i = 0; i < 2; i++) state = importStatement(state, card.id, '2026-12', lines, 'dez.csv', 'sync');
  const invoice = getStatements(state, card).find(item => item.month === '2026-12');
  assert.equal(state.installments.length, 1);
  assert.equal(invoice.lines.length, 1);
  assert.equal(statementTotal(invoice), 3.33);
  assert.equal(invoice.lines[0].category, 'Móveis');
  assert.equal(state.installments[0].totalAmount, 10);
});

test('applied payments stay applied when matching bank payments are synchronized', () => {
  let state = importStatement(empty(), card.id, '2026-12', december, 'dez.csv', 'new');
  state = addManualCardEntry(state, card.id, '2026-12', { kind: 'payment', title: 'Pagamento recebido', date: '2026-12-08', amount: 105.24, category: 'Outros' });
  const lines = [...december, ...parseStatementCsv(csv(['2026-12-08,Pagamento recebido,"-105,24"']))];
  state = importStatement(state, card.id, '2026-12', lines, 'update.csv', 'sync');
  const invoice = getStatements(state, card)[0];
  assert.equal(statementPaidAmount(invoice), 105.24);
  assert.equal(statementBalance(invoice), 0);
  assert.equal(invoice.status, 'paid');
  assert.equal(invoice.lines.length, 5);
});

test('manual entry validation rejects invalid amounts and installment counts', () => {
  for (const amount of [0, -10, NaN, Infinity]) assert.throws(() => addManualCardEntry(empty(), card.id, '2026-12', { kind: 'purchase', title: 'Compra', date: '2026-12-08', amount, category: 'Outros' }));
  assert.throws(() => addManualCardEntry(empty(), card.id, '2026-12', { kind: 'purchase', title: 'Compra', date: '2026-12-08', amount: .01, category: 'Outros', installments: 3 }));
});
