import { merDelete, merGet, merPut, USE_MOCK } from "./api";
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

export const ONBOARDING_FLOWS: { flowId: OnboardingFlowId; title: string }[] = [
  { flowId: "setup", title: "Thiết lập ban đầu" },
  { flowId: "import", title: "Nhập danh mục & xuất bản" },
  { flowId: "sale", title: "Bán hàng đầu tiên" },
];

export const ONBOARDING_STEPS: OnboardingStepDefinition[] = [
  {
    code: "SETUP-01",
    flowId: "setup",
    title: "Khai thông tin workspace / chi nhánh",
    description: "Đăng ký ít nhất một công ty hoặc chi nhánh trong hệ thống.",
    guidance:
      "Chi nhánh là đơn vị tổ chức gốc: kho, ca bán hàng và báo cáo đều gắn theo chi nhánh.",
    href: "/modules/multi-company/companies",
    readPermission: "multi-company.read",
    actionPermission: "multi-company.manage",
  },
  {
    code: "SETUP-02",
    flowId: "setup",
    title: "Tạo kho đầu tiên",
    description: "Tạo ít nhất một kho để nhập và xuất hàng.",
    guidance:
      "Mỗi phiếu nhập/xuất và mỗi đơn POS đều cần một kho; tạo kho chính trước khi nhập danh mục.",
    href: "/modules/catalog-inventory/warehouses",
    readPermission: "catalog-inventory.read",
    actionPermission: "catalog-inventory.manage",
  },
  {
    code: "SETUP-03",
    flowId: "setup",
    title: "Cấu hình phương thức thanh toán",
    description:
      "Kiểm tra tài khoản tiền mặt (111) hoặc tiền gửi ngân hàng (112) đang hoạt động.",
    guidance:
      "MER hạch toán tiền mặt vào tài khoản 111 và chuyển khoản/thẻ vào 112; hai tài khoản này phải đang bật thì đơn hàng mới ghi nhận thanh toán được.",
    href: "/modules/accounting/accounts",
    readPermission: "accounting.read",
    actionPermission: "accounting.manage",
  },
  {
    code: "SETUP-04",
    flowId: "setup",
    title: "Nhập danh mục đầu tiên",
    description: "Tạo ít nhất một sản phẩm trong danh mục.",
    guidance:
      "Tạo tay một sản phẩm mẫu để kiểm tra SKU/giá, hoặc dùng luồng nhập danh mục bên dưới cho số lượng lớn.",
    href: "/modules/catalog/products",
    readPermission: "catalog.product.read",
    actionPermission: "catalog.product.manage",
  },
  {
    code: "IMPORT-01",
    flowId: "import",
    title: "Tải file / tạo phiên nhập danh mục",
    description: "Tạo một đợt xuất bản (publish batch) trong PIM.",
    guidance:
      "Đợt xuất bản là phiên nhập: các dòng lỗi và dòng hợp lệ được giữ nguyên trong đợt để sửa tiếp sau khi thoát ra.",
    href: "/modules/product-pim/publish-batches",
    readPermission: "product-pim.read",
    actionPermission: "product-pim.manage",
  },
  {
    code: "IMPORT-02",
    flowId: "import",
    title: "Xem trước lỗi theo SKU × kênh",
    description: "Xem kết quả kiểm tra của đợt xuất bản trước khi đăng.",
    guidance:
      "Lỗi được trình bày theo SKU × kênh × trường ngay tại dòng lỗi; sửa đúng trường được chỉ ra thay vì nhập lại toàn bộ file.",
    href: "/modules/product-pim/publish-batches",
    readPermission: "product-pim.read",
    actionPermission: "product-pim.manage",
  },
  {
    code: "IMPORT-03",
    flowId: "import",
    title: "Sửa dòng lỗi & xuất bản lại phần lỗi",
    description: "Xuất bản đợt, hoặc gửi lại các dòng đã sửa.",
    guidance:
      "Chỉ các dòng lỗi được gửi lại; các dòng đã hợp lệ và đã xuất bản không bị đăng trùng.",
    href: "/modules/product-pim/publish-batches",
    readPermission: "product-pim.read",
    actionPermission: "product-pim.manage",
  },
  {
    code: "SALE-01",
    flowId: "sale",
    title: "Mở ca đầu tiên",
    description: "Mở một ca bán hàng tại quầy.",
    guidance: "Đơn hàng chỉ ghi nhận được trong một ca đang mở của thu ngân.",
    href: "/modules/pos-sales/shifts",
    readPermission: "pos-sales.read",
    actionPermission: "pos-sales.manage",
  },
  {
    code: "SALE-02",
    flowId: "sale",
    title: "Tạo đơn đầu tiên",
    description: "Hoàn tất ít nhất một đơn hàng POS.",
    guidance:
      "Nếu đơn bị chặn vì chưa cấu hình thanh toán, quay lại bước SETUP-03 thay vì tạo lại đơn.",
    href: "/modules/pos-sales/orders",
    readPermission: "pos-sales.read",
    actionPermission: "pos-sales.manage",
  },
  {
    code: "SALE-03",
    flowId: "sale",
    title: "Chốt ca",
    description: "Đóng ca và đối soát tiền mặt cuối ca.",
    guidance:
      "Chốt ca khóa số liệu của ca; chênh lệch tiền mặt được ghi nhận tại bước này.",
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
          "SKU đã tồn tại. Mở đúng dòng lỗi trong đợt xuất bản để sửa SKU, các dòng hợp lệ vẫn được giữ nguyên.",
        actionLabel: "Mở đợt xuất bản",
        href: "/modules/product-pim/publish-batches",
      };
    case "STOCK_EXPIRED":
      return {
        message:
          "Lô hàng đã hết hạn. Kiểm tra báo cáo hạn dùng và ưu tiên xuất lô gần hết hạn nhất (FEFO).",
        actionLabel: "Xem báo cáo hạn dùng",
        href: "/modules/catalog-inventory/expiry-report",
      };
    case "WAREHOUSE_CODE_TAKEN":
      return {
        message: "Mã kho đã tồn tại. Đổi mã kho hoặc dùng lại kho đã tạo.",
        actionLabel: "Xem danh sách kho",
        href: "/modules/catalog-inventory/warehouses",
      };
    case "NETWORK_ERROR":
      return {
        message:
          "Mất kết nối. Dữ liệu đã nhập vẫn còn trên biểu mẫu — thử gửi lại, hệ thống chống ghi trùng bằng khóa idempotency.",
      };
    default:
      return null;
  }
}

const base = (orgId: string) => `/orgs/${orgId}/onboarding`;

export const onboardingOrgId = (): string => getDefaultOrgId();

// ── Progress API (mock fallback follows the foundation convention) ──────────
let mockProgress: OnboardingProgress[] = [];

export async function listOnboardingProgress(
  orgId: string
): Promise<OnboardingProgress[]> {
  if (USE_MOCK) return [...mockProgress];
  const data: any = await merGet<any>(`${base(orgId)}/progress`);
  return Array.isArray(data?.flows) ? data.flows : [];
}

export async function saveOnboardingProgress(
  orgId: string,
  flowId: OnboardingFlowId,
  currentStepCode: string,
  draftRef?: string
): Promise<OnboardingProgress> {
  if (USE_MOCK) {
    const progress: OnboardingProgress = {
      flowId,
      currentStepCode,
      draftRef,
      updatedAt: Date.now(),
    };
    mockProgress = [...mockProgress.filter(p => p.flowId !== flowId), progress];
    return progress;
  }
  // Stable idempotency key per resume point: a retry after a network
  // drop replays the same save instead of creating a second record.
  return merPut<OnboardingProgress>(
    `${base(orgId)}/progress/${flowId}`,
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
  if (USE_MOCK) {
    mockProgress = mockProgress.filter(p => p.flowId !== flowId);
    return;
  }
  await merDelete(`${base(orgId)}/progress/${flowId}`);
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
    return { done: page.total >= 1, detail: `${page.total} chi nhánh` };
  },
  "SETUP-02": async orgId => {
    const warehouses = await listWarehouses(orgId);
    return {
      done: warehouses.length >= 1,
      detail: `${warehouses.length} kho`,
    };
  },
  "SETUP-03": async orgId => {
    const page = await listAccounts(orgId, 1, 100);
    const paymentAccounts = page.items.filter(
      a => (a.code === "111" || a.code === "112") && a.active
    );
    return {
      done: paymentAccounts.length >= 1,
      detail: paymentAccounts.map(a => a.code).join(", ") || "chưa có",
    };
  },
  "SETUP-04": async orgId => {
    const page = await listProducts(orgId, {}, 1, 1);
    return { done: page.total >= 1, detail: `${page.total} sản phẩm` };
  },
  "IMPORT-01": async orgId => {
    const page = await listPublishBatches(orgId, 1, 1);
    return {
      done: page.total >= 1,
      detail: `${page.total} đợt xuất bản`,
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
        ? `${previewed.number}: ${errorCount} lỗi`
        : "chưa xem trước",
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
      detail: open.total >= 1 ? "đang có ca mở" : `${all.total} ca`,
      draftRef: open.items[0]?.id,
    };
  },
  "SALE-02": async orgId => {
    const page = await listOrders(orgId, {}, 1, 1);
    return { done: page.total >= 1, detail: `${page.total} đơn` };
  },
  "SALE-03": async orgId => {
    const page = await listShifts(orgId, { status: "closed" }, 1, 1);
    return { done: page.total >= 1, detail: `${page.total} ca đã chốt` };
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
      `onboarding/progress: ${e?.message || "không tải được tiến độ đã lưu"}`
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
        const result = await CONDITIONS[definition.code](orgId);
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
            `${definition.code}: ${e?.message || "không kiểm tra được điều kiện"}`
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
        `Lưu tiến độ ${flow.flowId}: ${e?.message || "không lưu được"}`
      );
    }
  }
  return errors;
}
