const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { webcrypto } = require('node:crypto');
const { loadTs } = require('./load-ts.cjs');
const code = ts.transpileModule(fs.readFileSync('src/utils/id.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const isolated = crypto => { const target = { exports: {} }; const context = { module: target, exports: target.exports }; if (crypto !== undefined) context.crypto = crypto; vm.runInNewContext(code, context); return target.exports.createId; };

test('uses native randomUUID when available', () => {
  assert.equal(isolated({ randomUUID: () => 'native-id' })(), 'native-id');
});

test('works on HTTP origins with getRandomValues but no randomUUID', () => {
  const generate = isolated({ getRandomValues: bytes => webcrypto.getRandomValues(bytes) });
  const ids = Array.from({ length: 1000 }, () => generate());
  assert.equal(new Set(ids).size, 1000);
  assert.match(ids[0], /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
});

test('works without a crypto API and produces distinct local IDs', () => {
  const generate = isolated();
  const ids = Array.from({ length: 1000 }, () => generate());
  assert.equal(new Set(ids).size, 1000);
});

test('purchases, payments, installments and house bills save without randomUUID', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: {} });
  try {
    const { initializeEntities, saveHouseBill } = loadTs('src/utils/houseBills.ts');
    const { addManualCardEntry, parseStatementCsv, importStatement } = loadTs('src/utils/statements.ts');
    let state = initializeEntities({ cards: [{ id: 'test', issuer: 'nubank', name: 'Nubank', label: 'Nubank', dueDay: 15 }], transactions: [], installments: [] });
    const common = { date: '2026-12-09', category: 'Outros', amount: 10, title: 'Teste' };
    state = addManualCardEntry(state, 'test', '2026-12', { ...common, kind: 'purchase' });
    state = addManualCardEntry(state, 'test', '2026-12', { ...common, kind: 'payment' });
    state = addManualCardEntry(state, 'test', '2026-12', { ...common, kind: 'purchase', installments: 2 });
    const lines = parseStatementCsv('date,title,amount\n2026-12-09,Outra loja - Parcela 1/3,"20,00"');
    state = importStatement(state, 'test', '2027-03', lines, 'invoice.csv', 'new');
    state = saveHouseBill(state, { accountId: 'account-enel', month: '2026-12', amount: 100, dueDate: '2026-12-15', status: 'pending' });
    assert.equal(state.installments.length, 2);
    assert.equal(state.houseBills.length, 1);
    assert.equal(new Set(state.transactions.map(tx => tx.id)).size, state.transactions.length);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor);
    else delete globalThis.crypto;
  }
});
