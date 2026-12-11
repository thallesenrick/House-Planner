import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Banknote,
  Calendar,
  CarFront,
  Check,
  CreditCard as CardIcon,
  FileText,
  History,
  Layers,
  PieChart as PieChartIcon,
  Plus,
  Settings2,
  ShoppingBasket,
  TrendingUp,
  Upload,
  Utensils,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { motion, useReducedMotion } from 'framer-motion';
import type { CardStatement, CasaState, CreditCard, InstallmentPlan, StatementLine } from '../types';
import {
  currentMonth,
  getStatements,
  parseStatementCsv,
  statementBalance,
  statementPaidAmount,
  statementTotal,
  type ManualCardEntry,
} from '../utils/statements';
import { CATEGORY_COLORS, formatBRL, formatDateBR } from '../utils/format';
import { BankLogo, BANK_ISSUERS } from './BankLogo';
import { WalletCardStage } from './WalletCardStage';
import './wallet.css';
import { SpotlightCard } from './reactbits';
import { Modal } from './Modal';
import { CurrencyInput } from './CurrencyInput';
import { CATEGORIES } from '../data/seed';
import { CategoryBadge } from './CategoryBadge';
import { CategoryVisualMark } from './BrandMark';
import { StatusBadge } from './StatusBadge';
import { getStatusMeta, resolveStatementStatus } from '../utils/status';
import { InstallmentSteps } from './InstallmentSteps';
import { usePrivacy } from '../contexts/PrivacyContext';

interface Props {
  state: CasaState;
  onAddCard: (card: Omit<CreditCard, 'id' | 'paidThisMonth'>) => CreditCard;
  onUpdateCard: (id: string, patch: Partial<CreditCard>) => void;
  onImport: (cardId: string, month: string, lines: StatementLine[], file: string, mode: 'new' | 'sync') => void;
  onPaid: (cardId: string, month: string, paid: boolean) => void;
  onAddEntry: (cardId: string, month: string, entry: ManualCardEntry) => void;
}

const tabs = [
  { id: 'invoice', title: 'Fatura atual', icon: FileText },
  { id: 'installments', title: 'Parcelamentos', icon: Layers },
  { id: 'charts', title: 'Gráficos', icon: BarChart3 },
  { id: 'import', title: 'Importar CSV', icon: Upload },
  { id: 'history', title: 'Histórico', icon: History },
] as const;

const labelMonth = (month: string) =>
  new Date(month + '-02T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

const shortMonthLabel = (month: string) => {
  const parts = new Date(month + '-02T12:00:00')
    .toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
    .replace('.', '')
    .split(/\s+de\s+/i);
  if (parts.length === 2) {
    const m = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    return `${m}/${parts[1]}`;
  }
  return month;
};

const monthDiff = (fromMonth: string, toMonth: string) => {
  const [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
};

const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const appleTooltipStyle: React.CSSProperties = {
  background: 'var(--lg-sidebar-bg, var(--glass-bg-strong))',
  backdropFilter: 'blur(28px) saturate(210%)',
  WebkitBackdropFilter: 'blur(28px) saturate(210%)',
  color: 'var(--ink-primary)',
  border: '1px solid var(--glass-border)',
  borderRadius: 16,
  boxShadow: 'var(--lg-sidebar-shadow, 0 16px 38px -12px rgba(15,23,42,0.22))',
  fontFamily: 'var(--font-sans)',
  fontSize: 12,
  fontWeight: 600,
  padding: '10px 14px',
};

type EntityForm = Omit<CreditCard, 'id' | 'paidThisMonth'>;
const initialForm = (): EntityForm => ({
  name: 'Nubank',
  label: 'Nubank',
  issuer: 'nubank' as CreditCard['issuer'],
  last4: '',
  dueDay: 15,
  closingDay: 8,
  limit: 0,
  color: '#820AD1',
});

export function CardsView({ state, onAddCard, onUpdateCard, onImport, onPaid, onAddEntry }: Props) {
  const { mask } = usePrivacy();
  const [selectedId, setSelectedId] = useState(state.cards[0]?.id ?? '');
  const card = state.cards.find((item) => item.id === selectedId) ?? state.cards[0];
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('invoice');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth());
  const statements = card ? getStatements(state, card) : [];
  const statement = statements.find((item) => item.month === selectedMonth);
  const total = statement ? statementTotal(statement) : 0;
  const installments = statement?.lines.filter((line) => line.kind === 'installment') ?? [];
  const purchases = statement?.lines.filter((line) => line.kind === 'purchase' || line.kind === 'credit') ?? [];
  const payments = statement?.lines.filter((line) => line.kind === 'payment') ?? [];
  const plans = state.installments.filter((plan) => plan.card === card?.name);
  const sum = (lines: StatementLine[]) =>
    lines.reduce((value, line) => value + Math.round(line.amount * 100), 0) / 100;

  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<StatementLine[] | null>(null);
  const [importMonth, setImportMonth] = useState(currentMonth());
  const [mode, setMode] = useState<'new' | 'sync'>('new');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reading, setReading] = useState(false);
  const readVersion = useRef(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(initialForm());
  const [formError, setFormError] = useState('');
  const [entryOpen, setEntryOpen] = useState(false);
  const [entryError, setEntryError] = useState('');
  const [entry, setEntry] = useState<ManualCardEntry>({
    kind: 'purchase',
    title: '',
    date: new Date().toLocaleDateString('sv-SE'),
    amount: 0,
    category: 'Outros',
    installments: 1,
  });

  const openEntry = (kind: ManualCardEntry['kind']) => {
    setEntry({
      kind,
      title: kind === 'payment' ? 'Pagamento da fatura' : '',
      date: new Date().toLocaleDateString('sv-SE'),
      amount: 0,
      category: 'Outros',
      installments: 1,
    });
    setEntryError('');
    setEntryOpen(true);
  };

  const saveEntry = (event: React.FormEvent) => {
    event.preventDefault();
    if (!card) return;
    try {
      onAddEntry(card.id, selectedMonth, entry);
      setEntryOpen(false);
      setTab('invoice');
      setNotice(
        entry.kind === 'payment'
          ? 'Pagamento registrado e saldo da fatura atualizado.'
          : 'Compra adicionada à fatura.'
      );
    } catch (reason) {
      setEntryError(reason instanceof Error ? reason.message : 'Não foi possível salvar.');
    }
  };

  const reduced = useReducedMotion();
  const availableMonths = [
    ...new Set([currentMonth(), selectedMonth, ...statements.map((item) => item.month)]),
  ]
    .sort()
    .reverse();

  useEffect(() => {
    if (!card) return;
    const invoices = getStatements(state, card);
    setSelectedMonth(
      invoices.some((invoice) => invoice.month === currentMonth())
        ? currentMonth()
        : invoices[0]?.month ?? currentMonth()
    );
  }, [card?.id]);

  const openForm = (editing: boolean) => {
    setFormError('');
    setEditId(editing && card ? card.id : null);
    setForm(editing && card ? { ...card } : initialForm());
    setFormOpen(true);
  };

  const saveCard = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.label.trim() || (form.issuer !== 'health' && form.issuer !== 'mei' && !/^\d{4}$/.test(form.last4))) {
      setFormError('Informe o nome e os quatro últimos dígitos.');
      return;
    }
    if (
      state.cards.some(
        (item) => item.id !== editId && item.name.toLowerCase() === form.label.trim().toLowerCase()
      )
    ) {
      setFormError('Use um nome diferente para identificar este cartão.');
      return;
    }
    if (
      (form.issuer === 'health' || form.issuer === 'mei') &&
      (!Number.isFinite(form.monthlyFee) || (form.monthlyFee ?? 0) <= 0)
    ) {
      setFormError('Informe uma mensalidade maior que zero.');
      return;
    }
    if (form.monthlyFee !== undefined && (!Number.isFinite(form.monthlyFee) || form.monthlyFee < 0)) {
      setFormError('Informe um valor mensal válido.');
      return;
    }
    const data = {
      ...form,
      recurringTitle:
        form.issuer === 'bb'
          ? form.recurringTitle?.trim() || 'FIES'
          : form.issuer === 'mei'
            ? form.recurringTitle?.trim() || 'DAS MEI'
            : undefined,
      name: form.label.trim(),
      label: form.label.trim(),
      billingStartMonth:
        (form.monthlyFee ?? 0) > 0 ? form.billingStartMonth ?? currentMonth() : undefined,
    };
    if (editId) onUpdateCard(editId, data);
    else setSelectedId(onAddCard(data).id);
    setFormOpen(false);
  };

  const readCsv = async (file?: File) => {
    const version = ++readVersion.current;
    setError('');
    setNotice('');
    setPreview(null);
    setFileName('');
    if (!file) {
      setReading(false);
      return;
    }
    setReading(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Selecione um CSV de até 10 MB.');
      const bytes = await file.arrayBuffer();
      let text: string;
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        text = new TextDecoder('windows-1252').decode(bytes);
      }
      const lines = parseStatementCsv(text);
      if (version !== readVersion.current) return;
      setPreview(lines);
      setFileName(file.name);
      const match = file.name.match(/(\d{4})-(\d{2})-\d{2}/);
      const month = match ? `${match[1]}-${match[2]}` : selectedMonth;
      setImportMonth(month);
      setMode(statements.some((item) => item.month === month) ? 'sync' : 'new');
    } catch (reason) {
      if (version === readVersion.current) {
        setError(reason instanceof Error ? reason.message : 'Não foi possível ler o arquivo.');
      }
    } finally {
      if (version === readVersion.current) setReading(false);
    }
  };

  const commitImport = () => {
    if (!card || !preview || reading) return;
    try {
      onImport(card.id, importMonth, preview, fileName, mode);
      setSelectedMonth(importMonth);
      setTab('invoice');
      setPreview(null);
      setNotice(
        `Fatura de ${labelMonth(importMonth)} ${mode === 'sync' ? 'sincronizada' : 'adicionada'} com sucesso.`
      );
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a fatura.');
    }
  };



  return (
    <div className="wallet-view space-y-6">
      {/* Apple Wallet Large Header */}
      <PageHeader eyebrow="Mais clareza para suas finanças" title="Carteira" subtitle="Cartões, faturas e compromissos. Tudo à vista.">
        <button
          type="button"
          className="btn-shimmer inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2.5 text-[12.5px] font-semibold text-white"
          onClick={() => openForm(false)}
        >
          <Plus size={15} />
          Adicionar cartão ou conta
        </button>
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

      {!card ? (
        <SpotlightCard interactive={false} className="p-12 text-center">
          <div
            className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full"
            style={{ background: 'var(--accent-tint-10)', color: 'var(--accent-primary)' }}
          >
            <CardIcon size={22} />
          </div>
          <h3 className="font-display text-lg font-semibold">Sua carteira começa aqui</h3>
          <p className="mx-auto mt-1.5 max-w-sm text-[13px]" style={{ color: 'var(--ink-secondary)' }}>
            Adicione cartões de crédito, plano de saúde ou guia DAS MEI e importe extratos CSV em segundos.
          </p>
          <button
            type="button"
            onClick={() => openForm(false)}
            className="btn-shimmer mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2.5 text-[13px] font-semibold text-white"
          >
            <Plus size={15} />
            Adicionar cartão ou conta
          </button>
        </SpotlightCard>
      ) : (
        <>
          {/* Apple Wallet Horizontal Entity Switcher */}
          <div className="wallet-collection-heading">
            <div><h2>Seus cartões e contas <span>{state.cards.length}</span></h2><p>Escolha um cartão para acompanhar o mês.</p></div>
            <label className="wallet-month-control" htmlFor="card-statement-month"><Calendar size={16} /><span className="sr-only">Competência da fatura</span>
              <select id="card-statement-month" value={selectedMonth} onChange={event => setSelectedMonth(event.target.value)}>
                {availableMonths.map(month => <option key={month} value={month}>{labelMonth(month)}</option>)}
              </select>
            </label>
          </div>
          <div
            className="wallet-account-rail flex gap-2.5 overflow-x-auto pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Selecionar cartão ou conta"
          >
            {state.cards.map((item) => {
              const isSelected = item.id === card.id;
              const itemStatements = getStatements(state, item);
              const itemStmt = itemStatements.find((s) => s.month === selectedMonth);
              const itemTotal = itemStmt ? statementTotal(itemStmt) : item.monthlyFee ?? 0;

              return (
                <motion.button
                  type="button"
                  key={item.id}
                  aria-pressed={isSelected}
                  whileHover={reduced ? undefined : { y: -3 }} whileTap={reduced ? undefined : { scale: .97 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 26 }}
                  onClick={() => {
                    setSelectedId(item.id);
                    setPreview(null);
                    setError('');
                    setNotice('');
                    readVersion.current++;
                    setReading(false);
                  }}
                  className="wallet-account-chip group relative flex min-w-[224px] shrink-0 cursor-pointer items-center gap-3 px-3.5 py-3 text-left"
                  style={{ '--account-color': item.issuer === 'health' ? '#f58216' : item.issuer === 'mei' ? '#0f766e' : item.color } as React.CSSProperties}
                >
                  {isSelected && <motion.span layoutId="wallet-account-selection" className="wallet-account-selection" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                  <div className="wallet-account-mini-card relative z-10" data-issuer={item.issuer}>
                    <BankLogo issuer={item.issuer} className="h-4 w-6" color={item.issuer === 'health' ? '#223263' : '#ffffff'} />
                  </div>
                  <div className="relative z-10 min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-[13px] font-semibold">{item.label}</span>
                      {isSelected && (
                        <span
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ background: 'var(--accent-primary)' }}
                        >
                          <Check size={10} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        {item.issuer === 'health'
                          ? item.planLabel || 'Saúde + Odonto'
                          : item.issuer === 'mei'
                            ? item.memberNumber || 'CNPJ MEI'
                            : `•••• ${item.last4}`}
                      </span>
                      {itemTotal > 0 && (
                        <span className="shrink-0 font-semibold tabular-nums" style={{ color: 'var(--ink-primary)' }}>
                          {mask(formatBRL(itemTotal))}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          <WalletCardStage card={card} total={total} onEdit={() => openForm(true)} />

          {/* Apple iOS 26 Liquid Glass Pill Tab Switcher */}
          <div className="flex items-center justify-between gap-3">
            <div role="tablist" aria-label="Faturas e pagamentos" className="wallet-workspace-tabs">
              {tabs.map((item) => {
                const activePlansCount =
                  item.id === 'installments'
                    ? plans.filter((plan) => plan.paidInstallments < plan.totalInstallments).length
                    : 0;
                return (
                  <button
                    type="button"
                    role="tab"
                    id={`card-tab-${item.id}`}
                    aria-controls={`card-panel-${item.id}`}
                    aria-selected={tab === item.id}
                    tabIndex={tab === item.id ? 0 : -1}
                    onKeyDown={(event) => {
                      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                      event.preventDefault();
                      const index = tabs.findIndex((value) => value.id === tab);
                      const next =
                        event.key === 'Home'
                          ? 0
                          : event.key === 'End'
                            ? tabs.length - 1
                            : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
                      setTab(tabs[next].id);
                      setError('');
                      document.getElementById('card-tab-' + tabs[next].id)?.focus();
                    }}
                    data-active={tab === item.id}
                    key={item.id}
                    onClick={() => {
                      setTab(item.id);
                      setError('');
                    }}
                  >
                    {tab === item.id && (
                      <motion.span
                        layoutId="wallet-tab-indicator"
                        className="wallet-tab-indicator"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <item.icon size={15} />
                    <span>{item.title}</span>
                    {activePlansCount > 0 && (
                      <span className="wallet-tab-badge tabular-nums">{activePlansCount}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <motion.section key={`${card.id}-${selectedMonth}-${tab}`} initial={{ opacity: 0, y: reduced ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .24 }} role="tabpanel" id={`card-panel-${tab}`} aria-labelledby={`card-tab-${tab}`} className="space-y-5">
            {tab === 'invoice' && (
              <>
                <InvoiceOverview
                  statement={statement}
                  month={selectedMonth}
                  onPurchase={() => openEntry('purchase')}
                  onPayment={() => openEntry('payment')}
                  onPaid={() => card && statement && onPaid(card.id, selectedMonth, statement.status !== 'paid')}
                />
                {!statement ? (
                  <EmptyInvoice
                    onImport={() => {
                      setImportMonth(selectedMonth);
                      setTab('import');
                    }}
                  />
                ) : (
                  <>
                    <InvoiceTable title="Parcelamentos" lines={installments} total={sum(installments)} plans={plans} />
                    <InvoiceTable title="Demais compras e contas" lines={purchases} total={sum(purchases)} />
                    {payments.length > 0 && (
                      <InvoiceTable
                        title="Pagamentos da fatura e do extrato"
                        lines={payments}
                        total={sum(payments)}
                        note="Estes pagamentos podem quitar faturas anteriores. Não entram como renda nem são descontados das compras desta fatura."
                      />
                    )}
                  </>
                )}
              </>
            )}

            {tab === 'installments' && (
              <InstallmentsTable
                plans={plans}
                month={selectedMonth}
                onAdd={() => {
                  openEntry('purchase');
                  setEntry((previous) => ({ ...previous, installments: 2 }));
                }}
              />
            )}

            {tab === 'charts' &&
              (statement ? (
                <StatementCharts statement={statement} statements={statements} reduced={Boolean(reduced)} />
              ) : (
                <EmptyInvoice onImport={() => setTab('import')} />
              ))}

            {tab === 'import' && (
              <SpotlightCard interactive={false} className="p-6">
                <CardSectionHeading
                  title="Importar fatura por CSV"
                  icon={Upload}
                  subtitle={`Extrato de ${card.label} · use o mês de vencimento da fatura`}
                />
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5 text-[12px] font-semibold">
                    <span className="block" style={{ color: 'var(--ink-secondary)' }}>
                      Modo de importação
                    </span>
                    <select
                      className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                      value={mode}
                      onChange={(event) => setMode(event.target.value as 'new' | 'sync')}
                    >
                      <option value="new">Adicionar nova fatura</option>
                      <option value="sync">Atualizar / sincronizar fatura existente</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-[12px] font-semibold">
                    <span className="block" style={{ color: 'var(--ink-secondary)' }}>
                      Mês de vencimento
                    </span>
                    <input
                      type="month"
                      required
                      className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                      value={importMonth}
                      onChange={(event) => setImportMonth(event.target.value)}
                    />
                  </label>
                </div>

                <label
                  className="mt-5 flex cursor-pointer flex-col items-center gap-3 rounded-[22px] border border-dashed p-9 text-center transition-colors hover:opacity-95"
                  style={{ borderColor: 'var(--accent-border-30)', background: 'var(--accent-tint-06)' }}
                >
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-full"
                    style={{ background: 'var(--accent-tint-15)', color: 'var(--accent-primary)' }}
                  >
                    <Upload size={22} />
                  </span>
                  <span className="text-[14px] font-semibold">
                    {reading ? 'Lendo arquivo CSV…' : fileName || 'Selecionar arquivo CSV'}
                  </span>
                  <span className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                    Nubank ou CSV com data, descrição e valor · até 10 MB
                  </span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="mt-1 max-w-full text-xs"
                    onChange={(event) => void readCsv(event.target.files?.[0])}
                  />
                </label>

                {mode === 'sync' && (
                  <p className="mt-4 text-[12.5px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    A sincronização substitui os lançamentos deste cartão e mês pelo CSV completo. Os outros meses são preservados e os parcelamentos correspondentes são reunidos.
                  </p>
                )}

                {preview && (
                  <div className="mt-5 space-y-4">
                    <div className="apple-inset-box flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <span className="block text-[13.5px] font-semibold">{preview.length} lançamentos lidos</span>
                        <span className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                          {preview.filter((line) => line.kind === 'installment').length} parcelas ·{' '}
                          {preview.filter((line) => line.kind === 'payment').length} pagamentos separados das compras
                        </span>
                      </div>
                      <strong className="text-[18px] font-bold tabular-nums">
                        {mask(formatBRL(statementTotal({ lines: preview } as CardStatement)))}
                      </strong>
                    </div>

                    <InvoiceTable
                      title="Prévia do arquivo"
                      lines={preview.slice(0, 15)}
                      note={preview.length > 15 ? `Exibindo os primeiros 15 de ${preview.length} lançamentos.` : undefined}
                    />

                    <button
                      type="button"
                      disabled={reading || !importMonth}
                      className="btn-shimmer cursor-pointer rounded-full px-6 py-3 text-[13px] font-semibold text-white disabled:opacity-50"
                      onClick={commitImport}
                    >
                      {mode === 'sync' ? 'Sincronizar fatura' : 'Adicionar fatura'}
                    </button>
                  </div>
                )}

                {error && (
                  <p role="alert" className="mt-4 text-[13px] font-medium" style={{ color: 'var(--accent-berry)' }}>
                    {error}
                  </p>
                )}
              </SpotlightCard>
            )}

            {tab === 'history' && (
              <SpotlightCard interactive={false} className="overflow-hidden">
                <div className="px-6 pt-6 pb-2">
                  <CardSectionHeading
                    title={`Histórico de faturas · ${card.label}`}
                    icon={History}
                    subtitle={`${statements.length} competência(s) registrada(s)`}
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="apple-table">
                    <thead>
                      <tr>
                        <th>Mês / vencimento</th>
                        <th className="text-right">Total</th>
                        <th className="text-right">Pago</th>
                        <th className="text-right">Restante</th>
                        <th>Status</th>
                        <th className="text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statements.map((item) => (
                        <tr key={item.key}>
                          <td>
                            <div className="font-semibold capitalize">{labelMonth(item.month)}</div>
                            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                              {card.dueDay ? `Vencimento dia ${card.dueDay}` : 'Vencimento a definir'}
                            </div>
                          </td>
                          <td className="whitespace-nowrap text-right font-semibold tabular-nums">
                            {mask(formatBRL(statementTotal(item)))}
                          </td>
                          <td className="whitespace-nowrap text-right tabular-nums" style={{ color: 'var(--accent-green)' }}>
                            {mask(formatBRL(statementPaidAmount(item)))}
                          </td>
                          <td className="whitespace-nowrap text-right tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                            {mask(formatBRL(statementBalance(item)))}
                          </td>
                          <td>
                            <StatusBadge status={resolveStatementStatus(item.status)} />
                            {item.paidAt && (
                              <span className="mt-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                                {new Date(item.paidAt).toLocaleDateString('pt-BR')}
                              </span>
                            )}
                          </td>
                          <td className="text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                className="apple-pill-secondary px-3 py-1.5 text-[11.5px]"
                                onClick={() => {
                                  setSelectedMonth(item.month);
                                  setTab('invoice');
                                }}
                              >
                                Ver fatura
                              </button>
                              {(item.status !== 'paid' || (item.settledAmount ?? statementTotal(item)) > 0) && (
                                <button
                                  type="button"
                                  className="apple-pill-tinted px-3 py-1.5 text-[11.5px]"
                                  onClick={() => onPaid(card.id, item.month, item.status !== 'paid')}
                                >
                                  {item.status === 'paid' ? 'Reabrir' : 'Marcar paga'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!statements.length && (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                            Nenhuma fatura importada para este cartão ou conta.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </SpotlightCard>
            )}
          </motion.section>
        </>
      )}

      {/* Manual Purchase / Payment Modal */}
      <Modal
        open={entryOpen}
        onClose={() => setEntryOpen(false)}
        title={entry.kind === 'payment' ? 'Registrar pagamento' : 'Adicionar compra'}
        subtitle={`${card?.label ?? ''} · ${labelMonth(selectedMonth)}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={saveEntry} className="space-y-4">
          <label className="block space-y-1.5 text-[12px] font-semibold">
            <span style={{ color: 'var(--ink-secondary)' }}>Descrição</span>
            <input
              required
              maxLength={200}
              value={entry.title}
              onChange={(event) => setEntry({ ...entry, title: event.target.value })}
              className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>
                {entry.kind === 'payment' ? 'Valor pago (R$)' : 'Valor total (R$)'}
              </span>
              <CurrencyInput
                min={0}
                value={entry.amount}
                onValueChange={(amount) => setEntry({ ...entry, amount: amount ?? 0 })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Data</span>
              <input
                type="date"
                required
                value={entry.date}
                onChange={(event) => setEntry({ ...entry, date: event.target.value })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
          </div>
          {entry.kind === 'purchase' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5 text-[12px] font-semibold">
                  <span style={{ color: 'var(--ink-secondary)' }}>Categoria</span>
                  <select
                    value={entry.category}
                    onChange={(event) =>
                      setEntry({ ...entry, category: event.target.value as ManualCardEntry['category'] })
                    }
                    className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                  >
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5 text-[12px] font-semibold">
                  <span style={{ color: 'var(--ink-secondary)' }}>Parcelas</span>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    required
                    value={entry.installments}
                    onChange={(event) => setEntry({ ...entry, installments: Number(event.target.value) })}
                    className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                  />
                </label>
              </div>
              <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                {(entry.installments ?? 1) > 1
                  ? 'A primeira parcela entra no mês selecionado. As próximas são distribuídas nos meses seguintes.'
                  : 'Compra à vista no cartão, lançada na fatura selecionada.'}
              </p>
            </>
          )}
          {entry.kind === 'payment' && (
            <p className="apple-inset-box p-3.5 text-[12px]" style={{ color: 'var(--ink-secondary)' }}>
              Este valor reduz o saldo da fatura selecionada. O status será atualizado conforme o valor restante.
            </p>
          )}
          {entryError && (
            <p role="alert" className="text-[13px] font-medium" style={{ color: 'var(--accent-berry)' }}>
              {entryError}
            </p>
          )}
          <button
            type="submit"
            className="btn-shimmer w-full cursor-pointer rounded-full py-3 text-[13.5px] font-semibold text-white"
          >
            Salvar {entry.kind === 'payment' ? 'pagamento' : 'compra'}
          </button>
        </form>
      </Modal>

      <EntityEditor
        open={formOpen}
        editing={Boolean(editId)}
        onClose={() => setFormOpen(false)}
        form={form}
        setForm={setForm}
        error={formError}
        onSave={saveCard}
      />
    </div>
  );
}

function EmptyInvoice({ onImport }: { onImport: () => void }) {
  return (
    <SpotlightCard interactive={false} className="p-12 text-center">
      <div
        className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full"
        style={{ background: 'var(--bg-inset)', color: 'var(--ink-secondary)' }}
      >
        <FileText size={20} />
      </div>
      <p className="text-[14px] font-semibold">Nenhuma fatura neste mês</p>
      <p className="mt-1 text-[12.5px]" style={{ color: 'var(--ink-muted)' }}>
        Importe o CSV da fatura ou adicione compras manualmente para acompanhar gastos e gráficos.
      </p>
      <button
        type="button"
        className="apple-pill-tinted mt-4 px-5 py-2.5 text-[12.5px]"
        onClick={onImport}
      >
        <Upload size={14} />
        Importar CSV
      </button>
    </SpotlightCard>
  );
}

function EntityEditor({
  open,
  editing,
  onClose,
  form,
  setForm,
  error,
  onSave,
}: {
  open: boolean;
  editing: boolean;
  onClose: () => void;
  form: EntityForm;
  setForm: React.Dispatch<React.SetStateAction<EntityForm>>;
  error: string;
  onSave: (event: React.FormEvent) => void;
}) {
  const health = form.issuer === 'health';
  const mei = form.issuer === 'mei';
  const nonCredit = health || mei;

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Editar cartão ou conta' : 'Adicionar à carteira'} maxWidthClass="max-w-lg">
      <form onSubmit={onSave} className="space-y-4">
        <label className="block space-y-1.5 text-[12px] font-semibold">
          <span style={{ color: 'var(--ink-secondary)' }}>Instituição / Tipo</span>
          <select
            className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
            value={form.issuer}
            onChange={(event) => {
              const entity = BANK_ISSUERS.find((item) => item.id === event.target.value)!;
              setForm({
                ...form,
                issuer: entity.id,
                label: entity.defaultLabel,
                color: entity.defaultColor,
                ...(entity.id === 'health'
                  ? {
                      recurringTitle: undefined,
                      monthlyFee: form.issuer === 'health' ? form.monthlyFee ?? 380 : 380,
                      billingStartMonth: form.billingStartMonth ?? currentMonth(),
                      dueDay: 0,
                      closingDay: 0,
                      planLabel: form.planLabel || 'Saúde + Odonto',
                    }
                  : entity.id === 'mei'
                    ? {
                        recurringTitle: 'DAS MEI',
                        monthlyFee: form.issuer === 'mei' ? form.monthlyFee ?? 86.05 : 86.05,
                        billingStartMonth: form.billingStartMonth ?? currentMonth(),
                        dueDay: 20,
                        closingDay: 20,
                        limit: 0,
                        planLabel: 'Guia Mensal · MEI',
                        network: 'Simples Nacional',
                      }
                    : entity.id === 'bb'
                      ? { monthlyFee: 600, recurringTitle: 'FIES', billingStartMonth: currentMonth() }
                      : { monthlyFee: undefined, recurringTitle: undefined, billingStartMonth: undefined }),
              });
            }}
          >
            {BANK_ISSUERS.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5 text-[12px] font-semibold">
          <span style={{ color: 'var(--ink-secondary)' }}>Como quer chamar?</span>
          <input
            required
            className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
            value={form.label}
            onChange={(event) => setForm({ ...form, label: event.target.value })}
          />
        </label>

        {health ? (
          <>
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Nome do titular</span>
              <input
                value={form.holderName ?? ''}
                onChange={(event) => setForm({ ...form, holderName: event.target.value })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Código da carteirinha</span>
                <input
                  value={form.memberNumber ?? ''}
                  onChange={(event) => setForm({ ...form, memberNumber: event.target.value })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Rede do plano</span>
                <input
                  value={form.network ?? ''}
                  onChange={(event) => setForm({ ...form, network: event.target.value })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
            </div>
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Tipo de plano</span>
              <input
                value={form.planLabel ?? 'Saúde + Odonto'}
                onChange={(event) => setForm({ ...form, planLabel: event.target.value })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Mensalidade</span>
                <CurrencyInput
                  required
                  min={0.01}
                  value={form.monthlyFee ?? 380}
                  onValueChange={(value) => setForm({ ...form, monthlyFee: value ?? 0 })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Início da cobrança</span>
                <input
                  type="month"
                  required
                  value={form.billingStartMonth ?? currentMonth()}
                  onChange={(event) => setForm({ ...form, billingStartMonth: event.target.value })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
            </div>
            <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
              A mensalidade é lançada uma vez por mês. Mudanças de valor valem para novas cobranças, preservando as anteriores.
            </p>
          </>
        ) : mei ? (
          <>
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Número do CNPJ</span>
              <input
                value={form.memberNumber ?? ''}
                onChange={(event) => setForm({ ...form, memberNumber: event.target.value })}
                placeholder="00.000.000/0001-00"
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px] tabular-nums"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Valor mensal DAS</span>
                <CurrencyInput
                  required
                  min={0.01}
                  value={form.monthlyFee ?? 86.05}
                  onValueChange={(value) => setForm({ ...form, monthlyFee: value ?? 0 })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Início da cobrança</span>
                <input
                  type="month"
                  required
                  value={form.billingStartMonth ?? currentMonth()}
                  onChange={(event) => setForm({ ...form, billingStartMonth: event.target.value })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
            </div>
            <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
              A guia DAS MEI é gerada automaticamente todo mês. Alterações preservam competências anteriores.
            </p>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Últimos 4 dígitos</span>
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                value={form.last4}
                onChange={(event) => setForm({ ...form, last4: event.target.value.replace(/\D/g, '') })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Cor</span>
              <input
                type="color"
                value={form.color}
                onChange={(event) => setForm({ ...form, color: event.target.value })}
                className="retro-input h-10 w-full rounded-2xl p-1"
              />
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5 text-[12px] font-semibold">
            <span style={{ color: 'var(--ink-secondary)' }}>
              Dia do vencimento{health && ' (opcional)'}
            </span>
            <input
              type="number"
              required={!health}
              min={1}
              max={31}
              value={form.dueDay || ''}
              onChange={(event) => setForm({ ...form, dueDay: Number(event.target.value) })}
              className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
            />
          </label>
          {!nonCredit && (
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Dia do fechamento</span>
              <input
                type="number"
                required
                min={1}
                max={31}
                value={form.closingDay}
                onChange={(event) => setForm({ ...form, closingDay: Number(event.target.value) })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
          )}
        </div>

        {!nonCredit && (
          <label className="block space-y-1.5 text-[12px] font-semibold">
            <span style={{ color: 'var(--ink-secondary)' }}>Limite</span>
            <CurrencyInput
              min={0}
              value={form.limit}
              onValueChange={(value) => setForm({ ...form, limit: value ?? 0 })}
              className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
            />
          </label>
        )}

        {form.issuer === 'bb' && (
          <fieldset className="apple-inset-box space-y-3 p-4">
            <legend className="px-1 text-[12px] font-semibold">Recorrência mensal</legend>
            <label className="block space-y-1.5 text-[12px] font-semibold">
              <span style={{ color: 'var(--ink-secondary)' }}>Descrição</span>
              <input
                required
                value={form.recurringTitle ?? 'FIES'}
                onChange={(event) => setForm({ ...form, recurringTitle: event.target.value })}
                className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Valor mensal</span>
                <CurrencyInput
                  min={0}
                  value={form.monthlyFee ?? 0}
                  onValueChange={(value) => setForm({ ...form, monthlyFee: value ?? 0 })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
              <label className="block space-y-1.5 text-[12px] font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>Início</span>
                <input
                  type="month"
                  value={form.billingStartMonth ?? currentMonth()}
                  onChange={(event) => setForm({ ...form, billingStartMonth: event.target.value })}
                  className="retro-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
                />
              </label>
            </div>
            <p className="text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
              Uma cobrança por mês. Use valor zero para desativar, preservando as cobranças anteriores.
            </p>
          </fieldset>
        )}

        {error && (
          <p role="alert" className="text-[12.5px] font-medium" style={{ color: 'var(--accent-berry)' }}>
            {error}
          </p>
        )}
        <button
          type="submit"
          className="btn-shimmer w-full cursor-pointer rounded-full py-3 text-[13.5px] font-semibold text-white"
        >
          Salvar na carteira
        </button>
      </form>
    </Modal>
  );
}

function CardSectionHeading({
  title,
  icon: Icon,
  subtitle,
}: {
  title: string;
  icon: React.ElementType;
  subtitle?: string;
}) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: 'var(--accent-tint-15)', color: 'var(--accent-primary)' }}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <h3 className="font-display text-[15.5px] font-semibold tracking-tight leading-tight">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-0.5 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

function InvoiceOverview({
  statement,
  month,
  onPurchase,
  onPayment,
  onPaid,
}: {
  statement?: CardStatement;
  month: string;
  onPurchase: () => void;
  onPayment: () => void;
  onPaid: () => void;
}) {
  const { mask } = usePrivacy();
  const total = statement ? statementTotal(statement) : 0;
  const paid = statement ? statementPaidAmount(statement) : 0;
  const remaining = statement ? statementBalance(statement) : 0;
  const paidPct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

  return (
    <SpotlightCard interactive={false} className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <CardSectionHeading
            title={`Fatura de ${labelMonth(month)}`}
            icon={FileText}
            subtitle={
              statement ? getStatusMeta(resolveStatementStatus(statement.status)).label : 'Nenhum lançamento neste mês'
            }
          />
          {statement && (
            <div className="mb-3">
              <StatusBadge status={resolveStatementStatus(statement.status)} />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPurchase}
            className="apple-pill-secondary px-3.5 py-2 text-[12px]"
          >
            <Plus size={14} />
            Adicionar compra
          </button>
          <button
            type="button"
            onClick={onPayment}
            className="apple-pill-secondary px-3.5 py-2 text-[12px]"
          >
            <Banknote size={14} />
            Registrar pagamento
          </button>
          {statement && (statement.status !== 'paid' || (statement.settledAmount ?? total) > 0) && (
            <button
              type="button"
              onClick={onPaid}
              className="btn-shimmer inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold text-white"
            >
              <Check size={14} />
              {statement.status === 'paid' ? 'Reabrir fatura' : 'Marcar fatura paga'}
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Total da fatura', value: total, color: 'var(--ink-primary)' },
          { label: 'Pago nesta fatura', value: paid, color: 'var(--accent-green)' },
          { label: 'Restante a pagar', value: remaining, color: remaining > 0 ? 'var(--accent-amber)' : 'var(--ink-secondary)' },
        ].map((item) => (
          <div key={item.label} className="apple-inset-box px-4 py-3.5">
            <p className="text-[11.5px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              {item.label}
            </p>
            <p
              className="mt-1.5 font-display text-[24px] font-semibold tracking-[-0.025em] tabular-nums"
              style={{ color: item.color }}
            >
              {mask(formatBRL(item.value))}
            </p>
          </div>
        ))}
      </div>

      {total > 0 && (
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            <span>Progresso de quitação</span>
            <span className="tabular-nums">{paidPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--bg-inset)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${paidPct}%`,
                background: paidPct >= 100 ? 'var(--accent-green)' : 'var(--accent-primary)',
              }}
            />
          </div>
        </div>
      )}
    </SpotlightCard>
  );
}

function InvoiceTable({
  title,
  lines,
  total,
  note,
  plans = [],
}: {
  title: string;
  lines: StatementLine[];
  total?: number;
  note?: string;
  plans?: InstallmentPlan[];
}) {
  const { mask } = usePrivacy();
  const hasInstallments = lines.some((line) => line.kind === 'installment');

  return (
    <SpotlightCard interactive={false} className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-2">
        <CardSectionHeading title={title} icon={hasInstallments ? Layers : FileText} subtitle={note} />
        {total !== undefined && (
          <span className="rounded-full px-3 py-1 text-[13px] font-semibold tabular-nums" style={{ background: 'var(--bg-inset)' }}>
            {mask(formatBRL(total))}
          </span>
        )}
      </div>

      <div className="max-h-[500px] overflow-auto">
        <table className="apple-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Descrição</th>
              <th>Categoria</th>
              {hasInstallments && <th>Etapas</th>}
              <th className="text-right">Valor</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const plan = plans.find((item) => item.id === line.planId);
              return (
                <tr key={line.key}>
                  <td className="whitespace-nowrap text-[12px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    {formatDateBR(line.date)}
                  </td>
                  <td className="min-w-44">
                    <div className="font-medium leading-snug">{line.title}</div>
                    {line.kind === 'installment' && (
                      <span className="mt-0.5 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                        Parcela {line.installment} de {line.totalInstallments}
                      </span>
                    )}
                    {line.kind === 'payment' && (
                      <span className="mt-0.5 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                        {line.appliesToInvoice ? 'Abatido desta fatura' : 'Informativo do extrato'}
                      </span>
                    )}
                    {line.origin === 'manual' && (
                      <span className="mt-0.5 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                        Adicionado manualmente
                      </span>
                    )}
                  </td>
                  <td>
                    <CategoryBadge category={line.category} />
                  </td>
                  {hasInstallments && (
                    <td>
                      {line.totalInstallments ? (
                        <InstallmentSteps
                          total={line.totalInstallments}
                          current={line.installment}
                          paid={plan?.paidInstallments ?? 0}
                          paidNumbers={plan?.invoiceEntries?.filter((entry) => entry.paid).map((entry) => entry.installment)}
                        />
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums">
                    {mask(formatBRL(line.amount))}
                  </td>
                </tr>
              );
            })}
            {!lines.length && (
              <tr>
                <td colSpan={hasInstallments ? 5 : 4} className="py-10 text-center text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                  Sem lançamentos nesta seção.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SpotlightCard>
  );
}

function InstallmentsTable({
  plans,
  month,
  onAdd,
}: {
  plans: InstallmentPlan[];
  month: string;
  onAdd: () => void;
}) {
  const { mask } = usePrivacy();
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');

  const getPaidCount = (plan: InstallmentPlan) => {
    const paidNums = plan.invoiceEntries?.filter((item) => item.paid).map((item) => item.installment) ?? [];
    return new Set([
      ...Array.from({ length: Math.min(plan.totalInstallments, Math.max(0, plan.paidInstallments)) }, (_, i) => i + 1),
      ...paidNums,
    ]).size;
  };

  const getFirstMonth = (plan: InstallmentPlan) => {
    if (plan.invoiceEntries && plan.invoiceEntries.length > 0) {
      const sorted = [...plan.invoiceEntries].sort((a, b) => a.installment - b.installment);
      const anchor = sorted[0];
      return shiftMonth(anchor.month, -(anchor.installment - 1));
    }
    return plan.startDate.slice(0, 7);
  };

  const getMonthlyEstimate = (plan: InstallmentPlan) => {
    if (plan.invoiceEntries && plan.invoiceEntries.length > 0) {
      const sorted = [...plan.invoiceEntries].sort((a, b) => b.installment - a.installment);
      if (sorted[0].amount > 0) return sorted[0].amount;
    }
    return plan.totalAmount / Math.max(1, plan.totalInstallments);
  };

  const amountInMonth = (plan: InstallmentPlan, targetMonth: string) => {
    const exact = plan.invoiceEntries?.find((item) => item.month === targetMonth);
    if (exact) return exact.amount;
    const firstMonth = getFirstMonth(plan);
    const parcelNum = monthDiff(firstMonth, targetMonth) + 1;
    if (parcelNum >= 1 && parcelNum <= plan.totalInstallments) {
      return getMonthlyEstimate(plan);
    }
    return 0;
  };

  const getEndMonth = (plan: InstallmentPlan) => {
    const firstMonth = getFirstMonth(plan);
    return shiftMonth(firstMonth, Math.max(0, plan.totalInstallments - 1));
  };

  const enriched = plans.map((plan) => {
    const paidCount = getPaidCount(plan);
    const completed = paidCount >= plan.totalInstallments;
    const paidNumbers = plan.invoiceEntries?.filter((item) => item.paid).map((item) => item.installment) ?? [];
    const currentEntry = plan.invoiceEntries?.find((item) => item.month === month);
    const nextEntry = plan.invoiceEntries?.find((item) => item.installment === paidCount + 1);
    const monthlyValue = currentEntry?.amount ?? nextEntry?.amount ?? getMonthlyEstimate(plan);
    const remainingCount = Math.max(0, plan.totalInstallments - paidCount);
    const knownUnpaid =
      plan.invoiceEntries?.filter((item) => !item.paid && item.installment > plan.paidInstallments) ?? [];
    const extraFutureCount = Math.max(0, remainingCount - knownUnpaid.length);
    const remainingValue = Math.min(
      plan.totalAmount,
      knownUnpaid.reduce((acc, item) => acc + item.amount, 0) + extraFutureCount * monthlyValue
    );
    const endMonth = getEndMonth(plan);
    const monthAmount = amountInMonth(plan, month);

    return {
      plan,
      paidCount,
      completed,
      paidNumbers,
      currentEntry,
      monthlyValue,
      remainingCount,
      remainingValue,
      endMonth,
      monthAmount,
    };
  });

  const activePlans = enriched.filter((item) => !item.completed);
  const donePlans = enriched.filter((item) => item.completed);
  const filteredPlans =
    filter === 'active' ? activePlans : filter === 'done' ? donePlans : enriched;

  const thisMonthTotal = enriched.reduce((acc, item) => acc + item.monthAmount, 0);
  const thisMonthActiveCount = enriched.filter((item) => item.monthAmount > 0).length;
  const totalRemaining = activePlans.reduce((acc, item) => acc + item.remainingValue, 0);
  const totalRemainingInstallments = activePlans.reduce((acc, item) => acc + item.remainingCount, 0);
  const totalContracted = enriched.reduce((acc, item) => acc + item.plan.totalAmount, 0);
  const overallPaidPct =
    totalContracted > 0
      ? Math.min(100, Math.round(((totalContracted - totalRemaining) / totalContracted) * 100))
      : 0;

  // 6-month installment horizon projection
  const horizon = Array.from({ length: 6 }, (_, idx) => {
    const target = shiftMonth(month, idx);
    const total = enriched.reduce((acc, item) => acc + amountInMonth(item.plan, target), 0);
    const count = enriched.filter((item) => amountInMonth(item.plan, target) > 0).length;
    return { month: target, label: shortMonthLabel(target), total, count, isCurrent: idx === 0 };
  });
  const maxHorizon = Math.max(1, ...horizon.map((h) => h.total));
  const futureRelief = Math.max(0, horizon[0].total - horizon[horizon.length - 1].total);

  return (
    <div className="space-y-5">
      {/* Executive Liquid Glass Installments KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpotlightCard interactive={false} className="p-5">
          <p className="text-[12px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Parcelas em {shortMonthLabel(month)}
          </p>
          <p className="mt-1.5 font-display text-[26px] font-bold tracking-[-0.03em] tabular-nums">
            {mask(formatBRL(thisMonthTotal))}
          </p>
          <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            {thisMonthActiveCount > 0
              ? `${thisMonthActiveCount} plano(s) cobrados nesta fatura`
              : 'Nenhuma parcela cobrada neste mês'}
          </p>
        </SpotlightCard>

        <SpotlightCard interactive={false} className="p-5">
          <p className="text-[12px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Saldo total restante
          </p>
          <p
            className="mt-1.5 font-display text-[26px] font-bold tracking-[-0.03em] tabular-nums"
            style={{ color: totalRemaining > 0 ? 'var(--accent-primary)' : 'var(--accent-green)' }}
          >
            {mask(formatBRL(totalRemaining))}
          </p>
          <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
            {activePlans.length > 0
              ? `${totalRemainingInstallments} parcela(s) futura(s) em ${activePlans.length} plano(s)`
              : 'Sem saldo parcelado pendente'}
          </p>
        </SpotlightCard>

        <SpotlightCard interactive={false} className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Progresso dos planos
            </p>
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
              style={{ background: 'var(--accent-tint-15)', color: 'var(--accent-primary)' }}
            >
              {overallPaidPct}% pago
            </span>
          </div>
          <p className="mt-1.5 font-display text-[26px] font-bold tracking-[-0.03em] tabular-nums">
            {donePlans.length}/{enriched.length}{' '}
            <span className="text-[13px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              quitados
            </span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--bg-inset)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${overallPaidPct}%`,
                background: overallPaidPct >= 100 ? 'var(--accent-green)' : 'var(--accent-primary)',
              }}
            />
          </div>
        </SpotlightCard>
      </div>

      {/* 6-Month Future Installment Projection Bar Strip */}
      {enriched.length > 0 && (
        <SpotlightCard interactive={false} className="p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <CardSectionHeading
              title="Projeção dos próximos 6 meses"
              icon={TrendingUp}
              subtitle="Veja como o peso das parcelas evolui conforme seus planos terminam"
            />
            {futureRelief > 0 && (
              <span
                className="mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold tabular-nums"
                style={{ background: 'rgba(52, 199, 89, 0.14)', color: 'var(--accent-green)' }}
              >
                Alívio de {mask(formatBRL(futureRelief))} até {horizon[horizon.length - 1].label}
              </span>
            )}
          </div>

          <div className="installment-projection-grid">
            {horizon.map((item) => {
              const heightPct = item.total > 0 ? Math.max(14, Math.round((item.total / maxHorizon) * 100)) : 4;
              return (
                <div key={item.month} className="installment-projection-col">
                  <span
                    className="truncate text-[11px] font-semibold tabular-nums"
                    style={{ color: item.isCurrent ? 'var(--accent-primary)' : 'var(--ink-primary)' }}
                  >
                    {mask(formatBRL(item.total))}
                  </span>
                  <div className="installment-projection-bar-wrap" title={`${labelMonth(item.month)}: ${item.count} parcela(s)`}>
                    <div
                      className="installment-projection-bar transition-all duration-500"
                      data-current={item.isCurrent}
                      style={{
                        height: `${heightPct}%`,
                        opacity: item.total > 0 ? 1 : 0.25,
                      }}
                    />
                  </div>
                  <div className="text-center">
                    <span
                      className="block text-[11.5px] font-semibold"
                      style={{ color: item.isCurrent ? 'var(--accent-primary)' : 'var(--ink-secondary)' }}
                    >
                      {item.label}
                    </span>
                    <span className="block text-[10px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {item.count} {item.count === 1 ? 'plano' : 'planos'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </SpotlightCard>
      )}

      {/* Filter Bar + CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="wallet-workspace-tabs" role="tablist" aria-label="Filtrar parcelamentos">
          {(
            [
              { id: 'all', label: 'Todos', count: enriched.length },
              { id: 'active', label: 'Em andamento', count: activePlans.length },
              { id: 'done', label: 'Quitados', count: donePlans.length },
            ] as const
          ).map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                data-active={active}
                aria-selected={active}
                onClick={() => setFilter(opt.id)}
              >
                {active && (
                  <motion.span
                    layoutId="installments-filter-indicator"
                    className="wallet-tab-indicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span>{opt.label}</span>
                <span className="wallet-tab-badge tabular-nums">{opt.count}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onAdd}
          className="btn-shimmer inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-semibold text-white"
        >
          <Plus size={14} />
          Nova compra parcelada
        </button>
      </div>

      {/* Modern Apple Installment Plan Cards */}
      {filteredPlans.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredPlans.map(
            ({
              plan,
              paidCount,
              completed,
              paidNumbers,
              currentEntry,
              monthlyValue,
              remainingCount,
              remainingValue,
              endMonth,
            }) => (
              <article key={plan.id} className="installment-plan-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <CategoryVisualMark category={plan.category} size="md" />
                    <div className="min-w-0">
                      <h4 className="truncate text-[14.5px] font-semibold tracking-[-0.015em]">
                        {plan.title}
                      </h4>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <CategoryBadge category={plan.category} />
                        {completed ? (
                          <StatusBadge status="quitado" />
                        ) : plan.startDate.slice(0, 7) > month ? (
                          <StatusBadge status="a_iniciar" />
                        ) : (
                          <StatusBadge
                            status="em_pagamento"
                            label={`${paidCount}/${plan.totalInstallments} pagas`}
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="font-display text-[18px] font-bold tracking-[-0.025em] tabular-nums">
                      {mask(formatBRL(monthlyValue))}
                      <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                        /mês
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      Total {mask(formatBRL(plan.totalAmount))}
                    </div>
                  </div>
                </div>

                {/* Apple Segmented Progress Timeline */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-medium">
                    <span style={{ color: 'var(--ink-secondary)' }}>
                      {currentEntry
                        ? `Parcela ${currentEntry.installment} de ${plan.totalInstallments} nesta fatura`
                        : completed
                          ? `Todas as ${plan.totalInstallments} parcelas quitadas`
                          : `${paidCount} de ${plan.totalInstallments} parcelas pagas`}
                    </span>
                    <span className="font-semibold tabular-nums" style={{ color: 'var(--ink-primary)' }}>
                      {Math.round((paidCount / Math.max(1, plan.totalInstallments)) * 100)}%
                    </span>
                  </div>
                  <InstallmentSteps
                    total={plan.totalInstallments}
                    current={currentEntry?.installment}
                    paid={plan.paidInstallments}
                    paidNumbers={paidNumbers}
                    variant="detailed"
                  />
                </div>

                {/* Footer: Remaining balance & payoff month */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[11.5px]"
                  style={{ borderColor: 'var(--border-soft)' }}
                >
                  <span style={{ color: completed ? 'var(--accent-green)' : 'var(--ink-secondary)' }}>
                    {completed ? (
                      'Plano quitado'
                    ) : (
                      <>
                        Restam <strong className="tabular-nums">{remainingCount}x</strong> ·{' '}
                        <strong className="tabular-nums">{mask(formatBRL(remainingValue))}</strong>
                      </>
                    )}
                  </span>
                  <span className="tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    {completed ? `Concluído em ${shortMonthLabel(endMonth)}` : `Termina em ${shortMonthLabel(endMonth)}`}
                  </span>
                </div>
              </article>
            )
          )}
        </div>
      ) : (
        <SpotlightCard interactive={false} className="p-10 text-center">
          <div
            className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full"
            style={{ background: 'var(--bg-inset)', color: 'var(--ink-secondary)' }}
          >
            <Layers size={20} />
          </div>
          <p className="text-[14px] font-semibold">
            {plans.length === 0 ? 'Nenhuma compra parcelada neste cartão' : 'Nenhum parcelamento neste filtro'}
          </p>
          <p className="mt-1 text-[12.5px]" style={{ color: 'var(--ink-muted)' }}>
            {plans.length === 0
              ? 'Adicione uma compra parcelada ou importe uma fatura CSV para acompanhar as parcelas automaticamente.'
              : 'Altere o filtro acima para visualizar os demais planos.'}
          </p>
        </SpotlightCard>
      )}
    </div>
  );
}

function StatementCharts({
  statement,
  statements,
  reduced,
}: {
  statement: CardStatement;
  statements: CardStatement[];
  reduced: boolean;
}) {
  const { mask } = usePrivacy();
  const expenseLines = statement.lines.filter((line) => line.kind !== 'payment');
  const categories = [...new Set(expenseLines.map((line) => line.category))]
    .map((name) => ({
      name,
      value:
        expenseLines
          .filter((line) => line.category === name)
          .reduce((sum, line) => sum + Math.round(line.amount * 100), 0) / 100,
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);

  const catTotal = categories.reduce((acc, item) => acc + item.value, 0);

  const baseThemes = [
    { name: 'Uber', icon: CarFront },
    { name: 'Alimentação', icon: Utensils },
    { name: 'Mercado & Dispensa', icon: ShoppingBasket },
    { name: 'Shopee', icon: ShoppingBasket },
    { name: 'Shein', icon: ShoppingBasket },
    { name: 'iFood', icon: Utensils },
    { name: '99 Corridas', icon: CarFront },
    { name: '99 Food', icon: Utensils },
  ] as const;

  const themes = baseThemes.filter(
    (theme) =>
      theme.name === 'Uber' ||
      theme.name === 'Alimentação' ||
      theme.name === 'Mercado & Dispensa' ||
      statements.some((item) => item.lines.some((line) => line.category === theme.name && line.kind !== 'payment'))
  );

  const monthly = [...statements]
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12)
    .map((item) => ({
      month: item.month.slice(5) + '/' + item.month.slice(2, 4),
      total: statementTotal(item),
      ...Object.fromEntries(
        themes.map((theme) => [
          theme.name,
          item.lines
            .filter((line) => line.category === theme.name && line.kind !== 'payment')
            .reduce((sum, line) => sum + Math.round(line.amount * 100), 0) / 100,
        ])
      ),
    }));

  const formatter = (value: number) => mask(formatBRL(value));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <SpotlightCard interactive={false} className="dashboard-chart p-6">
        <CardSectionHeading title="Gastos por Categoria" icon={PieChartIcon} subtitle={labelMonth(statement.month)} />
        <div className="h-60 min-w-0">
          {categories.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categories}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={64}
                  outerRadius={94}
                  paddingAngle={4}
                  cornerRadius={8}
                  isAnimationActive={!reduced}
                  animationDuration={550}
                >
                  {categories.map((item) => {
                    const col = CATEGORY_COLORS[item.name] ?? '#64748b';
                    return (
                      <Cell
                        key={item.name}
                        fill={col}
                        fillOpacity={0.18}
                        stroke={col}
                        strokeWidth={1.75}
                      />
                    );
                  })}
                </Pie>
                <Tooltip contentStyle={appleTooltipStyle} formatter={formatter} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-20 text-center text-[13px]" style={{ color: 'var(--ink-muted)' }}>
              Sem despesas para exibir.
            </p>
          )}
        </div>
        <div className="mt-3 space-y-2">
          {categories.map((item) => {
            const pct = catTotal > 0 ? Math.round((item.value / catTotal) * 100) : 0;
            return (
              <div key={item.name} className="apple-inset-box flex items-center justify-between gap-3 px-3.5 py-2 text-[12.5px]">
                <CategoryBadge category={item.name} />
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    {pct}%
                  </span>
                  <span className="font-semibold tabular-nums">{mask(formatBRL(item.value))}</span>
                </div>
              </div>
            );
          })}
        </div>
      </SpotlightCard>

      <SpotlightCard interactive={false} className="dashboard-chart p-6">
        <CardSectionHeading title="Evolução das Faturas" icon={TrendingUp} subtitle="Total de compras por mês" />
        <div className="mt-2 h-72 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly}>
              <CartesianGrid stroke="var(--border-soft)" strokeOpacity={0.5} vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--ink-muted)', fontFamily: 'var(--font-sans)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)', fontFamily: 'var(--font-sans)' }} width={56} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={appleTooltipStyle} formatter={formatter} cursor={{ fill: 'var(--accent-tint-06)', radius: 10 }} />
              <Bar
                dataKey="total"
                name="Total da fatura"
                fill="var(--accent-primary)"
                fillOpacity={0.15}
                stroke="var(--accent-primary)"
                strokeWidth={1.75}
                radius={[10, 10, 4, 4]}
                maxBarSize={42}
                isAnimationActive={!reduced}
                animationDuration={550}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SpotlightCard>

      {themes.map((theme) => (
        <SpotlightCard key={theme.name} interactive={false} className="dashboard-chart p-6">
          <div className="mb-4 flex items-center gap-3">
            <CategoryVisualMark category={theme.name} size="lg" />
            <div>
              <h3 className="font-display text-[15.5px] font-semibold tracking-tight leading-tight">
                {theme.name}
              </h3>
              <p className="mt-0.5 text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
                Comparativo mensal na fatura
              </p>
            </div>
          </div>
          <div className="h-48 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly}>
                <CartesianGrid stroke="var(--border-soft)" strokeOpacity={0.5} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--ink-muted)', fontFamily: 'var(--font-sans)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)', fontFamily: 'var(--font-sans)' }} width={50} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={appleTooltipStyle} formatter={formatter} cursor={{ fill: 'var(--accent-tint-06)', radius: 10 }} />
                <Bar
                  dataKey={theme.name}
                  fill={CATEGORY_COLORS[theme.name]}
                  fillOpacity={0.15}
                  stroke={CATEGORY_COLORS[theme.name]}
                  strokeWidth={1.75}
                  radius={[10, 10, 4, 4]}
                  maxBarSize={36}
                  isAnimationActive={!reduced}
                  animationDuration={550}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SpotlightCard>
      ))}
    </div>
  );
}
import { PageHeader } from './PageHeader';
