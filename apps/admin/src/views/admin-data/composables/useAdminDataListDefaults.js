export const IMAGE_FALLBACK_PLACEHOLDER = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="0 0 84 84">
  <rect width="84" height="84" rx="10" fill="#f3f6f9"/>
  <path d="M20 57l13-13 8 8 13-14 10 19H20z" fill="#ced4da"/>
  <circle cx="33" cy="30" r="6" fill="#adb5bd"/>
  <text x="42" y="74" text-anchor="middle" font-size="10" fill="#6c757d" font-family="Arial,sans-serif">NO IMAGE</text>
</svg>`
)}`;

export function createDefaultBulkPayoutFilters() {
  return {
    search: "",
    affiliate_status: "all",
    start_date: "",
    end_date: "",
    min_balance: "",
    max_balance: "",
    has_bank_account: "",
    has_pending_payout: "",
    only_eligible: false,
    payment_method: "bank_transfer",
    note: "",
    sort_by: "commission_balance",
    sort_order: "desc",
    per_page: 100,
  };
}
