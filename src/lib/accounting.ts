import { Decimal } from '@prisma/client/runtime/library';

export type Money = Decimal | number | string;

function decimal(value: Money): Decimal { return value instanceof Decimal ? value : new Decimal(value); }

export function weightedAverageCost(oldPcs: number, oldAvgCost: Money, newPcs: number, newCost: Money): Decimal {
  if (newPcs <= 0) return decimal(oldAvgCost);
  if (oldPcs <= 0) return decimal(newCost);
  return decimal(oldAvgCost).mul(oldPcs).add(decimal(newCost).mul(newPcs)).div(oldPcs + newPcs);
}

export function lineTotal(pcs: number, actualUnitPrice: Money): Decimal { return decimal(actualUnitPrice).mul(pcs); }
export function lineProfit(pcs: number, actualUnitPrice: Money, costSnapshot: Money): Decimal {
  return lineTotal(pcs, actualUnitPrice).sub(decimal(costSnapshot).mul(pcs));
}
export function stockValuation(pcs: number, avgUnitCost: Money): Decimal { return decimal(avgUnitCost).mul(pcs); }
export function netProfit(lineProfits: readonly Money[], extraDiscount: Money): Decimal {
  const total = lineProfits.reduce<Decimal>((sum, value) => sum.add(decimal(value)), new Decimal(0));
  return total.sub(decimal(extraDiscount));
}
export function splitSetCost(setCost: Money, topRatio: Money = 0.65): { topCost: Decimal; pantCost: Decimal } {
  const topCost = decimal(setCost).mul(decimal(topRatio));
  return { topCost, pantCost: decimal(setCost).sub(topCost) };
}

export function nextRunningBalance(previous: Money, amount: Money, direction: 'IN' | 'OUT'): Decimal {
  const value = decimal(amount);
  return decimal(previous).add(direction === 'IN' ? value : value.neg());
}
