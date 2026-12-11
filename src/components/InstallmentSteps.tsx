export function InstallmentSteps({
  total,
  paid = 0,
  current,
  paidNumbers = [],
  variant = 'compact',
}: {
  total: number;
  paid?: number;
  current?: number;
  paidNumbers?: number[];
  variant?: 'compact' | 'detailed';
}) {
  const safeTotal = Math.max(1, total);
  const paidSet = new Set([
    ...Array.from({ length: Math.min(safeTotal, Math.max(0, paid)) }, (_, index) => index + 1),
    ...paidNumbers.filter((n) => n >= 1 && n <= safeTotal),
  ]);
  const paidCount = paidSet.size;
  const pct = Math.min(100, Math.round((paidCount / safeTotal) * 100));
  const isComplete = paidCount >= safeTotal;

  // For long plans (> 12 installments), render a crisp smooth Apple progress capsule
  if (safeTotal > 12) {
    return (
      <div
        role="img"
        aria-label={`${paidCount} de ${safeTotal} parcelas pagas${current ? `; parcela atual ${current}` : ''}`}
        className={variant === 'detailed' ? 'w-full space-y-1.5' : 'flex min-w-[140px] max-w-[200px] items-center gap-2.5'}
      >
        <div
          className={`${variant === 'detailed' ? 'h-2.5' : 'h-2 flex-1'} w-full overflow-hidden rounded-full`}
          style={{ background: 'var(--bg-inset)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${pct}%`,
              background: isComplete
                ? 'var(--accent-green)'
                : 'linear-gradient(90deg, var(--accent-primary), color-mix(in srgb, var(--accent-primary) 72%, #5e5ce6))',
            }}
          />
        </div>
        {variant === 'compact' && (
          <span className="shrink-0 text-[11px] font-semibold tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
            {paidCount}/{safeTotal}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${paidCount} de ${safeTotal} parcelas pagas${current ? `; parcela atual ${current}` : ''}`}
      className={variant === 'detailed' ? 'flex w-full items-center gap-1.5' : 'flex min-w-[136px] max-w-[210px] items-center gap-2'}
    >
      <div className="flex flex-1 items-center gap-1">
        {Array.from({ length: safeTotal }, (_, index) => {
          const number = index + 1;
          const complete = paidSet.has(number);
          const isCurrent = !complete && number === current;
          return (
            <span
              key={number}
              title={`Parcela ${number}/${safeTotal}: ${complete ? 'paga' : isCurrent ? 'nesta fatura' : 'futura'}`}
              className={`block flex-1 rounded-full transition-all duration-300 ${
                variant === 'detailed' ? 'h-2.5' : 'h-2'
              }`}
              style={{
                background: complete
                  ? isComplete
                    ? 'var(--accent-green)'
                    : 'var(--accent-primary)'
                  : isCurrent
                    ? 'color-mix(in srgb, var(--accent-primary) 42%, transparent)'
                    : 'var(--bg-inset)',
                boxShadow: isCurrent ? '0 0 0 1.5px var(--accent-primary)' : undefined,
              }}
            />
          );
        })}
      </div>
      {variant === 'compact' && (
        <span
          className="shrink-0 text-[11px] font-semibold tabular-nums"
          style={{ color: isComplete ? 'var(--accent-green)' : 'var(--ink-secondary)' }}
        >
          {paidCount}/{safeTotal}
        </span>
      )}
    </div>
  );
}
