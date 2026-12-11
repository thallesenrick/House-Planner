import { useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  ReceiptText,
  Settings2,
  Wallet,
} from 'lucide-react';
import type { CasaState, HouseAccount, HouseBill } from '../types';
import { HOUSE_PROVIDERS } from '../data/houseProviders';
import { dueDateForMonth } from '../utils/houseBills';
import { formatBRL, formatDateBR } from '../utils/format';
import { SpotlightCard } from './reactbits';
import { StatusBadge } from './StatusBadge';
import { BILL_STATUS_OPTIONS, resolveBillStatus } from '../utils/status';
import { CurrencyInput } from './CurrencyInput';
import { Modal } from './Modal';
import { usePrivacy } from '../contexts/PrivacyContext';

interface Props {
  state: CasaState;
  onSaveAccount: (account: HouseAccount) => void;
  onSaveBill: (bill: Omit<HouseBill, 'id'> & { id?: string }) => void;
  onPaid: (id: string, paid: boolean) => void;
}

type BillForm = Omit<HouseBill, 'id'> & { id?: string };
const monthNow = () => new Date().toLocaleDateString('sv-SE').slice(0, 7);

export function HouseBillsView({ state, onSaveAccount, onSaveBill, onPaid }: Props) {
  const { mask } = usePrivacy();
  const [month, setMonth] = useState(monthNow());
  const [accountForm, setAccountForm] = useState<HouseAccount | null>(null);
  const [billForm, setBillForm] = useState<BillForm | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const accounts = state.houseAccounts ?? [];
  const bills = (state.houseBills ?? [])
    .filter((bill) => bill.month === month)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const total = bills.reduce((sum, bill) => sum + Math.round(bill.amount * 100), 0) / 100;
  const paid =
    bills
      .filter((bill) => bill.status === 'paid')
      .reduce((sum, bill) => sum + Math.round(bill.amount * 100), 0) / 100;
  const pending = Math.max(0, total - paid);
  const paidPct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

  const openBill = (account: HouseAccount, existing?: HouseBill) => {
    setError('');
    setBillForm(
      existing
        ? { ...existing }
        : {
            accountId: account.id,
            month,
            amount: account.defaultAmount ?? 0,
            dueDate: dueDateForMonth(month, account.dueDay),
            status: 'pending',
            notes: '',
          }
    );
  };

  const saveBill = (event: React.FormEvent) => {
    event.preventDefault();
    if (!billForm) return;
    try {
      onSaveBill(billForm);
      setMonth(billForm.month);
      setBillForm(null);
      setNotice('Cobrança salva e sincronizada com o resumo da casa.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a cobrança.');
    }
  };

  const saveAccount = (event: React.FormEvent) => {
    event.preventDefault();
    if (!accountForm) return;
    try {
      onSaveAccount(accountForm);
      setAccountForm(null);
      setNotice('Configuração da conta salva.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a conta.');
    }
  };

  const generateMonth = () => {
    let count = 0;
    try {
      for (const account of accounts) {
        if (!account.defaultAmount || !account.dueDay || bills.some((bill) => bill.accountId === account.id)) {
          continue;
        }
        onSaveBill({
          accountId: account.id,
          month,
          amount: account.defaultAmount,
          dueDate: dueDateForMonth(month, account.dueDay),
          status: 'pending',
        });
        count++;
      }
      setNotice(
        count
          ? `${count} cobrança(s) gerada(s) para o mês.`
          : 'Configure valor mensal e vencimento nas contas. As cobranças já lançadas são preservadas.'
      );
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'Não foi possível gerar as cobranças.');
    }
  };

  return (
    <div className="bills-view space-y-6">
      {/* Apple Home Large Header */}
      <PageHeader eyebrow="O essencial em dia" title="Contas da casa" subtitle="Acompanhe o mês. Cuide do que mantém a casa funcionando.">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="wallet-month-control">
            <Calendar size={15} />
            <input
              type="month"
              required
              value={month}
              onChange={(event) => event.target.value && setMonth(event.target.value)}
              className="cursor-pointer bg-transparent text-[12.5px] font-semibold outline-none"
              style={{ color: 'var(--ink-primary)' }}
            />
          </label>
          <button
            type="button"
            onClick={generateMonth}
            className="btn-shimmer inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2.5 text-[12.5px] font-semibold text-white"
          >
            <Plus size={15} />
            Gerar contas do mês
          </button>
        </div>
      </PageHeader>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl px-4 py-3 text-[13px] font-medium"
          style={{ background: 'var(--accent-tint-10)', color: 'var(--accent-primary)' }}
        >
          <Check size={15} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Apple Health-Style KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Total do mês
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{ background: 'var(--accent-tint-15)', color: 'var(--accent-primary)' }}
            >
              <Wallet size={15} />
            </span>
          </div>
          <p className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] tabular-nums">
            {mask(formatBRL(total))}
          </p>
          <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            {bills.length} cobrança(s) lançada(s)
          </p>
        </SpotlightCard>

        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Pago
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{ background: 'rgba(52,199,89,0.14)', color: 'var(--accent-green)' }}
            >
              <CheckCircle2 size={15} />
            </span>
          </div>
          <p
            className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] tabular-nums"
            style={{ color: 'var(--accent-green)' }}
          >
            {mask(formatBRL(paid))}
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--bg-inset)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${paidPct}%`, background: 'var(--accent-green)' }}
              />
            </div>
            <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              {paidPct}%
            </span>
          </div>
        </SpotlightCard>

        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Aguardando pagamento
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{ background: 'rgba(255,149,0,0.14)', color: 'var(--accent-amber)' }}
            >
              <Clock size={15} />
            </span>
          </div>
          <p
            className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] tabular-nums"
            style={{ color: pending > 0 ? 'var(--accent-amber)' : 'var(--ink-primary)' }}
          >
            {mask(formatBRL(pending))}
          </p>
          <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            {pending > 0 ? 'Pendente nesta competência' : 'Tudo quitado neste mês'}
          </p>
        </SpotlightCard>
      </div>

      {/* Apple Home Liquid Glass Utility Provider Cards */}
      <div className="grid gap-5 lg:grid-cols-3">
        {accounts.map((account) => {
          const provider = HOUSE_PROVIDERS[account.provider];
          const bill = bills.find((item) => item.accountId === account.id);
          const isPaid = bill?.status === 'paid';
          const providerAccent =
            account.provider === 'enel'
              ? '#ff2d55'
              : account.provider === 'cagece'
                ? '#007aff'
                : '#ff6b00';

          return (
            <SpotlightCard
              key={account.id}
              className="relative flex flex-col justify-between overflow-hidden p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -right-10 h-32 w-40 rounded-full opacity-15 blur-2xl"
                style={{ background: providerAccent }}
              />
              <div className="relative z-10">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="flex h-13 w-30 items-center justify-center rounded-2xl p-2.5"
                    style={{
                      backgroundColor: provider.logoBackground || '#ffffff',
                      border: '0.5px solid var(--border-soft)',
                      boxShadow: '0 4px 12px -6px rgba(15, 23, 42, 0.14)',
                    }}
                  >
                    <img
                      src={provider.logo}
                      alt={`Logo ${provider.name}${account.provider === 'mob' ? ' / Giga+ Fibra' : ''}`}
                      className="max-h-full w-full object-contain"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`Configurar ${provider.name}`}
                    onClick={() => {
                      setError('');
                      setAccountForm({ ...account });
                    }}
                    className="apple-icon-btn"
                  >
                    <Settings2 size={16} />
                  </button>
                </div>

                <div className="mt-5 flex items-baseline justify-between gap-2">
                  <div>
                    <h3 className="font-display text-[17px] font-semibold tracking-[-0.02em]">{provider.name}</h3>
                    <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                      {provider.service}
                    </p>
                  </div>
                  <StatusBadge status={bill ? resolveBillStatus(bill) : 'unbilled'} compact />
                </div>

                <div className="apple-inset-box mt-4 px-4 py-3.5">
                  <p className="font-display text-[28px] font-bold tracking-[-0.035em] tabular-nums">
                    {bill
                      ? mask(formatBRL(bill.amount))
                      : account.defaultAmount
                        ? mask(formatBRL(account.defaultAmount))
                        : 'Definir valor'}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]" style={{ color: 'var(--ink-secondary)' }}>
                    <span>
                      {bill
                        ? `Vence ${formatDateBR(bill.dueDate)}`
                        : account.dueDay
                          ? `Todo dia ${account.dueDay}`
                          : 'Configure o vencimento'}
                    </span>
                    {account.customerCode && (
                      <span className="truncate tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        Cód. {account.customerCode}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="apple-pill-secondary px-4 py-2 text-[12px]"
                  onClick={() => openBill(account, bill)}
                >
                  {bill ? 'Editar' : 'Lançar conta'}
                </button>
                {bill && !isPaid && (
                  <button
                    type="button"
                    onClick={() => onPaid(bill.id, true)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full px-4 py-2 text-[12px] font-semibold transition-transform active:scale-95"
                    style={{ background: 'rgba(52,199,89,0.14)', color: 'var(--accent-green)' }}
                  >
                    <Check size={13.5} />
                    Marcar pago
                  </button>
                )}
                <a
                  href={provider.website}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Portal
                  <ExternalLink size={11.5} />
                </a>
              </div>
            </SpotlightCard>
          );
        })}
      </div>

      {/* Apple Data Table — Cobranças do mês */}
      <SpotlightCard interactive={false} className="overflow-hidden">
        <div className="flex items-center gap-3 px-6 pt-5 pb-2">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full"
            style={{ color: 'var(--accent-primary)', background: 'var(--accent-tint-15)' }}
          >
            <ReceiptText size={16} />
          </span>
          <div>
            <h3 className="font-display text-[15.5px] font-semibold tracking-tight">Cobranças do mês</h3>
            <p className="text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
              Acompanhamento de vencimentos e quitação
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="apple-table">
            <thead>
              <tr>
                <th>Conta</th>
                <th>Vencimento</th>
                <th className="text-right">Valor</th>
                <th>Status</th>
                <th className="text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => {
                const account = accounts.find((item) => item.id === bill.accountId)!;
                const provider = HOUSE_PROVIDERS[account.provider];
                return (
                  <tr key={bill.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-7 w-11 shrink-0 items-center justify-center rounded-lg border px-1.5"
                          style={{
                            borderColor: 'var(--border-soft)',
                            backgroundColor: provider.logoBackground || '#ffffff',
                          }}
                        >
                          <img src={provider.logo} alt={provider.name} className="max-h-4 w-full object-contain" />
                        </span>
                        <div>
                          <div className="font-semibold">{provider.name}</div>
                          <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            {provider.service}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                      {formatDateBR(bill.dueDate)}
                    </td>
                    <td className="whitespace-nowrap text-right font-semibold tabular-nums">
                      {mask(formatBRL(bill.amount))}
                    </td>
                    <td>
                      <StatusBadge status={resolveBillStatus(bill)} />
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          className="apple-pill-secondary px-3 py-1.5 text-[11.5px]"
                          onClick={() => openBill(account, bill)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="apple-pill-tinted px-3 py-1.5 text-[11.5px]"
                          onClick={() => onPaid(bill.id, bill.status !== 'paid')}
                        >
                          {bill.status === 'paid' ? 'Reabrir' : 'Marcar pago'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!bills.length && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                    Nenhuma cobrança neste mês. Cadastre os valores ou clique em “Gerar contas do mês”.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SpotlightCard>

      {/* Account Config Modal */}
      <Modal
        open={Boolean(accountForm)}
        onClose={() => setAccountForm(null)}
        title={accountForm ? `Configurar ${HOUSE_PROVIDERS[accountForm.provider].name}` : 'Configurar conta'}
        maxWidthClass="max-w-md"
      >
        {accountForm && (
          <form onSubmit={saveAccount} className="space-y-4">
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Código do cliente / instalação</span>
              <input
                value={accountForm.customerCode}
                onChange={(event) => setAccountForm({ ...accountForm, customerCode: event.target.value })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Valor de referência</span>
                <CurrencyInput
                  min={0}
                  value={accountForm.defaultAmount}
                  onValueChange={(value) => setAccountForm({ ...accountForm, defaultAmount: value })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Dia do vencimento</span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={accountForm.dueDay ?? ''}
                  onChange={(event) =>
                    setAccountForm({
                      ...accountForm,
                      dueDay: event.target.value ? Number(event.target.value) : undefined,
                    })
                  }
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
            </div>
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Observações</span>
              <textarea
                value={accountForm.notes ?? ''}
                onChange={(event) => setAccountForm({ ...accountForm, notes: event.target.value })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
            <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
              O valor de referência serve para gerar novas cobranças e pode ser ajustado em cada mês.
            </p>
            {error && (
              <p role="alert" className="text-[13px] font-medium" style={{ color: 'var(--accent-berry)' }}>
                {error}
              </p>
            )}
            <button
              type="submit"
              className="btn-shimmer w-full cursor-pointer rounded-full py-3 text-[13.5px] font-semibold text-white"
            >
              Salvar configuração
            </button>
          </form>
        )}
      </Modal>

      {/* Bill Editor Modal */}
      <Modal
        open={Boolean(billForm)}
        onClose={() => setBillForm(null)}
        title={billForm?.id ? 'Editar cobrança' : 'Nova cobrança'}
        maxWidthClass="max-w-md"
      >
        {billForm && (
          <form onSubmit={saveBill} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Competência</span>
                <input
                  type="month"
                  required
                  value={billForm.month}
                  onChange={(event) => setBillForm({ ...billForm, month: event.target.value })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Valor da conta</span>
                <CurrencyInput
                  min={0.01}
                  required
                  value={billForm.amount}
                  onValueChange={(value) => setBillForm({ ...billForm, amount: value ?? 0 })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Vencimento</span>
                <input
                  type="date"
                  required
                  value={billForm.dueDate}
                  onChange={(event) => setBillForm({ ...billForm, dueDate: event.target.value })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Status</span>
                <select
                  value={billForm.status}
                  onChange={(event) =>
                    setBillForm({ ...billForm, status: event.target.value as HouseBill['status'] })
                  }
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                >
                  {BILL_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Observações</span>
              <textarea
                value={billForm.notes ?? ''}
                onChange={(event) => setBillForm({ ...billForm, notes: event.target.value })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
            {error && (
              <p role="alert" className="text-[13px] font-medium" style={{ color: 'var(--accent-berry)' }}>
                {error}
              </p>
            )}
            <button
              type="submit"
              className="btn-shimmer w-full cursor-pointer rounded-full py-3 text-[13.5px] font-semibold text-white"
            >
              Salvar cobrança
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
import { PageHeader } from './PageHeader';
