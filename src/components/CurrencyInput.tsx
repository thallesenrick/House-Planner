import { useLayoutEffect, useRef, type InputHTMLAttributes } from 'react';
import { currencyCaretPosition, currencyFromDigits, currencyFromPaste, formatCurrency } from '../utils/currency';

type CurrencyInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'type' | 'min' | 'max' | 'step'> & {
  value: number | undefined;
  onValueChange: (value: number | undefined) => void;
  min?: number;
};

export function CurrencyInput({ value, onValueChange, min = 0, required, onPaste, ...props }: CurrencyInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const digitsToRight = useRef<number | null>(null);
  const formatted = formatCurrency(value);

  useLayoutEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.setCustomValidity(value !== undefined && value < min ? `Informe um valor de pelo menos ${formatCurrency(min)}.` : '');
    if (digitsToRight.current !== null && document.activeElement === input) {
      const caret = currencyCaretPosition(formatted, digitsToRight.current);
      input.setSelectionRange(caret, caret);
      digitsToRight.current = null;
    }
  });

  return <input
    {...props}
    ref={ref}
    type="text"
    inputMode="numeric"
    required={required}
    autoComplete="off"
    spellCheck={false}
    value={formatted}
    placeholder={props.placeholder || 'R$ 0,00'}
    onChange={event => {
      const input = event.currentTarget;
      digitsToRight.current = input.value.slice(input.selectionStart ?? input.value.length).replace(/\D/g, '').length;
      const next = currencyFromDigits(input.value);
      onValueChange(next);
      // React can skip a render when the numeric value is unchanged (e.g. an extra zero).
      if (next === value) {
        input.value = formatted;
        const caret = currencyCaretPosition(formatted, digitsToRight.current);
        input.setSelectionRange(caret, caret);
        digitsToRight.current = null;
      }
    }}
    onPaste={event => {
      onPaste?.(event);
      if (event.defaultPrevented) return;
      event.preventDefault();
      const next = currencyFromPaste(event.clipboardData.getData('text'));
      if (next === undefined) return;
      digitsToRight.current = 0;
      onValueChange(next);
    }}
  />;
}
