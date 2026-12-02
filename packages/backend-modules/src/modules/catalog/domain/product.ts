export interface Product { id: string; sku: string; name: string }
export function normalizeSku(value: string): string {
  const sku = value.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{1,64}$/.test(sku)) throw new RangeError('Invalid SKU');
  return sku;
}
