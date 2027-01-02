// Giỏ hàng phia trinh duyet; gia/ton luon doi chieu lai o API khi dat hang.
import { formatMoney } from "../lib/mer/core";
export interface CartItem {
  ma: string;
  ten: string;
  gia: number;
  soLuong: number;
  anh?: string;
}

export function useCart() {
  const items = useState<CartItem[]>("mer-cart", () => []);
  if (import.meta.client && !items.value.length) {
    try {
      items.value = JSON.parse(localStorage.getItem("mer-gio-hang") || "[]");
    } catch { items.value = []; }
  }
  function save() {
    if (import.meta.client) {
      localStorage.setItem("mer-gio-hang", JSON.stringify(items.value));
    }
  }
  function add(item: Omit<CartItem, "soLuong">, qty = 1) {
    const found = items.value.find((i) => i.ma === item.ma);
    if (found) found.soLuong += qty;
    else items.value.push({ ...item, soLuong: qty });
    save();
  }
  function setQty(ma: string, qty: number) {
    items.value = items.value
      .map((i) => (i.ma === ma ? { ...i, soLuong: qty } : i))
      .filter((i) => i.soLuong > 0);
    save();
  }
  const total = computed(() =>
    items.value.reduce((sum, i) => sum + i.gia * i.soLuong, 0));
  const count = computed(() =>
    items.value.reduce((sum, i) => sum + i.soLuong, 0));
  return { items, add, setQty, total, count };
}

export function formatVnd(value: number): string {
  // MER core (app/lib/mer/core, byte-identical mirror of
  // packages/i18n/src/core.ts): exact decimal rounding, vi grouping.
  return formatMoney(value, { locale: "vi", currency: "VND" });
}
