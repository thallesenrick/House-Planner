import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, Banknote, CarFront, Check, CreditCard as CardIcon, FileText, History, Layers, PieChart as PieChartIcon, Plus, Settings2, ShoppingBasket, TrendingUp, Upload, Utensils } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from 'framer-motion';
import type { CardStatement, CasaState, CreditCard, InstallmentPlan, StatementLine } from '../types';
import { currentMonth, getStatements, parseStatementCsv, statementBalance, statementPaidAmount, statementTotal, type ManualCardEntry } from '../utils/statements';
import { CATEGORY_COLORS, formatBRL, formatDateBR } from '../utils/format';
import { BankLogo, BANK_ISSUERS } from './BankLogo';
import { CreditCardVisual } from './CreditCardVisual';
import { SpotlightCard } from './reactbits';
import { Modal } from './Modal';
import { CurrencyInput } from './CurrencyInput';
import { CATEGORIES } from '../data/seed';
import { CategoryBadge } from './CategoryBadge';
import { CategoryVisualMark } from './BrandMark';
import { StatusBadge } from './StatusBadge';
import { getStatusMeta, resolveStatementStatus } from '../utils/status';
import { InstallmentSteps } from './InstallmentSteps';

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
  { id: 'import', title: 'Importar fatura', icon: Upload },
  { id: 'history', title: 'Histórico', icon: History },
] as const;
const labelMonth = (month: string) => new Date(month + '-02T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const tooltipStyle = { background: 'var(--bg-surface-solid)', color: 'var(--ink-primary)', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: 12 };
type EntityForm = Omit<CreditCard, 'id' | 'paidThisMonth'>;
const initialForm = (): EntityForm => ({ name: 'Nubank', label: 'Nubank', issuer: 'nubank' as CreditCard['issuer'], last4: '', dueDay: 15, closingDay: 8, limit: 0, color: '#820AD1' });

export function CardsView({ state, onAddCard, onUpdateCard, onImport, onPaid, onAddEntry }: Props) {
  const [selectedId, setSelectedId] = useState(state.cards[0]?.id ?? '');
  const card = state.cards.find(item => item.id === selectedId) ?? state.cards[0];
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('invoice');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth());
  const statements = card ? getStatements(state, card) : [];
  const statement = statements.find(item => item.month === selectedMonth);
  const total = statement ? statementTotal(statement) : 0;
  const installments = statement?.lines.filter(line => line.kind === 'installment') ?? [];
  const purchases = statement?.lines.filter(line => line.kind === 'purchase' || line.kind === 'credit') ?? [];
  const payments = statement?.lines.filter(line => line.kind === 'payment') ?? [];
  const plans = state.installments.filter(plan => plan.card === card?.name);
  const sum = (lines: StatementLine[]) => lines.reduce((value, line) => value + Math.round(line.amount * 100), 0) / 100;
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
  const [entry, setEntry] = useState<ManualCardEntry>({ kind: 'purchase', title: '', date: new Date().toLocaleDateString('sv-SE'), amount: 0, category: 'Outros', installments: 1 });
  const openEntry = (kind: ManualCardEntry['kind']) => {
    setEntry({ kind, title: kind === 'payment' ? 'Pagamento da fatura' : '', date: new Date().toLocaleDateString('sv-SE'), amount: 0, category: 'Outros', installments: 1 });
    setEntryError(''); setEntryOpen(true);
  };
  const saveEntry = (event: React.FormEvent) => {
    event.preventDefault();
    if (!card) return;
    try {
      onAddEntry(card.id, selectedMonth, entry);
      setEntryOpen(false); setTab('invoice');
      setNotice(entry.kind === 'payment' ? 'Pagamento registrado e saldo da fatura atualizado.' : 'Compra adicionada à fatura.');
    } catch (reason) { setEntryError(reason instanceof Error ? reason.message : 'Não foi possível salvar.'); }
  };
  const reduced = useReducedMotion();
  const availableMonths = [...new Set([currentMonth(), selectedMonth, ...statements.map(item => item.month)])].sort().reverse();
  useEffect(() => {
    if (!card) return;
    const invoices = getStatements(state, card);
    setSelectedMonth(invoices.some(invoice => invoice.month === currentMonth()) ? currentMonth() : invoices[0]?.month ?? currentMonth());
  }, [card?.id]);

  const openForm = (editing: boolean) => {
    setFormError('');
    setEditId(editing && card ? card.id : null);
    setForm(editing && card ? { ...card } : initialForm());
    setFormOpen(true);
  };
  const saveCard = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.label.trim() || (form.issuer !== 'health' && form.issuer !== 'mei' && !/^\d{4}$/.test(form.last4))) { setFormError('Informe o nome e os quatro últimos dígitos.'); return; }
    if (state.cards.some(item => item.id !== editId && item.name.toLowerCase() === form.label.trim().toLowerCase())) { setFormError('Use um nome diferente para identificar este cartão.'); return; }
    if ((form.issuer === 'health' || form.issuer === 'mei') && (!Number.isFinite(form.monthlyFee) || (form.monthlyFee ?? 0) <= 0)) { setFormError('Informe uma mensalidade maior que zero.'); return; }
    if (form.monthlyFee !== undefined && (!Number.isFinite(form.monthlyFee) || form.monthlyFee < 0)) { setFormError('Informe um valor mensal valido.'); return; }
    const data = { ...form, recurringTitle: form.issuer === 'bb' ? form.recurringTitle?.trim() || 'FIES' : form.issuer === 'mei' ? form.recurringTitle?.trim() || 'DAS MEI' : undefined, name: form.label.trim(), label: form.label.trim(), billingStartMonth: (form.monthlyFee ?? 0) > 0 ? form.billingStartMonth ?? currentMonth() : undefined };
    if (editId) onUpdateCard(editId, data);
    else setSelectedId(onAddCard(data).id);
    setFormOpen(false);
  };
  const readCsv = async (file?: File) => {
    const version = ++readVersion.current;
    setError(''); setNotice(''); setPreview(null); setFileName('');
    if (!file) { setReading(false); return; }
    setReading(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Selecione um CSV de até 10 MB.');
      const bytes = await file.arrayBuffer();
      let text: string;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { text = new TextDecoder('windows-1252').decode(bytes); }
      const lines = parseStatementCsv(text);
      if (version !== readVersion.current) return;
      setPreview(lines); setFileName(file.name);
      const match = file.name.match(/(\d{4})-(\d{2})-\d{2}/);
      const month = match ? `${match[1]}-${match[2]}` : selectedMonth;
      setImportMonth(month);
      setMode(statements.some(item => item.month === month) ? 'sync' : 'new');
    } catch (reason) { if (version === readVersion.current) setError(reason instanceof Error ? reason.message : 'Não foi possível ler o arquivo.'); }
    finally { if (version === readVersion.current) setReading(false); }
  };
  const commitImport = () => {
    if (!card || !preview || reading) return;
    try {
      onImport(card.id, importMonth, preview, fileName, mode);
      setSelectedMonth(importMonth); setTab('invoice'); setPreview(null);
      setNotice(`Fatura de ${labelMonth(importMonth)} ${mode === 'sync' ? 'sincronizada' : 'adicionada'} com sucesso.`); setError('');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a fatura.'); }
  };

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="font-display text-2xl font-bold tracking-tight">Cartões e entidades</h1><p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>Faturas, gastos e pagamentos em um só lugar.</p></div>
      <button type="button" className="retro-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold" onClick={() => openForm(false)}><Plus size={15} /> Adicionar entidade</button>
    </div>
    {notice && <p role="status" className="rounded-xl border p-3 text-sm" style={{ background: 'var(--accent-tint-10)', borderColor: 'var(--accent-border-30)' }}>{notice}</p>}
    {!card ? <SpotlightCard interactive={false} className="p-10 text-center"><CardIcon className="mx-auto mb-3" /><h2 className="font-bold">Cadastre sua primeira entidade</h2><p className="mt-2 text-sm" style={{ color: 'var(--ink-muted)' }}>Depois, importe um CSV para acompanhar suas faturas.</p><button type="button" onClick={() => openForm(false)} className="retro-btn mt-5 rounded-xl px-4 py-2 text-sm">Cadastrar entidade</button></SpotlightCard> : <>
      <div className="flex gap-3 overflow-x-auto pb-1" role="group" aria-label="Selecionar entidade">
        {state.cards.map(item => <button type="button" key={item.id} aria-pressed={item.id === card.id} onClick={() => { setSelectedId(item.id); setPreview(null); setError(''); setNotice(''); readVersion.current++; setReading(false); }} className="flex min-w-44 shrink-0 items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors" style={{ borderColor: item.id === card.id ? 'var(--accent-primary)' : 'var(--border-strong)', background: item.id === card.id ? 'var(--accent-tint-10)' : 'var(--bg-surface)' }}><BankLogo issuer={item.issuer} className="h-7 w-8" color={item.color} /><span className="flex-1"><span className="block text-sm font-bold">{item.label}</span><span className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>{item.issuer === 'health' ? item.planLabel || 'Saúde + Odonto' : item.issuer === 'mei' ? item.memberNumber || 'CNPJ MEI' : '•••• ' + item.last4}</span></span>{item.id === card.id && <Check size={15} style={{ color: 'var(--accent-primary)' }} />}</button>)}
      </div>
      <div className="grid items-center gap-5 md:grid-cols-[minmax(240px,340px)_1fr]">
        <CreditCardVisual card={{ ...card, totalInvoice: total, installmentPortion: sum(installments), directPortion: sum(purchases), utilization: card.limit ? total / card.limit * 100 : 0 }} previewOnly />
        <div className="space-y-4 p-2"><div className="flex items-center justify-between gap-3"><div><p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Entidade selecionada</p><h2 className="mt-1 font-display text-xl font-bold">{card.label}</h2></div><button type="button" aria-label="Editar entidade selecionada" onClick={() => openForm(true)} className="retro-btn rounded-lg p-2"><Settings2 size={17} /></button></div><div className="flex flex-wrap gap-5 text-sm"><span>Vencimento <strong>{card.dueDay ? 'dia ' + card.dueDay : 'A definir'}</strong></span>{card.issuer === 'health' ? <span>Mensalidade <strong>{formatBRL(card.monthlyFee ?? 0)}</strong></span> : card.issuer === 'mei' ? <><span>Guia DAS <strong>{formatBRL(card.monthlyFee ?? 0)}/mês</strong></span>{card.memberNumber && <span>CNPJ <strong className="font-mono">{card.memberNumber}</strong></span>}</> : <><span>Fechamento <strong>dia {card.closingDay}</strong></span>{(card.monthlyFee ?? 0) > 0 && <span>{card.recurringTitle || 'Recorrência'} <strong>{formatBRL(card.monthlyFee ?? 0)}/mês</strong></span>}</>}</div><div><label htmlFor="card-statement-month" className="mb-1 block text-xs font-semibold">Mês da fatura</label><select id="card-statement-month" className="retro-input w-full max-w-xs rounded-xl px-3 py-2 text-sm" value={selectedMonth} onChange={event => setSelectedMonth(event.target.value)}>{availableMonths.map(month => <option value={month} key={month}>{labelMonth(month)}</option>)}</select></div></div>
      </div>
      <div role="tablist" aria-label="Faturas da entidade" className="flex gap-1 overflow-x-auto border-b pb-2" style={{ borderColor: 'var(--border-strong)' }}>{tabs.map(item => <button type="button" role="tab" id={`card-tab-${item.id}`} aria-controls={`card-panel-${item.id}`} aria-selected={tab === item.id} key={item.id} onClick={() => { setTab(item.id); setError(''); }} className="flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold" style={{ background: tab === item.id ? 'var(--accent-tint-10)' : 'transparent', color: tab === item.id ? 'var(--accent-primary)' : 'var(--ink-secondary)' }}><item.icon size={15} />{item.title}</button>)}</div>
      <section role="tabpanel" id={`card-panel-${tab}`} aria-labelledby={`card-tab-${tab}`} className="space-y-5">
        {tab === 'invoice' && <>
          <InvoiceOverview statement={statement} month={selectedMonth} onPurchase={() => openEntry('purchase')} onPayment={() => openEntry('payment')} onPaid={() => card && statement && onPaid(card.id, selectedMonth, statement.status !== 'paid')} />
          {!statement ? <EmptyInvoice onImport={() => { setImportMonth(selectedMonth); setTab('import'); }} /> : <><InvoiceTable title="Parcelamentos" lines={installments} total={sum(installments)} plans={plans} /><InvoiceTable title="Demais compras e contas" lines={purchases} total={sum(purchases)} />{payments.length > 0 && <InvoiceTable title="Pagamentos da fatura e do extrato" lines={payments} total={sum(payments)} note="Estes pagamentos podem quitar faturas anteriores. Não entram como renda nem são descontados das compras desta fatura." />}</>}
        </>}
        {tab === 'installments' && <InstallmentsTable plans={plans} month={selectedMonth} onAdd={() => { openEntry('purchase'); setEntry(previous => ({ ...previous, installments: 2 })); }} />}
        {tab === 'charts' && (statement ? <StatementCharts statement={statement} statements={statements} reduced={Boolean(reduced)} /> : <EmptyInvoice onImport={() => setTab('import')} />)}
        {tab === 'import' && <SpotlightCard interactive={false} className="p-5 sm:p-6"><h2 className="text-lg font-bold">Importar fatura por CSV</h2><p className="mt-2 text-sm" style={{ color: 'var(--ink-secondary)' }}>Envie o extrato completo da entidade {card.label}. O mês é o vencimento da fatura, não o mês da compra.</p><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-xs font-semibold"><span className="block">Ação</span><select className="retro-input w-full rounded-xl px-3 py-2.5" value={mode} onChange={event => setMode(event.target.value as 'new' | 'sync')}><option value="new">Adicionar nova fatura</option><option value="sync">Atualizar / sincronizar fatura existente</option></select></label><label className="space-y-2 text-xs font-semibold"><span className="block">Mês de vencimento</span><input type="month" required className="retro-input w-full rounded-xl px-3 py-2.5" value={importMonth} onChange={event => setImportMonth(event.target.value)} /></label></div><label className="mt-5 flex cursor-pointer flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center" style={{ borderColor: 'var(--accent-border-30)', background: 'var(--accent-tint-06)' }}><Upload size={25} style={{ color: 'var(--accent-primary)' }} /><span className="text-sm font-semibold">{reading ? 'Lendo CSV…' : fileName || 'Selecionar arquivo CSV'}</span><span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Nubank ou CSV com data, descrição e valor · até 10 MB</span><input type="file" accept=".csv,text/csv" className="max-w-full text-xs" onChange={event => void readCsv(event.target.files?.[0])} /></label>{mode === 'sync' && <p className="mt-4 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>A sincronização substitui os lançamentos deste cartão e mês pelo CSV completo. Os outros meses são preservados e os parcelamentos correspondentes são reunidos.</p>}{preview && <div className="mt-5 space-y-4"><div className="grid grid-cols-2 gap-3 rounded-xl p-4" style={{ background: 'var(--bg-inset)' }}><span className="text-sm">{preview.length} lançamentos lidos</span><strong className="text-right font-mono">{formatBRL(statementTotal({ lines: preview } as CardStatement))}</strong><span className="col-span-2 text-xs" style={{ color: 'var(--ink-muted)' }}>{preview.filter(line => line.kind === 'installment').length} parcelas · {preview.filter(line => line.kind === 'payment').length} pagamentos separados das compras</span></div><InvoiceTable title="Prévia do arquivo" lines={preview.slice(0, 15)} note={preview.length > 15 ? `Exibindo os primeiros 15 de ${preview.length} lançamentos.` : undefined} /><button type="button" disabled={reading || !importMonth} className="retro-btn rounded-xl px-5 py-3 text-sm font-semibold disabled:opacity-50" style={{ background: 'var(--accent-primary)', color: '#fff' }} onClick={commitImport}>{mode === 'sync' ? 'Sincronizar fatura' : 'Adicionar fatura'}</button></div>}{error && <p role="alert" className="mt-4 text-sm" style={{ color: 'var(--accent-berry)' }}>{error}</p>}</SpotlightCard>}
        {tab === 'history' && <SpotlightCard interactive={false} className="p-5"><h2 className="mb-4 text-lg font-bold">Histórico de faturas · {card.label}</h2><div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-xs"><thead style={{ color: 'var(--ink-muted)' }}><tr><th className="p-3">Mês / vencimento</th><th className="p-3">Total de compras</th><th className="p-3">Pago</th><th className="p-3">Restante</th><th className="p-3">Status</th><th className="p-3">Ações</th></tr></thead><tbody>{statements.map(item => <tr key={item.key} className="border-t" style={{ borderColor: 'var(--border-soft)' }}><td className="p-3 capitalize">{labelMonth(item.month)}<span className="mt-1 block text-[10px]" style={{ color: 'var(--ink-muted)' }}>{card.dueDay ? 'Dia ' + card.dueDay : 'Vencimento a definir'}</span></td><td className="p-3 font-mono font-semibold">{formatBRL(statementTotal(item))}</td><td className="p-3 font-mono">{formatBRL(statementPaidAmount(item))}</td><td className="p-3 font-mono">{formatBRL(statementBalance(item))}</td><td className="p-3"><StatusBadge status={resolveStatementStatus(item.status)} />{item.paidAt && <span className="mt-1.5 block text-[10px]" style={{ color: 'var(--ink-muted)' }}>{new Date(item.paidAt).toLocaleDateString('pt-BR')}</span>}</td><td className="p-3"><div className="flex gap-2"><button type="button" className="retro-btn rounded-lg px-3 py-2" onClick={() => { setSelectedMonth(item.month); setTab('invoice'); }}>Ver fatura</button>{(item.status !== 'paid' || (item.settledAmount ?? statementTotal(item)) > 0) && <button type="button" className="retro-btn rounded-lg px-3 py-2" onClick={() => onPaid(card.id, item.month, item.status !== 'paid')}>{item.status === 'paid' ? 'Reabrir' : 'Marcar paga'}</button>}</div></td></tr>)}{!statements.length && <tr><td colSpan={6} className="p-8 text-center">Nenhuma fatura importada para esta entidade.</td></tr>}</tbody></table></div></SpotlightCard>}
      </section>
    </>}
    <Modal open={entryOpen} onClose={() => setEntryOpen(false)} title={entry.kind === 'payment' ? 'Registrar pagamento' : 'Adicionar compra'} subtitle={`${card?.label ?? ''} · ${labelMonth(selectedMonth)}`} maxWidthClass="max-w-md">
      <form onSubmit={saveEntry} className="space-y-4">
        <label className="block space-y-1 text-xs font-semibold"><span>Descrição</span><input required maxLength={200} value={entry.title} onChange={event => setEntry({ ...entry, title: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label>
        <div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs font-semibold"><span>{entry.kind === 'payment' ? 'Valor pago (R$)' : 'Valor total da compra (R$)'}</span><CurrencyInput min={0} value={entry.amount} onValueChange={amount => setEntry({ ...entry, amount: amount ?? 0 })} className="retro-input w-full rounded-xl p-2.5" /></label><label className="block space-y-1 text-xs font-semibold"><span>Data</span><input type="date" required value={entry.date} onChange={event => setEntry({ ...entry, date: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label></div>
        {entry.kind === 'purchase' && <><label className="block space-y-1 text-xs font-semibold"><span>Categoria</span><select value={entry.category} onChange={event => setEntry({ ...entry, category: event.target.value as ManualCardEntry['category'] })} className="retro-input w-full rounded-xl p-2.5">{CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}</select></label><label className="block space-y-1 text-xs font-semibold"><span>Parcelas</span><input type="number" min={1} max={600} required value={entry.installments} onChange={event => setEntry({ ...entry, installments: Number(event.target.value) })} className="retro-input w-full rounded-xl p-2.5" /></label><p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{(entry.installments ?? 1) > 1 ? 'A primeira parcela entra no mês selecionado. As próximas são distribuídas nos meses seguintes.' : 'Compra à vista no cartão, lançada na fatura selecionada.'}</p></>}
        {entry.kind === 'payment' && <p className="rounded-xl p-3 text-xs" style={{ background: 'var(--accent-tint-10)', color: 'var(--ink-secondary)' }}>Este valor reduz o saldo da fatura selecionada. O status será atualizado conforme o valor restante.</p>}
        {entryError && <p role="alert" className="text-sm" style={{ color: 'var(--accent-berry)' }}>{entryError}</p>}
        <button type="submit" className="retro-btn w-full rounded-xl p-3 text-sm font-bold" style={{ background: 'var(--accent-primary)', color: '#fff' }}>Salvar {entry.kind === 'payment' ? 'pagamento' : 'compra'}</button>
      </form>
    </Modal>
    <EntityEditor open={formOpen} editing={Boolean(editId)} onClose={() => setFormOpen(false)} form={form} setForm={setForm} error={formError} onSave={saveCard} />
  </div>;
}

function EmptyInvoice({ onImport }: { onImport: () => void }) {
  return <div className="rounded-xl border border-dashed p-10 text-center" style={{ borderColor: 'var(--border-strong)' }}><FileText className="mx-auto mb-3" /><p className="text-sm">Importe a fatura deste mês para ver os lançamentos e gráficos.</p><button type="button" className="retro-btn mt-4 rounded-xl px-4 py-2 text-xs font-semibold" onClick={onImport}>Importar CSV</button></div>;
}

function EntityEditor({ open, editing, onClose, form, setForm, error, onSave }: { open: boolean; editing: boolean; onClose: () => void; form: EntityForm; setForm: React.Dispatch<React.SetStateAction<EntityForm>>; error: string; onSave: (event: React.FormEvent) => void }) {
  const health = form.issuer === 'health';
  const mei = form.issuer === 'mei';
  const nonCredit = health || mei;
  return <Modal open={open} onClose={onClose} title={editing ? 'Editar entidade' : 'Nova entidade'} maxWidthClass="max-w-lg">
    <form onSubmit={onSave} className="space-y-4">
      <label className="block space-y-1 text-xs font-semibold"><span>Entidade</span><select className="retro-input w-full rounded-xl p-2.5" value={form.issuer} onChange={event => { const entity = BANK_ISSUERS.find(item => item.id === event.target.value)!; setForm({ ...form, issuer: entity.id, label: entity.defaultLabel, color: entity.defaultColor, ...(entity.id === 'health' ? { recurringTitle: undefined, monthlyFee: form.issuer === 'health' ? form.monthlyFee ?? 380 : 380, billingStartMonth: form.billingStartMonth ?? currentMonth(), dueDay: 0, closingDay: 0, planLabel: form.planLabel || 'Saúde + Odonto' } : entity.id === 'mei' ? { recurringTitle: 'DAS MEI', monthlyFee: form.issuer === 'mei' ? form.monthlyFee ?? 86.05 : 86.05, billingStartMonth: form.billingStartMonth ?? currentMonth(), dueDay: 20, closingDay: 20, limit: 0, planLabel: 'Guia Mensal · MEI', network: 'Simples Nacional' } : entity.id === 'bb' ? { monthlyFee: 600, recurringTitle: 'FIES', billingStartMonth: currentMonth() } : { monthlyFee: undefined, recurringTitle: undefined, billingStartMonth: undefined }) }); }}>{BANK_ISSUERS.map(entity => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</select></label>
      <label className="block space-y-1 text-xs font-semibold"><span>Nome da entidade</span><input required className="retro-input w-full rounded-xl p-2.5" value={form.label} onChange={event => setForm({ ...form, label: event.target.value })} /></label>
      {health ? <>
        <label className="block space-y-1 text-xs font-semibold"><span>Nome do titular</span><input value={form.holderName ?? ''} onChange={event => setForm({ ...form, holderName: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label>
        <div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs font-semibold"><span>Código da carteirinha</span><input value={form.memberNumber ?? ''} onChange={event => setForm({ ...form, memberNumber: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label><label className="block space-y-1 text-xs font-semibold"><span>Rede do plano</span><input value={form.network ?? ''} onChange={event => setForm({ ...form, network: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label></div>
        <label className="block space-y-1 text-xs font-semibold"><span>Tipo de plano</span><input value={form.planLabel ?? 'Saúde + Odonto'} onChange={event => setForm({ ...form, planLabel: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label>
        <div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs font-semibold"><span>Mensalidade</span><CurrencyInput required min={.01} value={form.monthlyFee ?? 380} onValueChange={value => setForm({ ...form, monthlyFee: value ?? 0 })} className="retro-input w-full rounded-xl p-2.5" /></label><label className="block space-y-1 text-xs font-semibold"><span>Início da cobrança</span><input type="month" required value={form.billingStartMonth ?? currentMonth()} onChange={event => setForm({ ...form, billingStartMonth: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label></div>
        <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>A mensalidade é lançada uma vez por mês. Mudanças de valor valem para novas cobranças, preservando as anteriores.</p>
      </> : mei ? <>
        <label className="block space-y-1 text-xs font-semibold"><span>Número do CNPJ</span><input value={form.memberNumber ?? ''} onChange={event => setForm({ ...form, memberNumber: event.target.value })} placeholder="00.000.000/0001-00" className="retro-input w-full rounded-xl p-2.5 font-mono" /></label>
        <div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs font-semibold"><span>Valor mensal DAS</span><CurrencyInput required min={.01} value={form.monthlyFee ?? 86.05} onValueChange={value => setForm({ ...form, monthlyFee: value ?? 0 })} className="retro-input w-full rounded-xl p-2.5" /></label><label className="block space-y-1 text-xs font-semibold"><span>Início da cobrança</span><input type="month" required value={form.billingStartMonth ?? currentMonth()} onChange={event => setForm({ ...form, billingStartMonth: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label></div>
        <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>A guia DAS MEI é gerada automaticamente todo mês. Alterações preservam competências anteriores.</p>
      </> : <div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs font-semibold"><span>Últimos quatro dígitos</span><input required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={form.last4} onChange={event => setForm({ ...form, last4: event.target.value.replace(/\D/g, '') })} className="retro-input w-full rounded-xl p-2.5" /></label><label className="block space-y-1 text-xs font-semibold"><span>Cor</span><input type="color" value={form.color} onChange={event => setForm({ ...form, color: event.target.value })} className="retro-input h-10 w-full rounded-xl p-1" /></label></div>}
      <div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs font-semibold"><span>Dia do vencimento{health && ' (opcional)'}</span><input type="number" required={!health} min={1} max={31} value={form.dueDay || ''} onChange={event => setForm({ ...form, dueDay: Number(event.target.value) })} className="retro-input w-full rounded-xl p-2.5" /></label>{!nonCredit && <label className="block space-y-1 text-xs font-semibold"><span>Dia do fechamento</span><input type="number" required min={1} max={31} value={form.closingDay} onChange={event => setForm({ ...form, closingDay: Number(event.target.value) })} className="retro-input w-full rounded-xl p-2.5" /></label>}</div>
      {!nonCredit && <label className="block space-y-1 text-xs font-semibold"><span>Limite</span><CurrencyInput min={0} value={form.limit} onValueChange={value => setForm({ ...form, limit: value ?? 0 })} className="retro-input w-full rounded-xl p-2.5" /></label>}
      {form.issuer === 'bb' && <fieldset className="space-y-3 rounded-xl border p-3" style={{ borderColor: 'var(--border-soft)' }}><legend className="px-1 text-xs font-bold">Recorrência mensal</legend><label className="block space-y-1 text-xs font-semibold"><span>Descrição</span><input required value={form.recurringTitle ?? 'FIES'} onChange={event => setForm({ ...form, recurringTitle: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label><div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs font-semibold"><span>Valor mensal</span><CurrencyInput min={0} value={form.monthlyFee ?? 0} onValueChange={value => setForm({ ...form, monthlyFee: value ?? 0 })} className="retro-input w-full rounded-xl p-2.5" /></label><label className="block space-y-1 text-xs font-semibold"><span>Início</span><input type="month" value={form.billingStartMonth ?? currentMonth()} onChange={event => setForm({ ...form, billingStartMonth: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label></div><p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Uma cobrança por mês. Use valor zero para desativar, preservando as cobranças anteriores.</p></fieldset>}
      {error && <p role="alert" className="text-xs" style={{ color: 'var(--accent-berry)' }}>{error}</p>}
      <button type="submit" className="retro-btn w-full rounded-xl p-3 text-sm font-bold" style={{ background: 'var(--accent-primary)', color: '#fff' }}>Salvar entidade</button>
    </form>
  </Modal>;
}

function CardSectionHeading({ title, icon: Icon, subtitle }: { title: string; icon: React.ElementType; subtitle?: string }) {
  return <div className="mb-4 flex items-center gap-2.5">
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px]" style={{ borderColor: 'var(--accent-border-30)', backgroundColor: 'var(--accent-tint-15)', color: 'var(--accent-primary)' }}><Icon className="h-4 w-4" /></span>
    <div><h3 className="font-display text-base font-bold leading-tight">{title}</h3>{subtitle && <p className="mt-1 font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>{subtitle}</p>}</div>
  </div>;
}

function InvoiceOverview({ statement, month, onPurchase, onPayment, onPaid }: { statement?: CardStatement; month: string; onPurchase: () => void; onPayment: () => void; onPaid: () => void }) {
  const total = statement ? statementTotal(statement) : 0;
  const paid = statement ? statementPaidAmount(statement) : 0;
  const remaining = statement ? statementBalance(statement) : 0;
  return <SpotlightCard interactive={false} className="p-5">
    <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex flex-wrap items-center gap-3"><CardSectionHeading title={`Fatura de ${labelMonth(month)}`} icon={FileText} subtitle={statement ? getStatusMeta(resolveStatementStatus(statement.status)).label : 'Nenhum lançamento neste mês'} />{statement && <div className="mb-4"><StatusBadge status={resolveStatementStatus(statement.status)} /></div>}</div><div className="flex flex-wrap gap-2">
      <button type="button" onClick={onPurchase} className="retro-btn flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"><Plus size={14} />Adicionar compra</button>
      <button type="button" onClick={onPayment} className="retro-btn flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"><Banknote size={14} />Registrar pagamento</button>
      {statement && (statement.status !== 'paid' || (statement.settledAmount ?? total) > 0) && <button type="button" onClick={onPaid} className="retro-btn flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold" style={{ background: 'var(--accent-primary)', color: '#fff' }}><Check size={14} />{statement.status === 'paid' ? 'Reabrir fatura' : 'Marcar fatura paga'}</button>}
    </div></div>
    <div className="mt-2 grid gap-4 sm:grid-cols-3">{[{ label: 'Total da fatura', value: total }, { label: 'Pago nesta fatura', value: paid }, { label: 'Restante a pagar', value: remaining }].map(item => <div key={item.label}><p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>{item.label}</p><p className="mt-2 font-mono text-2xl font-bold">{formatBRL(item.value)}</p></div>)}</div>
  </SpotlightCard>;
}

function InvoiceTable({ title, lines, total, note, plans = [] }: { title: string; lines: StatementLine[]; total?: number; note?: string; plans?: InstallmentPlan[] }) {
  const hasInstallments = lines.some(line => line.kind === 'installment');
  return <SpotlightCard interactive={false} className="p-5">
    <div className="flex items-start justify-between gap-3"><CardSectionHeading title={title} icon={hasInstallments ? Layers : FileText} />{total !== undefined && <span className="font-mono text-sm font-bold">{formatBRL(total)}</span>}</div>
    {note && <p className="mb-3 text-xs" style={{ color: 'var(--ink-muted)' }}>{note}</p>}
    <div className="max-h-[480px] overflow-auto"><table className="w-full text-left text-xs"><thead style={{ color: 'var(--ink-muted)' }}><tr><th className="p-2">Data</th><th className="p-2">Descrição</th><th className="p-2">Categoria</th>{hasInstallments && <th className="p-2">Etapas do parcelamento</th>}<th className="p-2 text-right">Valor</th></tr></thead><tbody>
      {lines.map(line => {
        const plan = plans.find(item => item.id === line.planId);
        return <tr key={line.key} className="border-t" style={{ borderColor: 'var(--border-soft)' }}>
          <td className="whitespace-nowrap p-2 font-mono text-[10px]">{formatDateBR(line.date)}</td>
          <td className="min-w-40 p-2">{line.title}{line.kind === 'installment' && <span className="mt-1 block text-[10px]" style={{ color: 'var(--ink-muted)' }}>Parcela {line.installment}/{line.totalInstallments}</span>}{line.kind === 'payment' && <span className="mt-1 block text-[10px]" style={{ color: 'var(--ink-muted)' }}>{line.appliesToInvoice ? 'Abatido desta fatura' : 'Informativo do extrato'}</span>}{line.origin === 'manual' && <span className="mt-1 block text-[10px]" style={{ color: 'var(--ink-muted)' }}>Adicionado manualmente</span>}</td>
          <td className="p-2"><CategoryBadge category={line.category} /></td>
          {hasInstallments && <td className="p-2">{line.totalInstallments ? <InstallmentSteps total={line.totalInstallments} current={line.installment} paid={plan?.paidInstallments ?? 0} paidNumbers={plan?.invoiceEntries?.filter(entry => entry.paid).map(entry => entry.installment)} /> : '—'}</td>}
          <td className="whitespace-nowrap p-2 text-right font-mono">{formatBRL(line.amount)}</td>
        </tr>;
      })}
      {!lines.length && <tr><td colSpan={hasInstallments ? 5 : 4} className="p-5 text-center" style={{ color: 'var(--ink-muted)' }}>Sem lançamentos nesta seção.</td></tr>}
    </tbody></table></div>
  </SpotlightCard>;
}

function InstallmentsTable({ plans, month, onAdd }: { plans: InstallmentPlan[]; month: string; onAdd: () => void }) {
  return <SpotlightCard interactive={false} className="p-5"><div className="flex flex-wrap justify-between gap-3"><CardSectionHeading title="Parcelamentos da entidade" icon={Layers} subtitle="Acompanhe as parcelas pagas, atuais e futuras." /><button type="button" onClick={onAdd} className="retro-btn mb-4 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"><Plus size={14} />Nova compra parcelada</button></div>
    <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead style={{ color: 'var(--ink-muted)' }}><tr><th className="p-3">Compra</th><th className="p-3">Categoria</th><th className="p-3">Total</th><th className="p-3">Parcela</th><th className="p-3">Etapas do parcelamento</th><th className="p-3">Status</th></tr></thead><tbody>{plans.map(plan => {
      const entry = plan.invoiceEntries?.find(item => item.month === month);
      const completed = plan.paidInstallments >= plan.totalInstallments;
      const paidNumbers = plan.invoiceEntries?.filter(item => item.paid).map(item => item.installment) ?? [];
      const next = plan.invoiceEntries?.find(item => item.installment === plan.paidInstallments + 1);
      return <tr key={plan.id} className="border-t" style={{ borderColor: 'var(--border-soft)' }}><td className="min-w-40 p-3 font-semibold">{plan.title}</td><td className="p-3"><CategoryBadge category={plan.category} /></td><td className="whitespace-nowrap p-3 font-mono">{formatBRL(plan.totalAmount)}</td><td className="whitespace-nowrap p-3 font-mono">{formatBRL(entry?.amount ?? next?.amount ?? plan.totalAmount / plan.totalInstallments)}</td><td className="p-3"><InstallmentSteps total={plan.totalInstallments} current={entry?.installment} paid={plan.paidInstallments} paidNumbers={paidNumbers} /></td><td className="whitespace-nowrap p-3">{completed ? <StatusBadge status="quitado" /> : plan.startDate.slice(0, 7) > month ? <StatusBadge status="a_iniciar" /> : <StatusBadge status="em_pagamento" label={`${new Set([...Array.from({ length: plan.paidInstallments }, (_, index) => index + 1), ...paidNumbers]).size}/${plan.totalInstallments} pagas`} />}</td></tr>;
    })}{!plans.length && <tr><td colSpan={6} className="p-8 text-center" style={{ color: 'var(--ink-muted)' }}>Nenhuma compra parcelada neste cartão.</td></tr>}</tbody></table></div>
  </SpotlightCard>;
}

function StatementCharts({ statement, statements, reduced }: { statement: CardStatement; statements: CardStatement[]; reduced: boolean }) {
  const expenseLines = statement.lines.filter(line => line.kind !== 'payment');
  const categories = [...new Set(expenseLines.map(line => line.category))].map(name => ({ name, value: expenseLines.filter(line => line.category === name).reduce((sum, line) => sum + Math.round(line.amount * 100), 0) / 100 })).filter(item => item.value > 0).sort((a, b) => b.value - a.value);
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
  const themes = baseThemes.filter(theme =>
    theme.name === 'Uber' ||
    theme.name === 'Alimentação' ||
    theme.name === 'Mercado & Dispensa' ||
    statements.some(item => item.lines.some(line => line.category === theme.name && line.kind !== 'payment'))
  );
  const monthly = [...statements].sort((a, b) => a.month.localeCompare(b.month)).slice(-12).map(item => ({ month: item.month.slice(5) + '/' + item.month.slice(2, 4), total: statementTotal(item), ...Object.fromEntries(themes.map(theme => [theme.name, item.lines.filter(line => line.category === theme.name && line.kind !== 'payment').reduce((sum, line) => sum + Math.round(line.amount * 100), 0) / 100])) }));
  const formatter = (value: number) => formatBRL(value);
  return <div className="grid gap-5 lg:grid-cols-2">
    <SpotlightCard interactive={false} className="dashboard-chart p-4"><CardSectionHeading title="Gastos por Categoria" icon={PieChartIcon} subtitle={labelMonth(statement.month)} />
      <div className="h-64 min-w-0">{categories.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categories} dataKey="value" nameKey="name" innerRadius={58} outerRadius={90} paddingAngle={3} isAnimationActive={!reduced} animationDuration={500}>{categories.map(item => <Cell key={item.name} fill={CATEGORY_COLORS[item.name] ?? '#64748b'} />)}</Pie><Tooltip contentStyle={tooltipStyle} formatter={formatter} /></PieChart></ResponsiveContainer> : <p className="py-20 text-center text-xs">Sem despesas para exibir.</p>}</div>
      <div className="space-y-2">{categories.map(item => <div key={item.name} className="flex items-center justify-between gap-3 text-xs"><CategoryBadge category={item.name} /><span className="font-mono">{formatBRL(item.value)}</span></div>)}</div>
    </SpotlightCard>
    <SpotlightCard interactive={false} className="dashboard-chart p-4"><CardSectionHeading title="Evolução das Faturas" icon={TrendingUp} subtitle="Total de compras por mês" /><div className="h-72 min-w-0"><ResponsiveContainer width="100%" height="100%"><BarChart data={monthly}><CartesianGrid stroke="var(--border-soft)" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} width={55} /><Tooltip contentStyle={tooltipStyle} formatter={formatter} /><Bar dataKey="total" name="Total da fatura" fill="var(--accent-primary)" radius={[5, 5, 0, 0]} maxBarSize={48} isAnimationActive={!reduced} animationDuration={500} /></BarChart></ResponsiveContainer></div></SpotlightCard>
    {themes.map(theme => <SpotlightCard key={theme.name} interactive={false} className="dashboard-chart p-4"><div className="mb-4 flex items-center gap-2.5"><CategoryVisualMark category={theme.name} size="lg" /><div><h3 className="font-display text-base font-bold leading-tight">{theme.name}</h3><p className="mt-1 font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>Comparativo por mês da fatura</p></div></div><div className="h-48 min-w-0"><ResponsiveContainer width="100%" height="100%"><BarChart data={monthly}><CartesianGrid stroke="var(--border-soft)" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} width={50} /><Tooltip contentStyle={tooltipStyle} formatter={formatter} /><Bar dataKey={theme.name} fill={CATEGORY_COLORS[theme.name]} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={!reduced} animationDuration={500} /></BarChart></ResponsiveContainer></div></SpotlightCard>)}
  </div>;
}

