import { merGet, merPost, merPut } from "./api";
import { getDefaultOrgId } from "./auth";

// Multivendor marketplace API (module 03): sellers with KYC, listing
// approval, per-seller sub-orders, returns, disputes, payouts and
// settlements on the normalized mv_* Postgres tables (migrations
// 017 + 018). Catalog stays the single product/price source.

const base = (orgId: string) => `/orgs/${orgId}/multivendor`;
export const multivendorOrgId = (): string => getDefaultOrgId();

export interface MvSeller {
  code: string;
  shop_name: string;
  slug: string;
  kyc_status: string;
  commission_percent: string;
  balance_vnd: string;
  vacation_mode: boolean;
  shipping_fee_vnd: string;
}

export interface MvSellerProduct {
  id: string;
  status: string;
  seller_code: string;
  shop_name: string;
  product_sku: string;
  product_name: string;
  price_vnd: string | null;
}

export interface MvSubOrder {
  code: string;
  parent_order_code: string;
  seller_code: string;
  shop_name: string;
  status: string;
  subtotal_vnd: string;
  shipping_fee_vnd: string;
  total_vnd: string;
  carrier: string;
  tracking_code: string;
  item_count: string;
}

export interface MvPayout {
  code: string;
  seller_code: string;
  shop_name: string;
  amount_vnd: string;
  status: string;
  requested_at: string;
}

export interface MvReturn {
  code: string;
  seller_code: string;
  sub_order_code: string;
  reason: string;
  amount_vnd: string;
  status: string;
}

export interface MvDispute {
  code: string;
  seller_code: string;
  sub_order_code: string;
  reason: string;
  seller_response: string;
  amount_vnd: string;
  status: string;
}

export interface MvSettlement {
  code: string;
  seller_code: string;
  shop_name: string;
  period_start: string;
  period_end: string;
  gross_vnd: string;
  commission_vnd: string;
  refund_vnd: string;
  net_vnd: string;
  status: string;
}

export interface MvReport {
  sellers: string;
  sellers_approved: string;
  sellers_pending_kyc: string;
  gross_vnd: string;
  commission_vnd: string;
  payout_owed_vnd: string;
  payout_pending_vnd: string;
}

const unwrapList = <T>(data: any): T[] =>
  Array.isArray(data) ? data : (data?.items ?? []);

export const listMvSellers = (orgId: string) =>
  merGet(`${base(orgId)}/sellers`).then((data) => unwrapList<MvSeller>(data));
export const registerMvSeller = (orgId: string, body: unknown) =>
  merPost(`${base(orgId)}/sellers`, body);
export const decideMvKyc = (
  orgId: string,
  code: string,
  decision: string
) =>
  merPost(`${base(orgId)}/sellers/${encodeURIComponent(code)}/kyc`, {
    decision,
  });
export const listMvSellerProducts = (orgId: string) =>
  merGet(`${base(orgId)}/seller-products`).then((data) => unwrapList<MvSellerProduct>(data));
export const submitMvSellerProduct = (
  orgId: string,
  sellerCode: string,
  productSku: string
) => merPost(`${base(orgId)}/seller-products`, { sellerCode, productSku });
export const decideMvSellerProduct = (
  orgId: string,
  sku: string,
  decision: string
) =>
  merPost(
    `${base(orgId)}/seller-products/${encodeURIComponent(sku)}/decision`,
    { decision }
  );
export const listMvSubOrders = (orgId: string) =>
  merGet(`${base(orgId)}/sub-orders`).then((data) => unwrapList<MvSubOrder>(data));
export const transitionMvSubOrder = (
  orgId: string,
  code: string,
  to: string,
  carrier = "",
  trackingCode = ""
) =>
  merPost(
    `${base(orgId)}/sub-orders/${encodeURIComponent(code)}/transition`,
    { to, carrier, trackingCode }
  );
export const listMvPayouts = (orgId: string) =>
  merGet(`${base(orgId)}/payouts`).then((data) => unwrapList<MvPayout>(data));
export const decideMvPayout = (
  orgId: string,
  code: string,
  decision: string
) =>
  merPost(`${base(orgId)}/payouts/${encodeURIComponent(code)}/decision`, {
    decision,
  });
export const listMvReturns = (orgId: string) =>
  merGet(`${base(orgId)}/returns`).then((data) => unwrapList<MvReturn>(data));
export const decideMvReturn = (
  orgId: string,
  code: string,
  decision: string
) =>
  merPost(`${base(orgId)}/returns/${encodeURIComponent(code)}/decision`, {
    decision,
  });
export const listMvDisputes = (orgId: string) =>
  merGet(`${base(orgId)}/disputes`).then((data) => unwrapList<MvDispute>(data));
export const resolveMvDispute = (
  orgId: string,
  code: string,
  decision: string
) =>
  merPost(`${base(orgId)}/disputes/${encodeURIComponent(code)}/resolve`, {
    decision,
  });
export const listMvSettlements = (orgId: string) =>
  merGet(`${base(orgId)}/settlements`).then((data) => unwrapList<MvSettlement>(data));
export const generateMvSettlements = (
  orgId: string,
  periodStart: string,
  periodEnd: string
) =>
  merPost(`${base(orgId)}/settlements/generate`, { periodStart, periodEnd });
export const decideMvSettlement = (
  orgId: string,
  code: string,
  decision: string
) =>
  merPost(
    `${base(orgId)}/settlements/${encodeURIComponent(code)}/decision`,
    { decision }
  );
export const mvReport = (orgId: string) =>
  merGet<MvReport>(`${base(orgId)}/reports/summary`);
export const setMvCommissionRule = (
  orgId: string,
  categorySlug: string,
  commissionPercent: number
) =>
  merPut(`${base(orgId)}/commission-rules`, {
    categorySlug,
    commissionPercent,
  });
export const listMvCommissionRules = (orgId: string) =>
  merGet(`${base(orgId)}/commission-rules`).then((data) =>
    unwrapList<{ category_slug: string; commission_percent: string }>(data)
  );
