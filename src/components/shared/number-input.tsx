'use client';

import { cleanNumericInput } from '@/lib/number-input';

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>;

/**
 * Drop-in numeric input that automatically clears a standalone "0" on focus
 * and strips redundant leading zeros as the user types (e.g. "05" -> "5"),
 * while keeping empty edits and decimals ("0.5") working smoothly.
 */
export function NumberInput({
  onChange,
  onFocus,
  placeholder = '0',
  inputMode = 'decimal',
  ...props
}: Props) {
  return (
    <input
      {...props}
      type="number"
      inputMode={inputMode}
      placeholder={placeholder}
      onFocus={(event) => {
        if (event.currentTarget.value === '0') {
          event.currentTarget.value = '';
          onChange?.(
            event as unknown as React.ChangeEvent<HTMLInputElement>,
          );
        }
        onFocus?.(event);
      }}
      onChange={(event) => {
        const cleaned = cleanNumericInput(event.currentTarget.value);
        if (cleaned !== event.currentTarget.value) {
          event.currentTarget.value = cleaned;
        }
        onChange?.(event);
      }}
    />
  );
}
