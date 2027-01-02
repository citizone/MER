// API public MER Platform: /public/mer-platform/:siteKey/*
// Catalog la nguon san pham duy nhat; loi API -> trang thai trong that.
import { roundTo } from "../lib/mer/core";
export interface MerProduct {
  slug: string; name: string; priceVnd: number | null;
  compareAtPriceVnd: number | null; coverUrl: string;
  stockStatus: string; categorySlug: string; sku: string;
}
export interface MerListing {
  slug: string; title: string; priceVnd: number | null; coverUrl: string;
}
function text(v: unknown): string { return typeof v === "string" ? v.trim() : ""; }
function price(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? roundTo(n) : null;
}
const SEED_SKU = /^MER-[A-Z]+-\d{4}$/i;
// Seed/demo markers mirroring the Next.js gate (isSeedSlug /
// isSeedTitle in apps/web/components/site/pillars-data.ts): seed
// rows are never public or indexable. Applied to detail fetches
// too, not just lists, so a direct URL cannot surface them.
const SEED_SLUG = /(^|-)(seed|demo)(-|$)/;
function isSeedRow(slug: string, title: string, sku = ""): boolean {
  return SEED_SKU.test(sku) || SEED_SLUG.test(slug)
    || /^\[(demo|seed)\]/i.test(title)
    || /\((demo|seed)\)\s*$/i.test(title);
}
function cover(v: unknown): string {
  const url = text(v);
  return /^https?:\/\//i.test(url) || url.startsWith("/") ? url : "";
}
export function useMerApi() {
  const config = useRuntimeConfig();
  const siteKey = String(config.public.siteKey || "mercms");
  const root = `${String(config.public.apiBase).replace(/\/+$/, "")}/public/mer-platform/${encodeURIComponent(siteKey)}`;
  async function getData(path: string): Promise<any> {
    try {
      const res: any = await $fetch(`${root}${path}`, { timeout: 8000 });
      return res?.data ?? null;
    } catch { return null; }
  }
  async function fetchProducts(): Promise<MerProduct[]> {
    const data = await getData("/catalog/products?page=1&pageSize=100&sort=newest");
    const items = Array.isArray(data?.items) ? data.items : [];
    return items.flatMap((row: any) => {
      const slug = text(row?.slug).toLowerCase();
      const name = text(row?.name);
      if (!slug || !name || isSeedRow(slug, name, text(row?.sku))) return [];
      return [{
        slug, name, priceVnd: price(row?.priceVnd),
        compareAtPriceVnd: price(row?.compareAtPriceVnd),
        coverUrl: cover(row?.coverUrl) || cover(row?.imageUrl),
        stockStatus: text(row?.stockStatus),
        categorySlug: text(row?.categorySlug), sku: text(row?.sku),
      }];
    });
  }
  async function fetchListings(): Promise<MerListing[]> {
    const data = await getData("/classifieds/listings?page=1&pageSize=50");
    const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
    return items.flatMap((row: any) => {
      const slug = text(row?.slug).toLowerCase();
      const title = text(row?.title) || text(row?.name);
      if (!slug || !title || isSeedRow(slug, title)) return [];
      return [{ slug, title, priceVnd: price(row?.priceVnd ?? row?.price),
        coverUrl: cover(row?.coverUrl) || cover(row?.imageUrl) }];
    });
  }
  async function trackOrder(code: string, phone: string) {
    try {
      const res: any = await $fetch(`${root}/orders/track`, {
        method: "POST", body: { code: code.trim(), phone: phone.trim() }, timeout: 8000,
      });
      return { ok: true, order: res?.data ?? null };
    } catch (e: any) {
      return { ok: false, status: e?.response?.status || 0,
        message: e?.data?.error?.message || "Không tra cứu được, kiểm tra lại mã đơn và số điện thoại." };
    }
  }
  async function submitOrder(input: {
    name: string; phone: string; email?: string; message: string;
    payload: Record<string, unknown>;
  }) {
    try {
      const res: any = await $fetch(`${root}/submissions`, {
        method: "POST", timeout: 10000,
        body: { kind: "order", channel: "web", locale: "vi",
          sourcePath: "/gio-hang", website: "", ...input },
      });
      return { ok: true, id: text(res?.data?.id) || text(res?.id) };
    } catch (e: any) {
      return { ok: false, message: e?.data?.error?.message ||
        "Chưa gửi được đơn, vui lòng thử lại hoặc nhắn Zalo 093.878.8091." };
    }
  }
  async function fetchProduct(slug: string) {
    const row = await getData(`/catalog/products/${encodeURIComponent(slug)}`);
    if (!row || !text(row.name)) return null;
    const rowSlug = (text(row.slug) || slug).toLowerCase();
    if (isSeedRow(rowSlug, text(row.name), text(row.sku))) return null;
    return { slug: rowSlug, name: text(row.name),
      priceVnd: price(row.priceVnd), compareAtPriceVnd: price(row.compareAtPriceVnd),
      coverUrl: cover(row.coverUrl) || cover(row.imageUrl),
      description: text(row.description), stockStatus: text(row.stockStatus),
      sku: text(row.sku), categorySlug: text(row.categorySlug) };
  }
  async function fetchListing(slug: string) {
    const row = await getData(`/classifieds/listings/${encodeURIComponent(slug)}`);
    if (!row || !(text(row.title) || text(row.name))) return null;
    const rowSlug = (text(row.slug) || slug).toLowerCase();
    const title = text(row.title) || text(row.name);
    if (isSeedRow(rowSlug, title)) return null;
    return { slug: rowSlug, title,
      priceVnd: price(row.priceVnd ?? row.price),
      coverUrl: cover(row.coverUrl) || cover(row.imageUrl),
      description: text(row.description) };
  }
  async function submitContact(input: { name: string; phone: string;
    email?: string; subject: string; message: string }) {
    try {
      const res: any = await $fetch(`${root}/submissions`, {
        method: "POST", timeout: 10000,
        body: { kind: "contact", channel: "web", locale: "vi",
          sourcePath: "/lien-he", website: "", ...input },
      });
      return { ok: true, id: text(res?.data?.id) || text(res?.id) };
    } catch (e: any) {
      return { ok: false, message: e?.data?.error?.message ||
        "Chưa gửi được, vui lòng thử lại hoặc nhắn Zalo 093.878.8091." };
    }
  }
  // ── MER Tech server cart / checkout / reviews / wishlist ──────────
  // Prices, shipping, tax and discounts are server-computed: the
  // client only sends slug + quantity + shopper details. Guest
  // ownership tokens travel in headers, never in URLs.
  async function techCall(path: string, options: {
    method?: string; body?: Record<string, unknown>;
    headers?: Record<string, string>;
  } = {}) {
    try {
      const res: any = await $fetch(`${root}${path}`, {
        method: options.method || "GET", timeout: 12000,
        headers: options.headers, body: options.body,
      });
      return { ok: true as const, data: res?.data ?? null };
    } catch (e: any) {
      const fields = Array.isArray(e?.data?.error?.details?.fields)
        ? e.data.error.details.fields : [];
      return { ok: false as const, status: e?.response?.status || 0,
        code: text(e?.data?.error?.code), fields,
        message: text(e?.data?.error?.message) ||
          "Chưa kết nối được hệ thống đặt hàng, vui lòng thử lại hoặc nhắn Zalo 093.878.8091." };
    }
  }
  function createServerCart(items: { slug: string; quantity: number }[]) {
    return techCall("/tech/cart", { method: "POST",
      body: { locale: "vi", items } });
  }
  function applyCoupon(cartId: string, token: string, couponCode: string) {
    return techCall(`/tech/cart/${encodeURIComponent(cartId)}/coupon`, {
      method: "POST", headers: { "x-cart-token": token },
      body: { couponCode } });
  }
  function quoteCheckout(cartId: string, token: string, province: string) {
    return techCall("/tech/checkout/quote", { method: "POST",
      headers: { "x-cart-token": token }, body: { cartId, province } });
  }
  function createCheckout(cartId: string, token: string,
    details: Record<string, unknown>) {
    return techCall("/tech/checkout", { method: "POST",
      headers: { "x-cart-token": token },
      body: { locale: "vi", cartId, ...details } });
  }
  function placeOrder(sessionId: string, token: string,
    idempotencyKey: string) {
    return techCall(
      `/tech/checkout/${encodeURIComponent(sessionId)}/place-order`, {
        method: "POST", headers: { "x-checkout-token": token },
        body: { locale: "vi", idempotencyKey, website: "" } });
  }
  async function fetchReviews(slug: string) {
    const data = await getData(
      `/tech/products/${encodeURIComponent(slug)}/reviews?page=1&pageSize=20`);
    const items = Array.isArray(data?.items) ? data.items : [];
    return {
      total: Number(data?.total) || items.length,
      averageRating: Number(data?.summary?.average) || null,
      items: items.map((row: any) => ({
        id: text(row?.id), authorName: text(row?.authorName),
        rating: Number(row?.rating) || 0, title: text(row?.title),
        content: text(row?.content),
        verifiedPurchase: row?.verifiedPurchase === true,
      })).filter((row: any) => row.content),
    };
  }
  function submitReview(slug: string, input: Record<string, unknown>) {
    return techCall(`/tech/products/${encodeURIComponent(slug)}/reviews`, {
      method: "POST", body: { locale: "vi", website: "", ...input } });
  }
  function guestToken(): string {
    if (!import.meta.client) return "";
    let token = localStorage.getItem("mer-guest-token") || "";
    if (token.length < 16) {
      token = `guest-${crypto.randomUUID()}`;
      localStorage.setItem("mer-guest-token", token);
    }
    return token;
  }
  function addWishlist(slug: string) {
    return techCall("/tech/wishlist", { method: "POST",
      headers: { "x-guest-token": guestToken() }, body: { slug } });
  }
  return { fetchProducts, fetchListings, fetchProduct, fetchListing, trackOrder, submitOrder, submitContact,
    createServerCart, applyCoupon, quoteCheckout, createCheckout, placeOrder,
    fetchReviews, submitReview, addWishlist };
}
