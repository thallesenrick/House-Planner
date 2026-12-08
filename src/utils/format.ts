import { Category, InstallmentPlan, Room, Transaction } from '../types';

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function getWarrantyInfo(purchaseDate: string, warrantyMonths: number) {
  if (!warrantyMonths || warrantyMonths <= 0) {
    return { active: false, label: 'Sem garantia', expiresAt: '' };
  }
  const start = new Date(`${purchaseDate}T00:00:00`);
  const end = new Date(start);
  end.setMonth(end.getMonth() + warrantyMonths);
  const now = new Date();
  const diffMs = end.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const expiresAt = end.toLocaleDateString('pt-BR');

  if (diffDays <= 0) {
    return { active: false, label: `Expirada (${expiresAt})`, expiresAt };
  }
  const monthsLeft = Math.floor(diffDays / 30);
  if (monthsLeft >= 1) {
    return { active: true, label: `Ativa · ${monthsLeft}m restantes`, expiresAt };
  }
  return { active: true, label: `Ativa · ${diffDays}d restantes`, expiresAt };
}

export function getEndMonthLabel(startDate: string, totalInstallments: number): string {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(start);
  end.setMonth(end.getMonth() + Math.max(totalInstallments - 1, 0));
  return end.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '');
}

export function buildInstallmentForecast(plans: InstallmentPlan[], months = 6) {
  const now = new Date();
  const result: { month: string; total: number; count: number }[] = [];

  for (let i = 0; i < months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const label = d
      .toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
      .replace('.', '')
      .toUpperCase();

    let total = 0;
    let count = 0;
    for (const p of plans) {
      const remaining = p.totalInstallments - p.paidInstallments;
      if (remaining > i) {
        total += p.totalAmount / p.totalInstallments;
        count += 1;
      }
    }
    result.push({ month: label, total: Number(total.toFixed(2)), count });
  }
  return result;
}

export function exportTransactionsCSV(transactions: Transaction[]) {
  const headers = [
    'Data',
    'Descrição',
    'Tipo',
    'Valor (R$)',
    'Categoria',
    'Cômodo',
    'Pagamento',
    'Status',
    'Marca',
    'Loja',
    'Notas',
  ];
  const rows = transactions.map((t) => [
    t.date,
    `"${(t.title || '').replace(/"/g, '""')}"`,
    t.type === 'income' ? 'Entrada' : 'Despesa',
    t.amount.toFixed(2).replace('.', ','),
    t.category,
    t.room,
    t.paymentMethod,
    t.status,
    `"${(t.brand || '').replace(/"/g, '""')}"`,
    `"${(t.store || '').replace(/"/g, '""')}"`,
    `"${(t.notes || '').replace(/"/g, '""')}"`,
  ]);
  const csv = [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `casa-os-planilha-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export const CATEGORY_COLORS: Record<Category, string> = {
  'Contas Fixas': '#2c5aa0',
  'Mercado & Dispensa': '#2b6e52',
  Eletrodomésticos: '#e05a2b',
  Móveis: '#d4941e',
  Decoração: '#b83b5e',
  Eletrônicos: '#6b4c9a',
  Utensílios: '#3f7d8c',
  'Manutenção & Obra': '#9c5221',
  Limpeza: '#4a8c6f',
  'Assinaturas Casa': '#5c6b73',
};

export const ROOM_BADGE_COLORS: Record<Room, string> = {
  Cozinha: '#e05a2b',
  Sala: '#d4941e',
  Quarto: '#6b4c9a',
  Escritório: '#2c5aa0',
  Banheiro: '#3f7d8c',
  Lavanderia: '#4a8c6f',
  Varanda: '#2b6e52',
  Geral: '#575248',
};
