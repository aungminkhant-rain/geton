export type SafeStock = { id: string; branchId: string; variantId: string; currentPcs: number; updatedAt: Date };
export type SafeSale = { id: string; invoiceNo: string; branchId: string; saleDate: Date; channel: string; grandTotal: unknown; paidAmount: unknown; balanceDue: unknown; paymentStatus: string; deliveryStatus: string; createdAt: Date };
export type SafeProduct = { id: string; categoryId: string; seqNumber: number; nameEn: string; nameMm: string; defaultSellPrice: unknown; customSizes: unknown; isSet: boolean; isActive: boolean };

export function projectStaffStock(stock: SafeStock): SafeStock { return stock; }
export function projectStaffSale(sale: SafeSale): SafeSale { return sale; }
export function projectStaffProduct(product: SafeProduct): SafeProduct { return product; }

export const OWNER_ONLY_FIELDS = ['defaultCost', 'avgUnitCost', 'costSnapshot', 'totalCost', 'lineProfit', 'netProfit', 'stockValuation', 'runningBalance', 'inAmount', 'outAmount', 'expenses', 'supplierPayables'] as const;
export type OwnerOnlyField = typeof OWNER_ONLY_FIELDS[number];

export function stripSensitive<T extends Record<string, unknown>>(value: T): Omit<T, OwnerOnlyField> {
  const result = { ...value } as Record<string, unknown>;
  for (const field of OWNER_ONLY_FIELDS) delete result[field];
  return result as Omit<T, OwnerOnlyField>;
}
