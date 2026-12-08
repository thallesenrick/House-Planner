const formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const MAX_CURRENCY_CENTS = 999_999_999_999;

export function formatCurrency(value: number | undefined): string {
  return value === undefined ? '' : formatter.format(value);
}

// Digits are entered from cents to reais: 123456 -> R$ 1.234,56.
export function currencyFromDigits(text: string): number | undefined {
  const digits = text.replace(/\D/g, '');
  if (!digits) return undefined;
  return Math.min(Number(digits), MAX_CURRENCY_CENTS) / 100;
}

export function currencyFromPaste(text: string): number | undefined {
  const clean = text.replace(/[^\d.,]/g, '');
  if (!/\d/.test(clean)) return undefined;
  if (clean.includes(',') && clean.lastIndexOf('.') > clean.lastIndexOf(',')) {
    const split = clean.lastIndexOf('.');
    return currencyFromDigits(clean.slice(0, split) + clean.slice(split + 1).slice(0, 2).padEnd(2, '0'));
  }
  if (clean.includes(',')) {
    const [integer, decimals = ''] = clean.replace(/\./g, '').split(',');
    return currencyFromDigits(integer + decimals.slice(0, 2).padEnd(2, '0'));
  }
  if (/\.\d{1,2}$/.test(clean)) {
    const split = clean.lastIndexOf('.');
    return currencyFromDigits(clean.slice(0, split) + clean.slice(split + 1).padEnd(2, '0'));
  }
  if (clean.includes('.')) return currencyFromDigits(clean.replace(/\./g, '') + '00');
  if (/R\$/i.test(text)) return currencyFromDigits(clean + '00');
  return currencyFromDigits(clean);
}

export function currencyCaretPosition(formatted: string, digitsToRight: number): number {
  let position = formatted.length;
  let remaining = digitsToRight;
  while (position > 0 && remaining > 0) {
    position--;
    if (/\d/.test(formatted[position])) remaining--;
  }
  return Math.max(formatted.search(/\d/), position);
}
