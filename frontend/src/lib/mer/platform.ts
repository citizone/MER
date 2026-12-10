import { merDelete, merGet, merPatch, merPost, merPut } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// MER Platform group (nhóm H) API surface: platform-core, site-builder,
// content-cms, website-packs, customization-engine, headless-api,
// extension-sdk, site-operations, media-publishing, real-estate,
// classifieds. Every call is org-scoped and talks to the real backend;
// list endpoints answer either a bare array or a paginated envelope, so
// rows are normalised here once for the platform screens.
// ─────────────────────────────────────────────────────────────────────────────

export type PlatformRow = Record<string, unknown>;

/** Normalise array / {items} / {rows} / {slots} / single-object lists. */
export function platformRows(data: unknown): PlatformRow[] {
  if (Array.isArray(data)) {
    return data.map(row =>
      row && typeof row === "object"
        ? (row as PlatformRow)
        : { value: row }
    );
  }
  if (data && typeof data === "object") {
    const record = data as PlatformRow;
    for (const key of ["items", "rows", "slots", "data"]) {
      if (Array.isArray(record[key])) return platformRows(record[key]);
    }
    return [record];
  }
  return [];
}

const base = (orgId: string, moduleSlug: string) =>
  `/orgs/${orgId}/${moduleSlug}`;

export async function platformList(
  orgId: string,
  moduleSlug: string,
  path: string
): Promise<PlatformRow[]> {
  return platformRows(await merGet<unknown>(`${base(orgId, moduleSlug)}${path}`));
}

export async function platformCreate<T = unknown>(
  orgId: string,
  moduleSlug: string,
  path: string,
  body: Record<string, unknown>
): Promise<T> {
  return merPost<T>(`${base(orgId, moduleSlug)}${path}`, body);
}

export async function platformUpdate<T = unknown>(
  orgId: string,
  moduleSlug: string,
  path: string,
  body: Record<string, unknown>,
  method: "PATCH" | "PUT" = "PATCH"
): Promise<T> {
  const url = `${base(orgId, moduleSlug)}${path}`;
  return method === "PUT" ? merPut<T>(url, body) : merPatch<T>(url, body);
}

export async function platformAction<T = unknown>(
  orgId: string,
  moduleSlug: string,
  path: string,
  body: Record<string, unknown> = {}
): Promise<T> {
  return merPost<T>(`${base(orgId, moduleSlug)}${path}`, body);
}

export async function platformDelete(
  orgId: string,
  moduleSlug: string,
  path: string
): Promise<void> {
  await merDelete(`${base(orgId, moduleSlug)}${path}`);
}

/** Vietnamese labels for the status values the platform modules emit. */
export const PLATFORM_STATUS_LABELS: Record<string, string> = {
  draft: "Bản nháp",
  in_review: "Đang duyệt",
  published: "Đã xuất bản",
  archived: "Đã lưu trữ",
  suspended: "Tạm ngưng",
  live: "Đang hoạt động",
  active: "Đang hoạt động",
  inactive: "Ngưng hoạt động",
  pending: "Chờ xử lý",
  approved: "Đã duyệt",
  rejected: "Bị từ chối",
  hidden: "Đã ẩn",
  expired: "Hết hạn",
  assigned: "Đã phân công",
  writing: "Đang viết",
  editing: "Đang biên tập",
  scheduled: "Đã hẹn giờ",
  new: "Mới",
  contacted: "Đã liên hệ",
  qualified: "Đủ điều kiện",
  converted: "Đã chuyển đổi",
  lost: "Không thành công",
  open: "Đang mở",
  resolved: "Đã xử lý",
  running: "Đang chạy",
  completed: "Hoàn tất",
  failed: "Thất bại",
  conflict: "Xung đột",
  upgraded: "Đã nâng cấp",
  installed: "Đã cài đặt",
  enabled: "Đang bật",
  disabled: "Đang tắt",
  core: "Lõi",
  extended: "Mở rộng",
  industry: "Ngành",
  sale: "Bán",
  rent: "Cho thuê",
  breaking: "Tin nóng",
  provisioning: "Đang cấp phát",
  handover: "Bàn giao",
  ready: "Sẵn sàng",
};

export function platformStatusLabel(value: unknown): string {
  if (typeof value === "boolean") return value ? "Có" : "Không";
  const text = String(value ?? "—");
  return PLATFORM_STATUS_LABELS[text] ?? text;
}
