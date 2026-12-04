import type { SaleDiscount } from "@/types/sales";
import { CoreValidationError } from "@/utils/coreValidation";

export const MAX_CART_LINES = 100;
export const MAX_LINE_QUANTITY = 999;

export function nprToPaisa(value: number) {
  const [digits, exponent = "0"] = value.toString().split("e");
  const paisa = Math.round(Number(`${digits}e${Number(exponent) + 2}`));
  if (value < 0 || !Number.isSafeInteger(paisa)) throw new CoreValidationError("Enter a valid NPR amount.");
  return paisa;
}

export function calculateLineTotal(unitPriceNpr: number, quantity: number) {
  return nprToPaisa(unitPriceNpr) * quantity;
}

export function calculateSale(
  items: readonly { unitPriceNpr: number; quantity: number }[], discount: SaleDiscount | null,
) {
  const subtotal = items.reduce((sum, item) => sum + calculateLineTotal(item.unitPriceNpr, item.quantity), 0);
  if (!Number.isSafeInteger(subtotal * 2)) throw new CoreValidationError("The order total exceeds the supported amount.");
  const value = discount ? nprToPaisa(discount.value) : 0;
  if (discount?.type === "percentage" && discount.value > 100) {
    throw new CoreValidationError("Percentage discount must be between 0 and 100.");
  }
  const deduction = discount?.type === "percentage" ? divideRounded(BigInt(subtotal) * BigInt(value), 10_000) : value;
  if (deduction > subtotal) throw new CoreValidationError("Fixed discount cannot exceed the subtotal.");
  return { subtotalNpr: subtotal / 100, discountNpr: deduction / 100, totalNpr: (subtotal - deduction) / 100 };
}

export function allocateDiscount(grossByLine: number[], subtotalPaisa: number, discountPaisa: number) {
  let runningSubtotal = BigInt(0);
  let allocated = 0;
  return grossByLine.map((gross) => {
    runningSubtotal += BigInt(gross);
    // Cumulative shares allocate every paisa without making any line negative.
    const share = subtotalPaisa ? Number(runningSubtotal * BigInt(discountPaisa) / BigInt(subtotalPaisa)) : 0;
    const discount = share - allocated;
    allocated = share;
    return discount;
  });
}

export function divideRounded(value: bigint, divisor: number) {
  const denominator = BigInt(divisor);
  return Number((value + denominator / BigInt(2)) / denominator);
}

const npr = new Intl.NumberFormat("en-NP", { maximumFractionDigits: 2 });

export function formatSaleNpr(value: number) {
  return `NPR ${npr.format(value)}`;
}
