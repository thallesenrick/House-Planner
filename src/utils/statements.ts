import { createId } from './id';
import type { CardStatement, CasaState, Category, CreditCard, StatementLine } from '../types';

export const statementKey = (cardId: string, month: string) => `${cardId}:${month}`;
export const currentMonth = () => new Date().toLocaleDateString('sv-SE').slice(0, 7);
const cents = (value: number) => Math.round(value * 100);
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
const firstMonth = (month: string, number: number) => {
  const index = monthIndex(month) - number;
  return `${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, '0')}`;
};

export function detectCategory(title: string): Category {
  if (/shopee/i.test(title)) return 'Shopee';
  if (/shein/i.test(title)) return 'Shein';
  if (/ifd\*|\bifood\b/i.test(title)) return 'iFood';
  if (/99\s*food|99food/i.test(title)) return '99 Food';
  if (/99\s*(ride|app|pop|taxi|corrida)|\b99\*|\b99pop\b|\b99app\b/i.test(title)) return '99 Corridas';
  if (/uber/i.test(title)) return 'Uber';
  if (/comida casa|panatteria|nogueira paes|lanchonet|sushi|restaurante|el chancho/i.test(title)) return 'Alimentação';
  if (/supermercado|super do povo|baratao das aguas/i.test(title)) return 'Mercado & Dispensa';
  if (/google|microsoft\*xbox/i.test(title)) return 'Assinaturas Casa';
  if (/enelce/i.test(title)) return 'Contas Fixas';
  if (/carajas|material de con/i.test(title)) return 'Manutenção & Obra';
  return 'Outros';
}

/** RFC-style quoted CSV, including delimiters/newlines inside quoted fields. */
function csvRows(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const first = input.split(/\r?\n/, 1)[0];
  const separator = first.includes(';') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"') {
      if (quoted && input[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && char === separator) { row.push(field.trim()); field = ''; }
    else if (!quoted && (char === '\n' || char === '\r')) {
      if (char === '\r' && input[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; field = '';
    } else field += char;
  }
  if (quoted) throw new Error('O CSV contém aspas sem fechamento.');
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function parseStatementCsv(text: string): StatementLine[] {
  const rows = csvRows(text);
  const headers = (rows.shift() ?? []).map(normalize);
  const find = (names: string[]) => headers.findIndex(header => names.includes(header));
  const dateColumn = find(['date', 'data']);
  const titleColumn = find(['title', 'descricao', 'titulo']);
  const amountColumn = find(['amount', 'valor', 'valorr']);
  if ([dateColumn, titleColumn, amountColumn].some(index => index < 0)) throw new Error('Use um CSV com colunas date, title, amount (ou data, descrição, valor).');
  const occurrences = new Map<string, number>();
  const lines = rows.map((row, index): StatementLine => {
    if (row.length !== headers.length) throw new Error(`Quantidade de colunas inválida na linha ${index + 2}. Valores com vírgula devem estar entre aspas em arquivos separados por vírgula.`);
    let date = row[dateColumn] ?? '';
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(date)) date = date.split('/').reverse().join('-');
    const title = row[titleColumn]?.trim();
    const raw = (row[amountColumn] ?? '').replace(/R\$|\s/g, '');
    const decimal = raw.includes(',') ? (raw.lastIndexOf(',') > raw.lastIndexOf('.') ? raw.replace(/\./g, '').replace(',', '.') : raw.replace(/,/g, '')) : raw;
    const amount = Number(decimal);
    const parsedDate = new Date(date + 'T12:00:00Z');
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(amount) || !/^-?\d+(\.\d{1,2})?$/.test(decimal) || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) throw new Error(`Data, descrição ou valor inválido na linha ${index + 2}.`);
    const match = title.match(/\s*-\s*Parcela\s+(\d+)\/(\d+)\s*$/i);
    const installment = match ? Number(match[1]) : undefined;
    const totalInstallments = match ? Number(match[2]) : undefined;
    if (match && (!installment || !totalInstallments || installment > totalInstallments || totalInstallments > 600 || amount <= 0)) throw new Error(`Parcelamento inválido na linha ${index + 2}.`);
    const signature = `${date}|${title}|${cents(amount)}`;
    const occurrence = (occurrences.get(signature) ?? 0) + 1;
    occurrences.set(signature, occurrence);
    return { key: `${signature}|${occurrence}`, date, title, amount: cents(amount) / 100, category: detectCategory(title), kind: /pagamento recebido/i.test(title) && amount < 0 ? 'payment' : amount < 0 ? 'credit' : match ? 'installment' : 'purchase', installment, totalInstallments };
  });
  if (!lines.length) throw new Error('O CSV não contém lançamentos.');
  return lines;
}

/** Build a view of saved records without duplicating them during migration. */
export function getStatements(state: CasaState, card: CreditCard): CardStatement[] {
  const result = new Map<string, CardStatement>();
  const ensure = (month: string) => {
    if (!result.has(month)) result.set(month, { key: statementKey(card.id, month), cardId: card.id, month, status: 'open', lines: [] });
    return result.get(month)!;
  };
  state.transactions.filter(tx => tx.paymentMethod === card.name && tx.type === 'expense' && !tx.installmentRef).forEach(tx => {
    const month = tx.invoiceMonth ?? tx.date.slice(0, 7);
    ensure(month).lines.push({ key: tx.id, date: tx.date, title: tx.title, amount: tx.amount, category: tx.category, kind: tx.amount < 0 ? 'credit' : 'purchase' });
  });
  state.installments.filter(plan => plan.card === card.name).forEach(plan => {
    if (plan.invoiceEntries?.length) {
      plan.invoiceEntries.forEach(entry => ensure(entry.month).lines.push({ key: `${plan.id}:${entry.month}`, date: entry.date ?? '', title: plan.title, amount: entry.amount, category: plan.category, kind: 'installment', installment: entry.installment, totalInstallments: plan.totalInstallments, planId: plan.id }));
    } else if (plan.paidInstallments < plan.totalInstallments && plan.startDate.slice(0, 7) <= currentMonth()) {
      ensure(currentMonth()).lines.push({ key: plan.id, date: plan.startDate, title: plan.title, amount: cents(plan.totalAmount / plan.totalInstallments) / 100, category: plan.category, kind: 'installment', installment: plan.paidInstallments + 1, totalInstallments: plan.totalInstallments, planId: plan.id });
    }
  });
  state.cardStatementPayments?.filter(payment => payment.card === card.name).forEach(payment => ensure(payment.invoiceMonth).lines.push({ key: payment.id, date: payment.date, title: payment.title, amount: -payment.amount, category: 'Outros', kind: 'payment' }));
  (state.statements ?? []).filter(statement => statement.cardId === card.id).forEach(statement => result.set(statement.month, statement));
  return [...result.values()].sort((a, b) => b.month.localeCompare(a.month));
}

export function statementTotal(statement: CardStatement): number {
  return statement.lines.filter(line => line.kind !== 'payment').reduce((sum, line) => sum + cents(line.amount), 0) / 100;
}

export function statementPaidAmount(statement: CardStatement): number {
  const explicit = statement.lines.filter(line => line.kind === 'payment' && line.appliesToInvoice).reduce((sum, line) => sum - cents(line.amount), 0);
  const settled = statement.settledAmount !== undefined ? cents(statement.settledAmount) : statement.status === 'paid' ? Math.max(0, cents(statementTotal(statement)) - explicit) : 0;
  return (settled + explicit) / 100;
}

export function statementBalance(statement: CardStatement): number {
  return Math.max(0, cents(statementTotal(statement)) - cents(statementPaidAmount(statement))) / 100;
}

function updatePaymentStatus(state: CasaState, statement: CardStatement) {
  const paid = cents(statementPaidAmount(statement));
  const total = cents(statementTotal(statement));
  statement.status = total > 0 && paid >= total ? 'paid' : paid > 0 ? 'partial' : 'open';
  statement.paidAt = statement.status === 'paid' ? statement.paidAt ?? new Date().toISOString() : undefined;
  const card = state.cards.find(item => item.id === statement.cardId)!;
  state.transactions = state.transactions.map(tx => tx.paymentMethod === card.name && (tx.invoiceMonth ?? tx.date.slice(0, 7)) === statement.month && !tx.installmentRef ? { ...tx, status: statement.status === 'paid' ? 'pago' : 'pendente' } : tx);
  if (statement.month === currentMonth()) card.paidThisMonth = statement.status === 'paid';
}

/** Match manual entries one-to-one when the bank later reports the same charge. */
function mergeManualLines(lines: StatementLine[], existing?: CardStatement): StatementLine[] {
  const pending = [...(existing?.lines.filter(line => line.origin === 'manual' || line.appliesToInvoice) ?? [])];
  const imported = lines.map(line => {
    const titleKey = (title: string) => normalize(title.replace(/\s*-\s*Parcela\s+\d+\/\d+\s*$/i, ''));
    const index = pending.findIndex(manual => manual.date === line.date && titleKey(manual.title) === titleKey(line.title) && cents(manual.amount) === cents(line.amount) && manual.kind === line.kind && manual.installment === line.installment);
    const manual = index >= 0 ? pending.splice(index, 1)[0] : undefined;
    return { ...line, origin: manual?.origin === 'manual' ? 'manual' as const : 'csv' as const, category: manual?.category ?? line.category, appliesToInvoice: manual?.appliesToInvoice ?? line.appliesToInvoice };
  });
  return [...imported, ...pending];
}

export function importStatement(state: CasaState, cardId: string, month: string, lines: StatementLine[], sourceFile: string, mode: 'new' | 'sync'): CasaState {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Selecione um mês válido.');
  const card = state.cards.find(item => item.id === cardId);
  if (!card) throw new Error('Selecione um cartão.');
  const existing = getStatements(state, card).find(item => item.month === month);
  if (mode === 'new' && existing) throw new Error('Esta fatura já existe. Escolha “Atualizar / sincronizar”.');
  if (mode === 'sync' && !existing) throw new Error('Não há fatura neste mês. Escolha “Adicionar nova fatura”.');
  const key = statementKey(cardId, month);
  const next = structuredClone(state);
  // The file is a complete snapshot for this card/month; other invoices remain intact.
  next.transactions = next.transactions.filter(tx => !(tx.paymentMethod === card.name && (tx.invoiceMonth ?? tx.date.slice(0, 7)) === month && !tx.installmentRef));
  next.cardStatementPayments = (next.cardStatementPayments ?? []).filter(payment => !(payment.card === card.name && payment.invoiceMonth === month));
  const oldPlanIds = new Set(next.installments.filter(plan => plan.card === card.name && plan.invoiceEntries?.some(entry => entry.month === month)).map(plan => plan.id));
  const linked = new Set<string>();
  const prepared = mergeManualLines(lines, existing);
  for (const line of prepared) {
    if (line.kind === 'payment') {
      next.cardStatementPayments.push({ id: `${key}:${line.key}`, card: card.name, date: line.date, invoiceMonth: month, amount: -line.amount, title: line.title, notes: `Fonte: ${sourceFile}` });
    } else if (line.kind === 'installment') {
      const title = line.title.replace(/\s*-\s*Parcela\s+\d+\/\d+\s*$/i, '');
      const start = firstMonth(month, line.installment!);
      const candidates = next.installments.filter(plan => plan.card === card.name && !linked.has(plan.id) && normalize(plan.title) === normalize(title) && plan.totalInstallments === line.totalInstallments && plan.startDate.slice(0, 7) === start);
      let plan = candidates.find(plan => plan.invoiceEntries?.some(entry => entry.month === month && entry.installment === line.installment && Math.abs(cents(entry.amount) - cents(line.amount)) <= 3));
      if (!plan) {
        const close = candidates.filter(plan => Math.abs(cents(plan.totalAmount / plan.totalInstallments) - cents(line.amount)) <= 3);
        if (close.length > 1) throw new Error(`Mais de um parcelamento corresponde a “${title}”. Revise os registros antes de sincronizar.`);
        plan = close[0];
      }
      if (!plan && candidates.length === 1 && candidates[0].invoiceEntries?.some(entry => entry.month === month && entry.installment === line.installment)) plan = candidates[0];
      if (!plan && candidates.some(candidate => candidate.invoiceEntries?.some(entry => entry.month === month))) throw new Error(`Não foi possível identificar com segurança a compra “${title}”. Revise os parcelamentos antes de sincronizar.`);
      if (!plan) {
        plan = { id: createId(), title, brand: '', store: title, category: line.category, room: '', card: card.name, totalAmount: cents(line.amount) * line.totalInstallments! / 100, totalInstallments: line.totalInstallments!, paidInstallments: line.installment! - 1, startDate: `${start}-15`, dueDay: card.dueDay, invoiceEntries: [], notes: `Importado de ${sourceFile}. Início e total estimados pelas parcelas; pagamentos anteriores ao primeiro extrato não confirmados.` };
        next.installments.push(plan);
      }
      linked.add(plan.id);
      plan.invoiceEntries = [...(plan.invoiceEntries ?? []).filter(entry => entry.month !== month), { month, amount: line.amount, installment: line.installment!, date: line.date }].sort((a, b) => a.month.localeCompare(b.month));
      plan.paidInstallments = Math.min(plan.paidInstallments, line.installment! - 1);
      line.planId = plan.id;
      line.category = plan.category;
    } else {
      next.transactions.push({ id: `${key}:${line.key}`, sourceStatementKey: key, date: line.date, invoiceMonth: month, title: line.title, type: 'expense', amount: line.amount, category: line.category, room: '', paymentMethod: card.name, status: existing?.status === 'paid' ? 'pago' : 'pendente', notes: `Fonte: ${sourceFile}` });
    }
  }
  next.installments = next.installments.filter(plan => {
    if (!oldPlanIds.has(plan.id) || linked.has(plan.id)) return true;
    plan.invoiceEntries = plan.invoiceEntries?.filter(entry => entry.month !== month);
    return Boolean(plan.invoiceEntries?.length);
  });
  const statement: CardStatement = { key, cardId, month, lines: prepared, sourceFile, updatedAt: new Date().toISOString(), status: existing?.status ?? 'open', paidAt: existing?.paidAt, settledAmount: existing?.settledAmount ?? (existing?.status === 'paid' ? Math.max(0, statementPaidAmount(existing) - existing.lines.filter(line => line.kind === 'payment' && line.appliesToInvoice).reduce((sum, line) => sum - line.amount, 0)) : 0) };
  next.statements = [...(next.statements ?? []).filter(item => item.key !== key), statement];
  updatePaymentStatus(next, statement);
  return reconcilePaidPlans(next, cardId);
}

export interface ManualCardEntry {
  kind: 'purchase' | 'payment';
  title: string;
  date: string;
  amount: number;
  category: Category;
  installments?: number;
}

export function addManualCardEntry(state: CasaState, cardId: string, month: string, input: ManualCardEntry): CasaState {
  const card = state.cards.find(item => item.id === cardId);
  if (!card || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Selecione o cartão e o mês da fatura.');
  const date = new Date(input.date + 'T12:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== input.date || !Number.isFinite(input.amount) || cents(input.amount) <= 0 || !input.title.trim()) throw new Error('Informe descrição, data e valor maior que zero.');
  const count = input.kind === 'purchase' ? input.installments ?? 1 : 1;
  if (!Number.isInteger(count) || count < 1 || count > 600 || cents(input.amount) < count) throw new Error('Número de parcelas inválido para este valor.');
  const next = structuredClone(state);
  const existing = getStatements(next, card).find(item => item.month === month);
  const statement: CardStatement = existing ? structuredClone(existing) : { key: statementKey(cardId, month), cardId, month, status: 'open', lines: [] };
  // Preserve previously confirmed settlement when a paid invoice receives a new charge.
  statement.settledAmount ??= statement.status === 'paid' ? Math.max(0, statementPaidAmount(statement) - statement.lines.filter(line => line.kind === 'payment' && line.appliesToInvoice).reduce((sum, line) => sum - line.amount, 0)) : 0;
  const id = createId();
  const line: StatementLine = { key: id, date: input.date, title: input.title.trim(), amount: (input.kind === 'payment' ? -1 : 1) * cents(input.amount) / 100, category: input.category, kind: input.kind, origin: 'manual', appliesToInvoice: input.kind === 'payment' };
  if (input.kind === 'payment') {
    next.cardStatementPayments ??= [];
    next.cardStatementPayments.push({ id, card: card.name, date: input.date, invoiceMonth: month, amount: cents(input.amount) / 100, title: line.title, notes: 'Pagamento manual aplicado à fatura selecionada.' });
  } else if (count > 1) {
    const planId = createId();
    const base = Math.floor(cents(input.amount) / count);
    const entries = Array.from({ length: count }, (_, index) => ({ month: firstMonth(month, 1 - index), installment: index + 1, amount: (index === count - 1 ? cents(input.amount) - base * (count - 1) : base) / 100, date: input.date }));
    next.installments.push({ id: planId, title: line.title, brand: '', store: '', category: input.category, room: '', card: card.name, totalAmount: cents(input.amount) / 100, totalInstallments: count, paidInstallments: 0, startDate: `${month}-15`, dueDay: card.dueDay, invoiceEntries: entries, notes: 'Compra adicionada manualmente.' });
    Object.assign(line, { kind: 'installment', installment: 1, totalInstallments: count, planId, amount: entries[0].amount });
  } else {
    next.transactions.push({ id, sourceStatementKey: statement.key, invoiceMonth: month, date: line.date, title: line.title, type: 'expense', amount: line.amount, category: line.category, room: '', paymentMethod: card.name, status: 'pendente', notes: 'Compra adicionada manualmente.' });
  }
  statement.lines.push(line);
  statement.updatedAt = new Date().toISOString();
  next.statements = [...(next.statements ?? []).filter(item => item.key !== statement.key), statement];
  updatePaymentStatus(next, statement);
  return reconcilePaidPlans(next, cardId);
}

function reconcilePaidPlans(state: CasaState, cardId: string): CasaState {
  const card = state.cards.find(item => item.id === cardId)!;
  state.installments.filter(plan => plan.card === card.name && plan.invoiceEntries?.length).forEach(plan => {
    const entries = [...plan.invoiceEntries!].sort((a, b) => a.installment - b.installment);
    for (const entry of entries) entry.paid = Boolean(state.statements?.some(statement => statement.cardId === cardId && statement.month === entry.month && statement.status === 'paid'));
    let paid = entries[0].installment - 1;
    for (const entry of entries) {
      if (entry.installment !== paid + 1 || !state.statements?.some(statement => statement.cardId === cardId && statement.month === entry.month && statement.status === 'paid')) break;
      paid = entry.installment;
    }
    plan.paidInstallments = paid;
  });
  return state;
}

export function setStatementPaid(state: CasaState, cardId: string, month: string, paid: boolean): CasaState {
  const card = state.cards.find(item => item.id === cardId);
  if (!card) return state;
  const existing = getStatements(state, card).find(item => item.month === month);
  if (!existing) return state;
  const next = structuredClone(state);
  const explicit = existing.lines.filter(line => line.kind === 'payment' && line.appliesToInvoice).reduce((sum, line) => sum - cents(line.amount), 0) / 100;
  next.statements = [...(next.statements ?? []).filter(item => item.key !== existing.key), { ...existing, settledAmount: paid ? Math.max(0, statementTotal(existing) - explicit) : 0, status: paid ? 'paid' : explicit > 0 ? 'partial' : 'open', paidAt: paid ? new Date().toISOString() : undefined }];
  for (const line of existing.lines.filter(item => item.kind === 'installment' && item.planId)) {
    const plan = next.installments.find(item => item.id === line.planId);
    if (plan && !plan.invoiceEntries?.some(entry => entry.month === month)) plan.invoiceEntries = [...(plan.invoiceEntries ?? []), { month, installment: line.installment!, amount: line.amount, date: line.date }];
  }
  next.transactions = next.transactions.map(tx => tx.paymentMethod === card.name && (tx.invoiceMonth ?? tx.date.slice(0, 7)) === month && !tx.installmentRef ? { ...tx, status: paid ? 'pago' : 'pendente' } : tx);
  next.cards = next.cards.map(item => item.id === cardId && month === currentMonth() ? { ...item, paidThisMonth: paid } : item);
  updatePaymentStatus(next, next.statements.find(item => item.key === existing.key)!);
  return reconcilePaidPlans(next, cardId);
}
