import { createId } from './id';
import type { CasaState, CreditCard, HouseAccount, HouseBill } from '../types';

export const defaultHealthEntity = (): CreditCard => ({ id: 'entity-health-plan', name: 'Plano de saúde', label: 'Plano de saúde', issuer: 'health', last4: '', dueDay: 0, closingDay: 0, limit: 0, color: '#0e7490', paidThisMonth: false, monthlyFee: 380, billingStartMonth: new Date().toLocaleDateString('sv-SE').slice(0, 7), planLabel: 'Saúde + Odonto', holderName: '', memberNumber: '', network: '' });

export function initializeEntities(state: CasaState): CasaState {
  const next = structuredClone(state);
  if (!next.entitiesSetup) {
    if (!next.cards.some(card => card.issuer === 'health')) next.cards.push(defaultHealthEntity());
    next.houseAccounts ??= ['enel', 'cagece', 'mob'].map(provider => ({ id: `account-${provider}`, provider: provider as HouseAccount['provider'], customerCode: '' }));
    next.houseBills ??= [];
    next.entitiesSetup = true;
  }
  if (!next.fiesSetup) {
    const ourocard = next.cards.find(card => card.issuer === 'bb' && /ourocard/i.test(`${card.name} ${card.label}`)) ?? next.cards.find(card => card.issuer === 'bb');
    if (ourocard) {
      ourocard.monthlyFee = 600;
      ourocard.recurringTitle = 'FIES';
      ourocard.billingStartMonth ??= new Date().toLocaleDateString('sv-SE').slice(0, 7);
      next.fiesSetup = true;
    }
  }
  return ensureRecurringCharges(next);
}

export function ensureRecurringCharges(state: CasaState, today = new Date().toLocaleDateString('sv-SE')): CasaState {
  const next = structuredClone(state);
  const current = today.slice(0, 7);
  for (const card of next.cards.filter(item => (item.monthlyFee ?? 0) > 0)) {
    const title = card.recurringTitle?.trim() || `Mensalidade · ${card.label}`;
    const start = card.billingStartMonth ?? current;
    const index = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
    for (let value = Math.max(index(start), index(current) - 119); value <= index(current); value++) {
      const month = `${Math.floor(value / 12)}-${String(value % 12 + 1).padStart(2, '0')}`;
      const id = `recurring:${card.id}:${month}`;
      if (next.transactions.some(tx => tx.id === id || (tx.paymentMethod === card.name && (tx.invoiceMonth ?? tx.date.slice(0, 7)) === month && tx.notes?.includes('[mensalidade-recorrente]')))) continue;
      const matchesTitle = (value: string) => card.recurringTitle ? value.toLocaleLowerCase('pt-BR').includes(card.recurringTitle.toLocaleLowerCase('pt-BR')) : /mensalidade|plano.*sa[uú]de/i.test(value);
      const importedFee = next.transactions.find(tx => tx.paymentMethod === card.name && (tx.invoiceMonth ?? tx.date.slice(0, 7)) === month && tx.type === 'expense' && matchesTitle(tx.title) && Math.round(tx.amount * 100) === Math.round(card.monthlyFee! * 100));
      if (importedFee) { importedFee.notes = `${importedFee.notes ?? ''} [mensalidade-recorrente]`; continue; }
      const statement = next.statements?.find(item => item.cardId === card.id && item.month === month);
      const amount = Math.round(card.monthlyFee! * 100) / 100;
      const date = month === current ? today : month + '-01';
      next.transactions.push({ id, invoiceMonth: month, sourceStatementKey: `${card.id}:${month}`, date, title, type: 'expense', amount, category: 'Contas Fixas', room: '', paymentMethod: card.name, status: statement?.status === 'paid' ? 'pago' : 'pendente', notes: '[mensalidade-recorrente] Cobrança mensal da entidade; não representa débito bancário automático.' });
      if (statement && !statement.lines.some(line => line.key === id)) {
        const before = statement.lines.filter(line => line.kind !== 'payment').reduce((sum, line) => sum + Math.round(line.amount * 100), 0);
        const explicit = statement.lines.filter(line => line.kind === 'payment' && line.appliesToInvoice).reduce((sum, line) => sum - Math.round(line.amount * 100), 0);
        statement.settledAmount ??= statement.status === 'paid' ? Math.max(0, before - explicit) / 100 : 0;
        statement.lines.push({ key: id, date, title, amount, category: 'Contas Fixas', kind: 'purchase' });
        const covered = Math.round(statement.settledAmount * 100) + explicit;
        statement.status = covered >= before + Math.round(amount * 100) ? 'paid' : covered > 0 ? 'partial' : 'open';
        if (statement.status !== 'paid') statement.paidAt = undefined;
        next.transactions.find(tx => tx.id === id)!.status = statement.status === 'paid' ? 'pago' : 'pendente';
      }
    }
  }
  return next;
}

const providerNames = { enel: 'Enel', cagece: 'Cagece', mob: 'Mob' };

export function saveHouseAccount(state: CasaState, account: HouseAccount): CasaState {
  if (account.dueDay !== undefined && (!Number.isInteger(account.dueDay) || account.dueDay < 1 || account.dueDay > 31)) throw new Error('Informe um vencimento entre 1 e 31.');
  if (account.defaultAmount !== undefined && (!Number.isFinite(account.defaultAmount) || account.defaultAmount < 0)) throw new Error('Valor mensal inválido.');
  const next = structuredClone(state);
  next.houseAccounts = (next.houseAccounts ?? []).map(item => item.id === account.id ? { ...account } : item);
  return next;
}

export function saveHouseBill(state: CasaState, input: Omit<HouseBill, 'id'> & { id?: string }): CasaState {
  const account = state.houseAccounts?.find(item => item.id === input.accountId);
  const date = new Date(input.dueDate + 'T12:00:00Z');
  if (!account || !/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month) || !Number.isFinite(input.amount) || Math.round(input.amount * 100) <= 0 || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== input.dueDate) throw new Error('Informe conta, competência, valor e vencimento válidos.');
  const duplicate = state.houseBills?.find(bill => bill.accountId === input.accountId && bill.month === input.month && bill.id !== input.id);
  if (duplicate) throw new Error('Esta conta já tem uma cobrança neste mês. Edite a cobrança existente.');
  const next = structuredClone(state);
  const bill: HouseBill = { ...input, id: input.id ?? createId(), amount: Math.round(input.amount * 100) / 100, paidAt: input.status === 'paid' ? input.paidAt ?? new Date().toISOString() : undefined };
  next.houseBills = [...(next.houseBills ?? []).filter(item => item.id !== bill.id), bill];
  const txId = `house-bill:${bill.id}`;
  next.transactions = [...next.transactions.filter(tx => tx.id !== txId), { id: txId, invoiceMonth: bill.month, date: bill.dueDate, title: `${providerNames[account.provider]} · ${bill.month.slice(5)}/${bill.month.slice(0, 4)}`, amount: bill.amount, type: 'expense', category: 'Contas Fixas', room: '', paymentMethod: 'Boleto', status: bill.status === 'paid' ? 'pago' : 'pendente', notes: `Conta de casa. ${bill.notes ?? ''}` }];
  return next;
}

export function setHouseBillPaid(state: CasaState, id: string, paid: boolean): CasaState {
  const bill = state.houseBills?.find(item => item.id === id);
  if (!bill) return state;
  return saveHouseBill(state, { ...bill, status: paid ? 'paid' : 'pending', paidAt: paid ? new Date().toISOString() : undefined });
}

export function dueDateForMonth(month: string, day?: number): string {
  if (!day) return '';
  const [year, number] = month.split('-').map(Number);
  const last = new Date(year, number, 0).getDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`;
}
