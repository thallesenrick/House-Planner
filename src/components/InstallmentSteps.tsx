export function InstallmentSteps({ total, paid = 0, current, paidNumbers = [] }: { total: number; paid?: number; current?: number; paidNumbers?: number[] }) {
  const paidCount = new Set([...Array.from({ length: paid }, (_, index) => index + 1), ...paidNumbers]).size;
  return <div role="img" aria-label={`${paidCount} de ${total} parcelas pagas${current ? `; parcela atual ${current}` : ''}`} className="flex max-w-72 items-center gap-1 overflow-x-auto py-1">
    {Array.from({ length: total }, (_, index) => {
      const number = index + 1;
      const complete = number <= paid || paidNumbers.includes(number);
      return <span key={number} title={`Parcela ${number}/${total}: ${complete ? 'paga' : number === current ? 'nesta fatura' : 'a pagar'}`} className="flex h-6 min-w-6 items-center justify-center rounded-md border font-mono text-[9px] font-semibold" style={{ color: complete ? '#fff' : number === current ? 'var(--accent-primary)' : 'var(--ink-muted)', background: complete ? 'var(--accent-primary)' : number === current ? 'var(--accent-tint-15)' : 'var(--bg-inset)', borderColor: number === current ? 'var(--accent-primary)' : 'transparent' }}>{complete ? '✓' : number}</span>;
    })}
  </div>;
}
