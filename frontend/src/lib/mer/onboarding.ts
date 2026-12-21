import { merDelete, merGet, merPut } from "./api";
import { getDefaultOrgId } from "./auth";
import { listAccounts } from "./accounting";
import { listProducts } from "./catalog";
import { listCompanies } from "./companies";
import { listWarehouses } from "./inventory";
import { listPublishBatches } from "./pim";
import { listOrders, listShifts } from "./pos";

// ─────────────────────────────────────────────────────────────────────────────
// Onboarding checklist (UX-07 / UX-07-T1 / UX-07-T2 / UX-NC02 / UX-NC03).
//
// Step completion is NEVER self-declared and never stored: every load
// re-derives it from the owning module's real data (companies,
// warehouses, cash/bank ledger accounts, products, PIM publish
// batches, POS shifts/orders). The only persisted state is the
// resume point per (org, user, flow) via
// /orgs/:orgId/onboarding/progress — current step code + an optional
// draft reference into the owning module.
//
// A step whose read the caller cannot perform (missing permission or
// a 403 from the owning module) is reported as "needs-admin" instead
// of a dead link (UX-07-T1 handover case); a step whose source fails
// for another reason is "unknown" and the error is surfaced, never
// silently marked done or pending.
// ─────────────────────────────────────────────────────────────────────────────

export type OnboardingFlowId = "setup" | "import" | "sale";

export type OnboardingStepStatus =
  "done" | "pending" | "needs-admin" | "unknown";

export interface OnboardingStepDefinition {
  code: string;
  flowId: OnboardingFlowId;
  title: string;
  description: string;
  /** Contextual guidance shown at the step (tooltip text, UX-07). */
  guidance: string;
  href: string;
  /** Permission needed to read the completion condition. */
  readPermission: string;
  /** Permission needed to perform the step at the destination. */
  actionPermission: string;
}

export interface OnboardingStep extends OnboardingStepDefinition {
  status: OnboardingStepStatus;
  /** False when the caller lacks the action permission, null when unknown. */
  canAct: boolean | null;
  detail?: string;
}

export interface OnboardingProgress {
  flowId: OnboardingFlowId;
  currentStepCode: string;
  draftRef?: string;
  updatedAt: number;
}

export interface OnboardingFlow {
  flowId: OnboardingFlowId;
  title: string;
  steps: OnboardingStep[];
  /** First step that is not done, or null when the flow is complete. */
  nextStep: OnboardingStep | null;
  savedProgress?: OnboardingProgress;
  /** Draft reference derived from the owning module, when one exists. */
  draftRef?: string;
}

export interface OnboardingChecklist {
  flows: OnboardingFlow[];
  errors: string[];
}

// User-facing text in this module is carried as locale keys
// (mer.onboarding.* in en.json/vi.json), optionally followed by
// "|" + JSON interpolation values, e.g. "mer.onboarding.valueOrders|{\"v0\":3}".
// The checklist component resolves them through t() so this lib stays
// free of any i18n runtime import (it is unit-tested under Node).
export const ONBOARDING_FLOWS: { flowId: OnboardingFlowId; title: string }[] = [
  { flowId: "setup", title: "mer.onboarding.initialSetup" },
  { flowId: "import", title: "mer.onboarding.catalogImportPublishing" },
  { flowId: "sale", title: "mer.onboarding.firstSale" },
];

export const ONBOARDING_STEPS: OnboardingStepDefinition[] = [
  {
    code: "SETUP-01",
    flowId: "setup",
    title: "mer.onboarding.enterWorkspaceBranchInformation",
    description: "mer.onboarding.registerAtLeastOneCompanyOrBranch",
    guidance:
      "mer.onboarding.theBranchIsTheRootOrganisationalUnit",
    href: "/modules/multi-company/companies",
    readPermission: "multi-company.read",
    actionPermission: "multi-company.manage",
  },
  {
    code: "SETUP-02",
    flowId: "setup",
    title: "mer.onboarding.createTheFirstWarehouse",
    description: "mer.onboarding.createAtLeastOneWarehouseForReceiving",
    guidance:
      "mer.onboarding.everyGoodsReceiptIssueAndEveryPos",
    href: "/modules/catalog-inventory/warehouses",
    readPermission: "catalog-inventory.read",
    actionPermission: "catalog-inventory.manage",
  },
  {
    code: "SETUP-03",
    flowId: "setup",
    title: "mer.onboarding.configurePaymentMethods",
    description:
      "mer.onboarding.checkThatTheCashAccount111Or",
    guidance:
      "mer.onboarding.merPostsCashToAccount111And",
    href: "/modules/accounting/accounts",
    readPermission: "accounting.read",
    actionPermission: "accounting.manage",
  },
  {
    code: "SETUP-04",
    flowId: "setup",
    title: "mer.onboarding.importTheFirstCatalog",
    description: "mer.onboarding.createAtLeastOneProductInThe",
    guidance:
      "mer.onboarding.manuallyCreateASampleProductToCheck",
    href: "/modules/catalog/products",
    readPermission: "catalog.product.read",
    actionPermission: "catalog.product.manage",
  },
  {
    code: "IMPORT-01",
    flowId: "import",
    title: "mer.onboarding.uploadAFileCreateACatalogImport",
    description: "mer.onboarding.createAPublishBatchInPim",
    guidance:
      "mer.onboarding.thePublishBatchIsTheImportSession",
    href: "/modules/product-pim/publish-batches",
    readPermission: "product-pim.read",
    actionPermission: "product-pim.manage",
  },
  {
    code: "IMPORT-02",
    flowId: "import",
    title: "mer.onboarding.previewErrorsBySkuChannel",
    description: "mer.onboarding.viewThePublishBatchValidationResultsBefore",
    guidance:
      "mer.onboarding.errorsArePresentedBySkuChannelField",
    href: "/modules/product-pim/publish-batches",
    readPermission: "product-pim.read",
    actionPermission: "product-pim.manage",
  },
  {
    code: "IMPORT-03",
    flowId: "import",
    title: "mer.onboarding.fixErrorRowsRepublishTheFailedPart",
    description: "mer.onboarding.publishTheBatchOrResendTheCorrected",
    guidance:
      "mer.onboarding.onlyErrorRowsAreResentValidAlready",
    href: "/modules/product-pim/publish-batches",
    readPermission: "product-pim.read",
    actionPermission: "product-pim.manage",
  },
  {
    code: "SALE-01",
    flowId: "sale",
    title: "mer.onboarding.openTheFirstShift",
    description: "mer.onboarding.openASalesShiftAtTheCounter",
    guidance: "mer.onboarding.ordersAreOnlyRecordedWithinACashier",
    href: "/modules/pos-sales/shifts",
    readPermission: "pos-sales.read",
    actionPermission: "pos-sales.manage",
  },
  {
    code: "SALE-02",
    flowId: "sale",
    title: "mer.onboarding.createTheFirstOrder",
    description: "mer.onboarding.completeAtLeastOnePosOrder",
    guidance:
      "mer.onboarding.ifTheOrderIsBlockedBecausePayments",
    href: "/modules/pos-sales/orders",
    readPermission: "pos-sales.read",
    actionPermission: "pos-sales.manage",
  },
  {
    code: "SALE-03",
    flowId: "sale",
    title: "mer.onboarding.closeTheShift",
    description: "mer.onboarding.closeTheShiftAndReconcileCashAt",
    guidance:
      "mer.onboarding.closingTheShiftLocksItsFiguresCash",
    href: "/modules/pos-sales/shifts",
    readPermission: "pos-sales.read",
    actionPermission: "pos-sales.manage",
  },
];

/**
 * Error code → in-context recovery guidance (UX-07.2 / UX-NC03).
 * The form keeps the data already entered; the guidance names the
 * fix and, where one exists, the deep link to the exact screen.
 */
export interface OnboardingErrorGuidance {
  message: string;
  actionLabel?: string;
  href?: string;
}

export function onboardingErrorGuidance(
  code: string
): OnboardingErrorGuidance | null {
  switch (code) {
    case "PRODUCT_SKU_TAKEN":
    case "VARIANT_SKU_TAKEN":
      return {
        message:
          "mer.onboarding.theSkuAlreadyExistsOpenTheExact",
        actionLabel: "mer.onboarding.openPublishBatch",
        href: "/modules/product-pim/publish-batches",
      };
    case "STOCK_EXPIRED":
      return {
        message:
          "mer.onboarding.theLotHasExpiredCheckTheExpiry",
        actionLabel: "mer.onboarding.viewExpiryReport",
        href: "/modules/catalog-inventory/expiry-report",
      };
    case "WAREHOUSE_CODE_TAKEN":
      return {
        message: "mer.onboarding.theWarehouseCodeAlreadyExistsChangeThe",
        actionLabel: "mer.onboarding.viewWarehouseList",
        href: "/modules/catalog-inventory/warehouses",
      };
    case "NETWORK_ERROR":
      return {
        message:
          "mer.onboarding.connectionLostTheDataEnteredIsStill",
      };
    default:
      return null;
  }
}

const base = (orgId: string) => `/orgs/${orgId}/onboarding`;

export const onboardingOrgId = (): string => getDefaultOrgId();

export async function listOnboardingProgress(
  orgId: string
): Promise<OnboardingProgress[]> {
    const data: any = await merGet<any>(`${base(orgId)}/progress`);
  return Array.isArray(data?.flows) ? data.flows : [];
}

export async function saveOnboardingProgress(
  orgId: string,
  flowId: OnboardingFlowId,
  currentStepCode: string,
  draftRef?: string
): Promise<OnboardingProgress> {
    // Stable idempotency key per resume point: a retry after a network
  // drop replays the same save instead of creating a second record.
  return merPut<OnboardingProgress>(
    `${base(orgId)}/progress/${encodeURIComponent(flowId)}`,
    { currentStepCode, draftRef },
    {
      idempotencyKey: `onboarding:${orgId}:${flowId}:${currentStepCode}:${draftRef ?? ""}`,
    }
  );
}

export async function clearOnboardingProgress(
  orgId: string,
  flowId: OnboardingFlowId
): Promise<void> {
    await merDelete(`${base(orgId)}/progress/${encodeURIComponent(flowId)}`);
}

// ── Completion conditions, read from the owning modules ─────────────────────
interface ConditionResult {
  done: boolean;
  detail?: string;
  draftRef?: string;
}

type Condition = (orgId: string) => Promise<ConditionResult>;

const CONDITIONS: Record<string, Condition> = {
  "SETUP-01": async orgId => {
    const page = await listCompanies(orgId, {}, 1, 1);
    return { done: page.total >= 1, detail: "mer.onboarding.valueBranches|" + JSON.stringify({ v0: page.total }) };
  },
  "SETUP-02": async orgId => {
    const warehouses = await listWarehouses(orgId);
    return {
      done: warehouses.length >= 1,
      detail: "mer.onboarding.valueWarehouses|" + JSON.stringify({ v0: warehouses.length }),
    };
  },
  "SETUP-03": async orgId => {
    const page = await listAccounts(orgId, 1, 100);
    const paymentAccounts = page.items.filter(
      a => (a.code === "111" || a.code === "112") && a.active
    );
    return {
      done: paymentAccounts.length >= 1,
      detail: paymentAccounts.map(a => a.code).join(", ") || "mer.onboarding.noneYet",
    };
  },
  "SETUP-04": async orgId => {
    const page = await listProducts(orgId, {}, 1, 1);
    return { done: page.total >= 1, detail: "mer.onboarding.valueProducts|" + JSON.stringify({ v0: page.total }) };
  },
  "IMPORT-01": async orgId => {
    const page = await listPublishBatches(orgId, 1, 1);
    return {
      done: page.total >= 1,
      detail: "mer.onboarding.valuePublishBatches|" + JSON.stringify({ v0: page.total }),
      draftRef: page.items[0]?.id,
    };
  },
  "IMPORT-02": async orgId => {
    const page = await listPublishBatches(orgId, 1, 20);
    const previewed = page.items.find(b => b.items.length > 0);
    const errorCount = previewed
      ? previewed.items.reduce((sum, item) => sum + item.errors.length, 0)
      : 0;
    return {
      done: Boolean(previewed),
      detail: previewed
        ? "mer.onboarding.valueValueErrors|" + JSON.stringify({ v0: previewed.number, v1: errorCount })
        : "mer.onboarding.notPreviewedYet",
      draftRef: previewed?.id,
    };
  },
  "IMPORT-03": async orgId => {
    const page = await listPublishBatches(orgId, 1, 20);
    const published = page.items.find(
      b =>
        b.status === "published" ||
        b.status === "partially-published" ||
        b.runs.some(run => run.kind === "resend")
    );
    return {
      done: Boolean(published),
      detail: published
        ? `${published.number}: ${published.status}`
        : undefined,
      draftRef: published?.id,
    };
  },
  "SALE-01": async orgId => {
    const [open, all] = await Promise.all([
      listShifts(orgId, { status: "open" }, 1, 1),
      listShifts(orgId, {}, 1, 1),
    ]);
    return {
      done: all.total >= 1,
      detail: open.total >= 1 ? "mer.onboarding.aShiftIsOpen" : "mer.onboarding.valueShifts|" + JSON.stringify({ v0: all.total }),
      draftRef: open.items[0]?.id,
    };
  },
  "SALE-02": async orgId => {
    const page = await listOrders(orgId, {}, 1, 1);
    return { done: page.total >= 1, detail: "mer.onboarding.valueOrders|" + JSON.stringify({ v0: page.total }) };
  },
  "SALE-03": async orgId => {
    const page = await listShifts(orgId, { status: "closed" }, 1, 1);
    return { done: page.total >= 1, detail: "mer.onboarding.valueClosedShifts|" + JSON.stringify({ v0: page.total }) };
  },
};

function isForbidden(error: unknown): boolean {
  return (error as any)?.status === 403;
}

export async function loadOnboardingChecklist(
  orgId: string,
  permissions?: string[]
): Promise<OnboardingChecklist> {
  const errors: string[] = [];
  let saved: OnboardingProgress[] = [];
  try {
    saved = await listOnboardingProgress(orgId);
  } catch (e: any) {
    errors.push(
      "mer.onboarding.progressError|" + JSON.stringify({ v0: e?.message || "mer.onboarding.couldNotLoadSavedProgress" })
    );
  }

  const flows: OnboardingFlow[] = [];
  for (const { flowId, title } of ONBOARDING_FLOWS) {
    const definitions = ONBOARDING_STEPS.filter(s => s.flowId === flowId);
    const steps: OnboardingStep[] = [];
    let draftRef: string | undefined;
    for (const definition of definitions) {
      const canAct = permissions
        ? permissions.includes(definition.actionPermission)
        : null;
      if (permissions && !permissions.includes(definition.readPermission)) {
        steps.push({ ...definition, status: "needs-admin", canAct });
        continue;
      }
      try {
        const condition = CONDITIONS[definition.code];
        if (!condition) throw new Error(`Unknown onboarding step ${definition.code}`);
        const result = await condition(orgId);
        if (result.draftRef) draftRef = result.draftRef;
        steps.push({
          ...definition,
          status: result.done ? "done" : "pending",
          canAct,
          detail: result.detail,
        });
      } catch (e: any) {
        if (isForbidden(e)) {
          steps.push({ ...definition, status: "needs-admin", canAct });
        } else {
          errors.push(
            "mer.onboarding.stepError|" + JSON.stringify({ v0: definition.code, v1: e?.message || "mer.onboarding.couldNotCheckTheCondition" })
          );
          steps.push({ ...definition, status: "unknown", canAct });
        }
      }
    }
    flows.push({
      flowId,
      title,
      steps,
      nextStep: steps.find(s => s.status !== "done") ?? null,
      savedProgress: saved.find(p => p.flowId === flowId),
      draftRef,
    });
  }
  return { flows, errors };
}

/**
 * Persist the resume point for every flow (UX-07-T2): the next
 * unfinished step, or clear the record when the flow is complete.
 * Failures are reported, not thrown — the checklist stays usable
 * when the progress surface is unreachable (UX-NC03).
 */
export async function syncOnboardingProgress(
  orgId: string,
  checklist: OnboardingChecklist
): Promise<string[]> {
  const errors: string[] = [];
  for (const flow of checklist.flows) {
    try {
      if (flow.nextStep) {
        await saveOnboardingProgress(
          orgId,
          flow.flowId,
          flow.nextStep.code,
          flow.draftRef
        );
      } else if (flow.savedProgress) {
        await clearOnboardingProgress(orgId, flow.flowId);
      }
    } catch (e: any) {
      errors.push(
        "mer.onboarding.saveProgressValueValue|" + JSON.stringify({ v0: flow.flowId, v1: e?.message || "mer.onboarding.couldNotSave" })
      );
    }
  }
  return errors;
}
