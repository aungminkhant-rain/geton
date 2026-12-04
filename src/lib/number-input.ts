/**
 * Removes redundant leading zeros as the user types a number
 * (e.g. "05" -> "5", "007" -> "7") while preserving "0", "",
 * and decimal values like "0." or "0.5".
 */
export function cleanNumericInput(raw: string): string {
  if (raw === '' || raw === '0') return raw;
  return raw.replace(/^(-?)0+(?=\d)/, '$1');
}

/**
 * Normalizes an uncontrolled DOM number input element in-place so typing
 * a digit after "0" immediately removes the leading zero.
 */
export function cleanNumericInputEvent(
  event: React.ChangeEvent<HTMLInputElement>,
): void {
  const cleaned = cleanNumericInput(event.currentTarget.value);
  if (cleaned !== event.currentTarget.value) {
    event.currentTarget.value = cleaned;
  }
}

/**
 * Clears a standalone "0" on focus so the user can type immediately without
 * backspacing; works for controlled inputs with a string setter.
 */
export function clearZeroOnFocus(
  value: string,
  setter: (next: string) => void,
): void {
  if (value === '0') setter('');
}
