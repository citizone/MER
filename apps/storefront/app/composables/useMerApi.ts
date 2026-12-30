// API public MER Platform: /public/mer-platform/:siteKey/*
// Catalog la nguon san pham duy nhat; loi API -> trang thai trong that.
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
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}
const SEED_SKU = /^MER-[A-Z]+-\d{4}$/i;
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
      if (!slug || !name || SEED_SKU.test(text(row?.sku))) return [];
      if (/^\[demo\]/i.test(name) || /\(seed\)\s*$/i.test(name)) return [];
      return [{
        slug, name, priceVnd: price(row?.priceVnd),
        compareAtPriceVnd: price(row?.compareAtPriceVnd),
        coverUrl: text(row?.coverUrl) || text(row?.imageUrl),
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
      if (!slug || !title) return [];
      return [{ slug, title, priceVnd: price(row?.priceVnd ?? row?.price),
        coverUrl: text(row?.coverUrl) || text(row?.imageUrl) }];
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
    return { slug: text(row.slug) || slug, name: text(row.name),
      priceVnd: price(row.priceVnd), compareAtPriceVnd: price(row.compareAtPriceVnd),
      coverUrl: text(row.coverUrl) || text(row.imageUrl),
      description: text(row.description), stockStatus: text(row.stockStatus),
      sku: text(row.sku), categorySlug: text(row.categorySlug) };
  }
  async function fetchListing(slug: string) {
    const row = await getData(`/classifieds/listings/${encodeURIComponent(slug)}`);
    if (!row || !(text(row.title) || text(row.name))) return null;
    return { slug: text(row.slug) || slug, title: text(row.title) || text(row.name),
      priceVnd: price(row.priceVnd ?? row.price),
      coverUrl: text(row.coverUrl) || text(row.imageUrl),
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
  return { fetchProducts, fetchListings, fetchProduct, fetchListing, trackOrder, submitOrder, submitContact };
}
