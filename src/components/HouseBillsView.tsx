import { useState } from 'react';
import { Check, ExternalLink, Plus, ReceiptText, Settings2, Wallet } from 'lucide-react';
import type { CasaState, HouseAccount, HouseBill } from '../types';
import { HOUSE_PROVIDERS } from '../data/houseProviders';
import { dueDateForMonth } from '../utils/houseBills';
import { formatBRL, formatDateBR } from '../utils/format';
import { SpotlightCard } from './reactbits';
import { StatusBadge } from './StatusBadge';
import { BILL_STATUS_OPTIONS, resolveBillStatus } from '../utils/status';
import { CurrencyInput } from './CurrencyInput';
import { Modal } from './Modal';

interface Props {
  state: CasaState;
  onSaveAccount: (account: HouseAccount) => void;
  onSaveBill: (bill: Omit<HouseBill, 'id'> & { id?: string }) => void;
  onPaid: (id: string, paid: boolean) => void;
}
type BillForm = Omit<HouseBill, 'id'> & { id?: string };
const monthNow = () => new Date().toLocaleDateString('sv-SE').slice(0, 7);

export function HouseBillsView({ state, onSaveAccount, onSaveBill, onPaid }: Props) {
  const [month, setMonth] = useState(monthNow());
  const [accountForm, setAccountForm] = useState<HouseAccount | null>(null);
  const [billForm, setBillForm] = useState<BillForm | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const accounts = state.houseAccounts ?? [];
  const bills = (state.houseBills ?? []).filter(bill => bill.month === month).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const total = bills.reduce((sum, bill) => sum + Math.round(bill.amount * 100), 0) / 100;
  const paid = bills.filter(bill => bill.status === 'paid').reduce((sum, bill) => sum + Math.round(bill.amount * 100), 0) / 100;
  const openBill = (account: HouseAccount, existing?: HouseBill) => {
    setError('');
    setBillForm(existing ? { ...existing } : { accountId: account.id, month, amount: account.defaultAmount ?? 0, dueDate: dueDateForMonth(month, account.dueDay), status: 'pending', notes: '' });
  };
  const saveBill = (event: React.FormEvent) => {
    event.preventDefault();
    if (!billForm) return;
    try { onSaveBill(billForm); setMonth(billForm.month); setBillForm(null); setNotice('Cobrança salva. O lançamento na Planilha foi atualizado.'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a cobrança.'); }
  };
  const saveAccount = (event: React.FormEvent) => {
    event.preventDefault();
    if (!accountForm) return;
    try { onSaveAccount(accountForm); setAccountForm(null); setNotice('Configuração da conta salva.'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a conta.'); }
  };
  const generateMonth = () => {
    let count = 0;
    try {
      for (const account of accounts) {
        if (!account.defaultAmount || !account.dueDay || bills.some(bill => bill.accountId === account.id)) continue;
        onSaveBill({ accountId: account.id, month, amount: account.defaultAmount, dueDate: dueDateForMonth(month, account.dueDay), status: 'pending' });
        count++;
      }
      setNotice(count ? `${count} cobrança(s) gerada(s) para o mês.` : 'Configure valor mensal e vencimento nas contas. As cobranças já lançadas são preservadas.');
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Não foi possível gerar as cobranças.'); }
  };

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="font-display text-2xl font-bold tracking-tight">Contas de casa</h1><p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>Energia, água e internet organizadas por mês.</p></div><div className="flex flex-wrap items-center gap-3"><label className="text-xs font-semibold">Competência<input type="month" required value={month} onChange={event => event.target.value && setMonth(event.target.value)} className="retro-input ml-2 rounded-xl px-3 py-2" /></label><button type="button" onClick={generateMonth} className="retro-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"><Plus size={14} />Gerar contas configuradas</button></div></div>
    {notice && <p role="status" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--accent-border-30)', background: 'var(--accent-tint-10)' }}>{notice}</p>}
    <div className="grid gap-4 sm:grid-cols-3">{[{ label: 'Total do mês', value: total }, { label: 'Pago', value: paid }, { label: 'Aguardando pagamento', value: total - paid }].map(item => <SpotlightCard key={item.label} interactive={false} className="p-5"><div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}><Wallet size={15} />{item.label}</div><p className="mt-3 font-mono text-2xl font-bold">{formatBRL(item.value)}</p></SpotlightCard>)}</div>
    <div className="grid gap-5 lg:grid-cols-3">{accounts.map(account => {
      const provider = HOUSE_PROVIDERS[account.provider];
      const bill = bills.find(item => item.accountId === account.id);
      return <SpotlightCard key={account.id} interactive={false} className="p-5"><div className="flex items-start justify-between gap-3"><div className="flex h-16 w-36 items-center rounded-xl border bg-white p-3" style={{ borderColor: 'var(--border-soft)', backgroundColor: provider.logoBackground }}><img src={provider.logo} alt={`Logo ${provider.name}${account.provider === 'mob' ? ' / Giga+ Fibra' : ''}`} className="max-h-full w-full object-contain" /></div><button type="button" aria-label={`Configurar ${provider.name}`} onClick={() => { setError(''); setAccountForm({ ...account }); }} className="retro-btn rounded-lg p-2"><Settings2 size={16} /></button></div><h2 className="mt-5 font-display text-base font-bold">{provider.name}</h2><p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>{provider.service}</p><p className="mt-4 font-mono text-2xl font-bold">{bill ? formatBRL(bill.amount) : account.defaultAmount ? formatBRL(account.defaultAmount) : 'Definir valor'}</p><div className="mt-2 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-secondary)' }}><StatusBadge status={bill ? resolveBillStatus(bill) : 'unbilled'} compact /><span>{bill ? `vence ${formatDateBR(bill.dueDate)}` : account.dueDay ? `Dia ${account.dueDay}` : 'Configure o vencimento'}</span></div>{account.customerCode && <p className="mt-2 truncate font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>Cliente: {account.customerCode}</p>}<div className="mt-5 flex flex-wrap items-center gap-2"><button type="button" className="retro-btn rounded-xl px-3 py-2 text-xs font-semibold" onClick={() => openBill(account, bill)}>{bill ? 'Editar cobrança' : 'Lançar cobrança'}</button>{bill && bill.status !== 'paid' && <button type="button" onClick={() => onPaid(bill.id, true)} className="retro-btn flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold" style={{ color: 'var(--accent-green)' }}><Check size={13} />Marcar pago</button>}<a href={provider.website} target="_blank" rel="noreferrer" className="ml-auto flex items-center gap-1 text-[10px]" style={{ color: 'var(--ink-muted)' }}>Site oficial<ExternalLink size={11} /></a></div></SpotlightCard>;
    })}</div>
    <SpotlightCard interactive={false} className="p-5"><div className="mb-4 flex items-center gap-2.5"><span className="rounded-lg p-2" style={{ color: 'var(--accent-primary)', background: 'var(--accent-tint-15)' }}><ReceiptText size={16} /></span><h2 className="font-display text-base font-bold">Cobranças do mês</h2></div><div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-xs"><thead style={{ color: 'var(--ink-muted)' }}><tr><th className="p-3">Conta</th><th className="p-3">Vencimento</th><th className="p-3">Valor</th><th className="p-3">Status</th><th className="p-3">Ações</th></tr></thead><tbody>{bills.map(bill => {
      const account = accounts.find(item => item.id === bill.accountId)!;
      return <tr key={bill.id} className="border-t" style={{ borderColor: 'var(--border-soft)' }}><td className="p-3 font-semibold">{HOUSE_PROVIDERS[account.provider].name}</td><td className="p-3 font-mono">{formatDateBR(bill.dueDate)}</td><td className="p-3 font-mono">{formatBRL(bill.amount)}</td><td className="p-3"><StatusBadge status={resolveBillStatus(bill)} /></td><td className="p-3"><div className="flex gap-2"><button type="button" className="retro-btn rounded-lg px-3 py-2" onClick={() => openBill(account, bill)}>Editar</button><button type="button" className="retro-btn rounded-lg px-3 py-2" onClick={() => onPaid(bill.id, bill.status !== 'paid')}>{bill.status === 'paid' ? 'Reabrir' : 'Marcar pago'}</button></div></td></tr>;
    })}{!bills.length && <tr><td colSpan={5} className="p-8 text-center" style={{ color: 'var(--ink-muted)' }}>Nenhuma cobrança neste mês. Cadastre os valores ou gere as contas configuradas.</td></tr>}</tbody></table></div></SpotlightCard>
    <Modal open={Boolean(accountForm)} onClose={() => setAccountForm(null)} title={accountForm ? `Configurar ${HOUSE_PROVIDERS[accountForm.provider].name}` : 'Configurar conta'} maxWidthClass="max-w-md">{accountForm && <form onSubmit={saveAccount} className="space-y-4"><label className="block space-y-1 text-xs font-semibold"><span>Código do cliente / instalação</span><input value={accountForm.customerCode} onChange={event => setAccountForm({ ...accountForm, customerCode: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label><div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs font-semibold"><span>Valor mensal de referência</span><CurrencyInput min={0} value={accountForm.defaultAmount} onValueChange={value => setAccountForm({ ...accountForm, defaultAmount: value })} className="retro-input w-full rounded-xl p-2.5" /></label><label className="block space-y-1 text-xs font-semibold"><span>Dia do vencimento</span><input type="number" min={1} max={31} value={accountForm.dueDay ?? ''} onChange={event => setAccountForm({ ...accountForm, dueDay: event.target.value ? Number(event.target.value) : undefined })} className="retro-input w-full rounded-xl p-2.5" /></label></div><label className="block space-y-1 text-xs font-semibold"><span>Observações</span><textarea value={accountForm.notes ?? ''} onChange={event => setAccountForm({ ...accountForm, notes: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label><p className="text-xs" style={{ color: 'var(--ink-muted)' }}>O valor de referência serve para gerar novas cobranças e pode ser ajustado em cada mês.</p>{error && <p role="alert" className="text-sm" style={{ color: 'var(--accent-berry)' }}>{error}</p>}<button type="submit" className="retro-btn w-full rounded-xl p-3 text-sm font-semibold" style={{ background: 'var(--accent-primary)', color: '#fff' }}>Salvar configuração</button></form>}</Modal>
    <Modal open={Boolean(billForm)} onClose={() => setBillForm(null)} title={billForm?.id ? 'Editar cobrança' : 'Nova cobrança'} maxWidthClass="max-w-md">{billForm && <form onSubmit={saveBill} className="space-y-4"><div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs font-semibold"><span>Competência</span><input type="month" required value={billForm.month} onChange={event => setBillForm({ ...billForm, month: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label><label className="block space-y-1 text-xs font-semibold"><span>Valor da conta</span><CurrencyInput min={.01} required value={billForm.amount} onValueChange={value => setBillForm({ ...billForm, amount: value ?? 0 })} className="retro-input w-full rounded-xl p-2.5" /></label></div><label className="block space-y-1 text-xs font-semibold"><span>Vencimento</span><input type="date" required value={billForm.dueDate} onChange={event => setBillForm({ ...billForm, dueDate: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label><label className="block space-y-1 text-xs font-semibold"><span>Status</span><select value={billForm.status} onChange={event => setBillForm({ ...billForm, status: event.target.value as HouseBill['status'] })} className="retro-input w-full rounded-xl p-2.5">{BILL_STATUS_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}</select></label><label className="block space-y-1 text-xs font-semibold"><span>Observações</span><textarea value={billForm.notes ?? ''} onChange={event => setBillForm({ ...billForm, notes: event.target.value })} className="retro-input w-full rounded-xl p-2.5" /></label>{error && <p role="alert" className="text-sm" style={{ color: 'var(--accent-berry)' }}>{error}</p>}<button type="submit" className="retro-btn w-full rounded-xl p-3 text-sm font-semibold" style={{ background: 'var(--accent-primary)', color: '#fff' }}>Salvar cobrança</button></form>}</Modal>
  </div>;
}
