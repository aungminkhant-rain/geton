export const CATEGORY_CODES = ['PNT', 'COT', 'KCT', 'OUT', 'SHT', 'SPT', 'VST', 'SHO', 'ACC'] as const;
export type CategoryCode = typeof CATEGORY_CODES[number];
export type ItemCodeParts = { categoryCode: CategoryCode; sequence: number; colorCode: string; size: string };
const ITEM_CODE = /^(PNT|COT|KCT|OUT|SHT|SPT|VST|SHO|ACC)-(\d{3})-([A-Z0-9]{3,4})-([A-Z0-9]+)$/;

export function generateItemCode(parts: ItemCodeParts): string {
  if (!CATEGORY_CODES.includes(parts.categoryCode)) throw new Error('Invalid category code');
  if (!Number.isInteger(parts.sequence) || parts.sequence < 1 || parts.sequence > 999) throw new Error('Sequence must be 1-999');
  const color = parts.colorCode.toUpperCase();
  const size = parts.size.toUpperCase();
  if (!/^[A-Z0-9]{3,4}$/.test(color) || !/^[A-Z0-9]+$/.test(size)) throw new Error('Color and size must be uppercase ASCII tokens');
  return `${parts.categoryCode}-${String(parts.sequence).padStart(3, '0')}-${color}-${size}`;
}

export function parseItemCode(value: string): ItemCodeParts | null {
  const match = ITEM_CODE.exec(value);
  if (!match) return null;
  return { categoryCode: match[1] as CategoryCode, sequence: Number(match[2]), colorCode: match[3], size: match[4] };
}

export function assertItemCode(value: string): ItemCodeParts { const parsed = parseItemCode(value); if (!parsed) throw new Error(`Invalid ItemCode: ${value}`); return parsed; }
