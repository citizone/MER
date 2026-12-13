import { merPage } from "./api";
import { getDefaultOrgId } from "./auth";
import { listBalancesPage } from "./inventory";
import { listPreOrders } from "./omnichannel";
import { canAccessAny, getSessionPermissions } from "./permissions";

// ─────────────────────────────────────────────────────────────────────────────
// Sidebar work badges (reform B) — real counts from the owning
// modules' APIs, never invented numbers:
//   newOrders  omnichannel pre-orders still "pending" (đơn mới chờ
//              xử lý) — the actionable order queue for the chain;
//   inboxNew   MER Platform customer-inbox submissions still "new";
//   lowStock   inventory balances at/below their low-stock threshold
//              (same rule as the inventory dashboard widget).
// Each count is fetched only when the session may read that module;
// a failed source yields null (no badge) instead of a fake zero.
// ─────────────────────────────────────────────────────────────────────────────

export interface MenuBadges {
  newOrders: number | null;
  inboxNew: number | null;
  lowStock: number | null;
}

const EMPTY: MenuBadges = { newOrders: null, inboxNew: null, lowStock: null };

// Balances are SKU-sorted server-side; page through (cap 5×200, the
// dashboard widget's budget) so low-stock rows are not hidden.
const MAX_BALANCE_PAGES = 5;

async function countLowStock(orgId: string): Promise<number> {
  const first = await listBalancesPage(orgId, {}, 1, 200);
  const items = [...first.items];
  const pages = Math.min(MAX_BALANCE_PAGES, Math.ceil(first.total / 200));
  if (pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, i) =>
        listBalancesPage(orgId, {}, i + 2, 200)
      )
    );
    for (const page of rest) items.push(...page.items);
  }
  return items.filter(
    b => b.lowStockThreshold !== undefined && b.available <= b.lowStockThreshold
  ).length;
}

async function countInboxNew(orgId: string): Promise<number> {
  const page = await merPage<{ status?: string }>(
    `/orgs/${orgId}/mer-platform/submissions`,
    { page: 1, pageSize: 200 }
  );
  return page.items.filter(row => row.status === "new").length;
}

export async function loadMenuBadges(): Promise<MenuBadges> {
  const orgId = getDefaultOrgId();
  if (!orgId) return EMPTY;
  const permissions = getSessionPermissions();
  const jobs: [keyof MenuBadges, string, () => Promise<number>][] = [
    [
      "newOrders",
      "omnichannel.read",
      async () =>
        (await listPreOrders(orgId, { status: "pending" }, 1, 1)).total,
    ],
    ["inboxNew", "mer-platform.read", () => countInboxNew(orgId)],
    [
      "lowStock",
      "catalog-inventory.read",
      () => countLowStock(orgId),
    ],
  ];
  const badges: MenuBadges = { ...EMPTY };
  await Promise.all(
    jobs.map(async ([key, permission, run]) => {
      if (!canAccessAny([permission], permissions)) return;
      try {
        badges[key] = await run();
      } catch {
        badges[key] = null;
      }
    })
  );
  return badges;
}

