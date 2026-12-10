"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, errText, fmtTime, useOrgId } from "@/components/mer/shared";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
  type CrudBadgeColor,
  type CrudColumn,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
  type CrudFormValues,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { getDefaultOrgId } from "@/lib/mer/auth";
import {
  platformAction,
  platformCreate,
  platformDelete,
  platformList,
  platformStatusLabel,
  platformUpdate,
  type PlatformRow,
} from "@/lib/mer/platform";

// ─────────────────────────────────────────────────────────────────────────────
// Dedicated screens for the MER Platform group (nhóm H), built on the
// shared Velzon CRUD components: KPI cards + status donut from the real
// list data, auto-search newest-first table with pagination, detail
// popup, create/edit modal with inline validation, delete confirm and
// per-row business actions. Each module declares its sections as
// configuration (platform/configs.tsx); no API details are shown.
// ─────────────────────────────────────────────────────────────────────────────

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

export interface PlatformField extends CrudField {
  /** csv → string[] · json → parsed value · number handled by type. */
  kind?: "csv" | "json";
}

export interface PlatformAction {
  label: string;
  icon?: string;
  color?: "danger" | "warning" | "success";
  when?: (row: PlatformRow) => boolean;
  /** Path under the module base, e.g. `/sites/${row.id}/publish`. */
  path?: (row: PlatformRow) => string;
  body?: (row: PlatformRow, values: CrudFormValues) => Record<string, unknown>;
  /** Prompt for these fields before running (modal). */
  fields?: PlatformField[];
  confirm?: string;
  success: string;
}

export interface PlatformHeaderAction {
  label: string;
  icon?: string;
  fields: PlatformField[];
  path: string | ((values: CrudFormValues) => string);
  body?: (values: CrudFormValues) => Record<string, unknown>;
  success: string;
}

export interface PlatformSectionConfig {
  moduleSlug: string;
  moduleTitle: string;
  title: string;
  /** List path under the module base; omit for form-only sections. */
  listPath?: string;
  columns: { key: string; header: string; kind?: "status" | "time" | "money" | "bool" | "count" | "strong" }[];
  rowKey?: (row: PlatformRow) => string;
  /** Field used for KPI breakdown + donut (default "status"). */
  groupBy?: string;
  create?: {
    label: string;
    path: string;
    fields: PlatformField[];
    body?: (values: CrudFormValues) => Record<string, unknown>;
    /** Return a one-time secret to reveal (e.g. a new API key). */
    secretOf?: (result: unknown) => string | null;
    success: string;
  };
  edit?: {
    path: (row: PlatformRow) => string;
    method?: "PATCH" | "PUT";
    fields: PlatformField[];
    body?: (values: CrudFormValues, row: PlatformRow) => Record<string, unknown>;
    success: string;
  };
  remove?: {
    path: (row: PlatformRow) => string;
    label: (row: PlatformRow) => string;
    success: string;
  };
  actions?: PlatformAction[];
  headerActions?: PlatformHeaderAction[];
  /** Form-only section (provision, poster block/unblock…). */
  standalone?: {
    intro: string;
    fields: PlatformField[];
    submitLabel: string;
    path: string | ((values: CrudFormValues) => string);
    body?: (values: CrudFormValues) => Record<string, unknown>;
    success: string;
    secondary?: {
      submitLabel: string;
      path: string | ((values: CrudFormValues) => string);
      success: string;
    };
  };
  emptyHint?: string;
}

const FIELD_LABELS: Record<string, string> = {
  id: "Mã",
  code: "Mã",
  slug: "Mã",
  name: "Tên",
  title: "Tiêu đề",
  status: "Trạng thái",
  description: "Mô tả",
  version: "Phiên bản",
  group: "Nhóm",
  tier: "Cấp độ",
  core: "Module lõi",
  enabled: "Đang bật",
  autoEnabled: "Bật theo phụ thuộc",
  domains: "Tên miền",
  primaryDomain: "Tên miền chính",
  locale: "Ngôn ngữ",
  timezone: "Múi giờ",
  modules: "Module",
  siteId: "Website",
  siteCode: "Mã website",
  typeCode: "Loại nội dung",
  objectType: "Đối tượng",
  objectCode: "Đối tượng",
  key: "Khoá",
  label: "Nhãn",
  type: "Loại",
  required: "Bắt buộc",
  blueprintCode: "Gói website",
  customerName: "Khách hàng",
  contactEmail: "Email liên hệ",
  checklist: "Danh sách bàn giao",
  targetVersion: "Phiên bản đích",
  priceVnd: "Giá",
  province: "Tỉnh / thành",
  district: "Quận / huyện",
  phone: "Số điện thoại",
  email: "Email",
  createdAt: "Ngày tạo",
  updatedAt: "Cập nhật",
  publishedAt: "Ngày xuất bản",
  expiresAt: "Hết hạn",
  lastUsedAt: "Dùng gần nhất",
  revokedAt: "Đã thu hồi",
  prefix: "Tiền tố khoá",
  environment: "Môi trường",
  scopes: "Phạm vi quyền",
  rateLimitPerMinute: "Giới hạn / phút",
  categoryCode: "Danh mục",
  posterId: "Người đăng",
  listingId: "Tin đăng",
  reason: "Lý do",
  priority: "Ưu tiên",
  authorId: "Tác giả",
  editorId: "Biên tập viên",
  dueAt: "Hạn nộp",
  scheduledAt: "Hẹn giờ",
  articleRef: "Bài viết",
  slot: "Vị trí trang chủ",
  items: "Mục",
  fields: "Trường dữ liệu",
  parentCode: "Danh mục cha",
  order: "Thứ tự",
  active: "Đang hoạt động",
  propertyCode: "Bất động sản",
  kind: "Hình thức",
  areaM2: "Diện tích (m²)",
  bedrooms: "Phòng ngủ",
  bathrooms: "Phòng tắm",
  legalStatus: "Pháp lý",
  address: "Địa chỉ",
  developer: "Chủ đầu tư",
  message: "Nội dung",
  rolloutPercent: "Tỷ lệ triển khai (%)",
  defaultEnabled: "Mặc định bật",
  apiVersion: "Phiên bản tương thích",
  hooks: "Điểm mở rộng",
  permissions: "Quyền",
};

const STATUS_COLORS: Record<string, CrudBadgeColor> = {
  published: "success",
  live: "success",
  active: "success",
  approved: "success",
  completed: "success",
  resolved: "success",
  enabled: "success",
  installed: "success",
  upgraded: "success",
  converted: "success",
  draft: "secondary",
  pending: "warning",
  in_review: "warning",
  scheduled: "info",
  assigned: "info",
  writing: "info",
  editing: "info",
  new: "primary",
  contacted: "info",
  qualified: "primary",
  rejected: "danger",
  failed: "danger",
  expired: "danger",
  suspended: "danger",
  conflict: "warning",
  hidden: "secondary",
  archived: "dark",
  disabled: "secondary",
  core: "primary",
};

function cellValue(row: PlatformRow, key: string): unknown {
  if (key.includes(".")) {
    return key
      .split(".")
      .reduce<unknown>(
        (acc, part) =>
          acc && typeof acc === "object"
            ? (acc as PlatformRow)[part]
            : undefined,
        row
      );
  }
  return row[key];
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Có" : "Không";
  if (Array.isArray(value)) {
    if (value.length === 0) return "—";
    return value
      .map(item =>
        item && typeof item === "object"
          ? String(
              (item as PlatformRow).label ??
                (item as PlatformRow).name ??
                (item as PlatformRow).code ??
                JSON.stringify(item)
            )
          : String(item)
      )
      .join(", ");
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function toBody(
  fields: PlatformField[],
  values: CrudFormValues
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = values[field.name];
    if (field.type === "checkbox") {
      body[field.name] = raw === true;
      continue;
    }
    const text = typeof raw === "string" ? raw.trim() : "";
    if (text === "") continue;
    if (field.kind === "csv") {
      body[field.name] = text.split(",").map(s => s.trim()).filter(Boolean);
    } else if (field.kind === "json") {
      body[field.name] = JSON.parse(text);
    } else if (field.type === "number") {
      body[field.name] = Number(text);
    } else if (field.type === "date") {
      body[field.name] = new Date(text).getTime();
    } else {
      body[field.name] = text;
    }
  }
  return body;
}

function initialValues(
  fields: PlatformField[],
  row?: PlatformRow
): CrudFormValues {
  const values: CrudFormValues = {};
  for (const field of fields) {
    const value = row ? cellValue(row, field.name) : undefined;
    if (field.type === "checkbox") {
      values[field.name] = value === true;
    } else if (Array.isArray(value)) {
      values[field.name] = value.join(", ");
    } else if (value && typeof value === "object") {
      values[field.name] = JSON.stringify(value, null, 2);
    } else if (field.type === "date" && typeof value === "number") {
      values[field.name] = new Date(value).toISOString().slice(0, 10);
    } else {
      values[field.name] = value === undefined || value === null ? "" : String(value);
    }
  }
  return values;
}

const jsonField = (label: string) => ({
  validate: (value: string) => {
    if (!value.trim()) return null;
    try {
      JSON.parse(value);
      return null;
    } catch {
      return `${label} chưa đúng định dạng dữ liệu.`;
    }
  },
});

export function platformJsonField(
  name: string,
  label: string,
  extra: Partial<PlatformField> = {}
): PlatformField {
  return {
    name,
    label,
    type: "textarea",
    kind: "json",
    ...jsonField(label),
    ...extra,
  };
}

export default function PlatformCrudView({
  config,
}: {
  config: PlatformSectionConfig;
}) {
  const orgId = useOrgId(getDefaultOrgId);
  const [rows, setRows] = useState<PlatformRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<PlatformRow | null>(null);
  const [formMode, setFormMode] = useState<
    | { kind: "create" }
    | { kind: "edit"; row: PlatformRow }
    | { kind: "action"; action: PlatformAction; row: PlatformRow }
    | { kind: "header"; action: PlatformHeaderAction }
    | null
  >(null);
  const [deleteRow, setDeleteRow] = useState<PlatformRow | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const pageSize = 20;

  const load = useCallback(async () => {
    if (!orgId || !config.listPath) return;
    setLoading(true);
    setError(null);
    try {
      const data = await platformList(orgId, config.moduleSlug, config.listPath);
      const stamp = (row: PlatformRow) =>
        Number(row.createdAt ?? row.updatedAt ?? row.at ?? 0);
      setRows([...data].sort((a, b) => stamp(b) - stamp(a)));
    } catch (e) {
      setError(errText(e, "Không tải được dữ liệu của mục này."));
    } finally {
      setLoading(false);
    }
  }, [orgId, config.listPath, config.moduleSlug]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter(row =>
      JSON.stringify(row).toLowerCase().includes(query)
    );
  }, [rows, search]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const groupBy = config.groupBy ?? "status";
  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const value = cellValue(row, groupBy);
      if (value === undefined || value === null) continue;
      const key = String(value);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows, groupBy]);

  const runAction = async (action: PlatformAction, row: PlatformRow, values: CrudFormValues = {}) => {
    if (!action.path) return;
    await platformAction(
      orgId,
      config.moduleSlug,
      action.path(row),
      action.body ? action.body(row, values) : toBody(action.fields ?? [], values)
    );
    notifySuccess(action.success);
    await load();
  };

  const columns: CrudColumn<PlatformRow>[] = [
    ...config.columns.map(col => ({
      key: col.key,
      header: col.header,
      render: (row: PlatformRow) => {
        const value = cellValue(row, col.key);
        if (col.kind === "status") {
          if (value === undefined || value === null) return "—";
          return (
            <StatusBadge color={STATUS_COLORS[String(value)] ?? "secondary"}>
              {platformStatusLabel(value)}
            </StatusBadge>
          );
        }
        if (col.kind === "time") return fmtTime(Number(value) || null);
        if (col.kind === "money") {
          return typeof value === "number"
            ? `${value.toLocaleString("vi-VN")} ₫`
            : "—";
        }
        if (col.kind === "count") {
          return Array.isArray(value) ? value.length : "—";
        }
        if (col.kind === "strong") {
          return <span className="fw-medium">{displayValue(value)}</span>;
        }
        return displayValue(value);
      },
    })),
    {
      key: "__actions",
      header: "",
      render: (row: PlatformRow) => (
        <CrudRowActions
          actions={[
            {
              label: "Xem chi tiết",
              icon: "ri-eye-line",
              onClick: () => setDetail(row),
            },
            ...(config.edit
              ? [
                  {
                    label: "Chỉnh sửa",
                    icon: "ri-pencil-line",
                    onClick: () => setFormMode({ kind: "edit", row }),
                  },
                ]
              : []),
            ...(config.actions ?? [])
              .filter(action => !action.when || action.when(row))
              .map(action => ({
                label: action.label,
                icon: action.icon ?? "ri-play-line",
                color: action.color,
                onClick: () => {
                  if (action.fields?.length) {
                    setFormMode({ kind: "action", action, row });
                  } else if (
                    !action.confirm ||
                    window.confirm(action.confirm)
                  ) {
                    void runAction(action, row).catch(e =>
                      notifyError(e, "Không thực hiện được thao tác này.")
                    );
                  }
                },
              })),
            ...(config.remove
              ? [
                  {
                    label: "Xóa",
                    icon: "ri-delete-bin-line",
                    color: "danger" as const,
                    onClick: () => setDeleteRow(row),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  const activeForm = (() => {
    if (!formMode) return null;
    if (formMode.kind === "create" && config.create) {
      return {
        title: config.create.label,
        fields: config.create.fields,
        initial: initialValues(config.create.fields),
        submit: async (values: CrudFormValues) => {
          const result = await platformCreate(
            orgId,
            config.moduleSlug,
            config.create!.path,
            config.create!.body
              ? config.create!.body(values)
              : toBody(config.create!.fields, values)
          );
          const revealed = config.create!.secretOf?.(result);
          if (revealed) setSecret(revealed);
          notifySuccess(config.create!.success);
          await load();
        },
      };
    }
    if (formMode.kind === "edit" && config.edit) {
      return {
        title: "Chỉnh sửa",
        fields: config.edit.fields,
        initial: initialValues(config.edit.fields, formMode.row),
        submit: async (values: CrudFormValues) => {
          await platformUpdate(
            orgId,
            config.moduleSlug,
            config.edit!.path(formMode.row),
            config.edit!.body
              ? config.edit!.body(values, formMode.row)
              : toBody(config.edit!.fields, values),
            config.edit!.method ?? "PATCH"
          );
          notifySuccess(config.edit!.success);
          await load();
        },
      };
    }
    if (formMode.kind === "action") {
      return {
        title: formMode.action.label,
        fields: formMode.action.fields ?? [],
        initial: initialValues(formMode.action.fields ?? [], formMode.row),
        submit: async (values: CrudFormValues) => {
          await runAction(formMode.action, formMode.row, values);
        },
      };
    }
    if (formMode.kind === "header") {
      return {
        title: formMode.action.label,
        fields: formMode.action.fields,
        initial: initialValues(formMode.action.fields),
        submit: async (values: CrudFormValues) => {
          await platformAction(
            orgId,
            config.moduleSlug,
            typeof formMode.action.path === "function"
              ? formMode.action.path(values)
              : formMode.action.path,
            formMode.action.body
              ? formMode.action.body(values)
              : toBody(formMode.action.fields, values)
          );
          notifySuccess(formMode.action.success);
          await load();
        },
      };
    }
    return null;
  })();

  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={config.title} pageTitle={config.moduleTitle} />
        <CrudToastContainer />
        <ErrorNotice error={error} />

        {config.listPath && (
          <Row>
            <Col xl={groups.length > 1 ? 8 : 12}>
              <Row>
                <Col sm={6} lg={3}>
                  <Card className="card-animate">
                    <CardBody>
                      <p className="text-uppercase fw-medium text-muted text-truncate fs-13 mb-2">
                        Tổng số
                      </p>
                      <h4 className="fs-22 fw-semibold ff-secondary mb-0">
                        {rows.length.toLocaleString("vi-VN")}
                      </h4>
                    </CardBody>
                  </Card>
                </Col>
                {groups.slice(0, 3).map(([key, count]) => (
                  <Col sm={6} lg={3} key={key}>
                    <Card className="card-animate">
                      <CardBody>
                        <p className="text-uppercase fw-medium text-muted text-truncate fs-13 mb-2">
                          {platformStatusLabel(key)}
                        </p>
                        <h4 className="fs-22 fw-semibold ff-secondary mb-0">
                          {count.toLocaleString("vi-VN")}
                        </h4>
                      </CardBody>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Col>
            {groups.length > 1 && rows.length > 0 && (
              <Col xl={4}>
                <Card>
                  <CardBody>
                    <h5 className="card-title mb-0">Phân bố theo trạng thái</h5>
                    <ReactApexChart
                      type="donut"
                      height={190}
                      series={groups.map(([, count]) => count)}
                      options={{
                        labels: groups.map(([key]) =>
                          platformStatusLabel(key)
                        ),
                        legend: { position: "bottom" },
                        dataLabels: { enabled: false },
                        colors: [
                          "#405189",
                          "#0ab39c",
                          "#f7b84b",
                          "#f06548",
                          "#299cdb",
                          "#878a99",
                        ],
                      }}
                    />
                  </CardBody>
                </Card>
              </Col>
            )}
          </Row>
        )}

        {config.standalone ? (
          <Row>
            <Col lg={8}>
              <Card>
                <CardBody>
                  <h5 className="card-title">{config.title}</h5>
                  <p className="text-muted fs-13">{config.standalone.intro}</p>
                  <Button
                    color="primary"
                    onClick={() =>
                      setFormMode({
                        kind: "header",
                        action: {
                          label: config.standalone!.submitLabel,
                          fields: config.standalone!.fields,
                          path: config.standalone!.path,
                          body: config.standalone!.body,
                          success: config.standalone!.success,
                        },
                      })
                    }
                  >
                    <i className="ri-add-line align-bottom me-1"></i>
                    {config.standalone.submitLabel}
                  </Button>
                  {config.standalone.secondary && (
                    <Button
                      color="light"
                      className="ms-2"
                      onClick={() =>
                        setFormMode({
                          kind: "header",
                          action: {
                            label: config.standalone!.secondary!.submitLabel,
                            fields: config.standalone!.fields,
                            path: config.standalone!.secondary!.path,
                            body: config.standalone!.body,
                            success: config.standalone!.secondary!.success,
                          },
                        })
                      }
                    >
                      {config.standalone.secondary.submitLabel}
                    </Button>
                  )}
                </CardBody>
              </Card>
            </Col>
          </Row>
        ) : (
          <CrudDataTable
            title={config.title}
            columns={columns}
            rows={pageRows}
            rowKey={row =>
              config.rowKey
                ? config.rowKey(row)
                : String(row.id ?? row.code ?? row.slug ?? row.key ?? JSON.stringify(row))
            }
            loading={loading}
            total={filtered.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            searchValue={search}
            onSearchChange={value => {
              setSearch(value);
              setPage(1);
            }}
            searchPlaceholder={`Tìm ${config.title.toLowerCase()}…`}
            onAdd={
              config.create ? () => setFormMode({ kind: "create" }) : undefined
            }
            addLabel={config.create?.label}
            toolbar={
              <>
                {(config.headerActions ?? []).map(action => (
                  <Button
                    key={action.label}
                    color="light"
                    onClick={() => setFormMode({ kind: "header", action })}
                  >
                    <i className={`${action.icon ?? "ri-settings-3-line"} align-bottom me-1`}></i>
                    {action.label}
                  </Button>
                ))}
                <Button color="light" disabled={loading} onClick={() => void load()}>
                  <i className="ri-refresh-line align-bottom me-1"></i>
                  Tải lại
                </Button>
              </>
            }
            emptyTitle="Chưa có dữ liệu"
            emptyHint={config.emptyHint}
            onRowClick={setDetail}
          />
        )}

        {activeForm && (
          <CrudFormModal
            isOpen
            title={activeForm.title}
            fields={activeForm.fields}
            initialValues={activeForm.initial}
            onClose={() => setFormMode(null)}
            onSubmit={async values => {
              await activeForm.submit(values);
              setFormMode(null);
            }}
          />
        )}

        {deleteRow && config.remove && (
          <DeleteConfirmModal
            isOpen
            message={`Bạn chắc chắn muốn xóa ${config.remove.label(deleteRow)}?`}
            onClose={() => setDeleteRow(null)}
            onConfirm={async () => {
              await platformDelete(
                orgId,
                config.moduleSlug,
                config.remove!.path(deleteRow)
              );
              notifySuccess(config.remove!.success);
              await load();
            }}
          />
        )}

        <Modal isOpen={!!detail} toggle={() => setDetail(null)} size="lg" centered>
          <ModalHeader toggle={() => setDetail(null)}>
            Chi tiết {config.title.toLowerCase()}
          </ModalHeader>
          <ModalBody>
            {detail && (
              <Table className="align-middle mb-0" responsive>
                <tbody>
                  {Object.entries(detail)
                    .filter(
                      ([key, value]) =>
                        !["tenantId", "keyHash", "id"].includes(key) &&
                        !(
                          typeof value === "string" &&
                          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                            value
                          )
                        )
                    )
                    .map(([key, value]) => (
                      <tr key={key}>
                        <th style={{ width: 220 }}>
                          {FIELD_LABELS[key] ?? key}
                        </th>
                        <td>
                          {key === "checklist" && Array.isArray(value) ? (
                            <ul className="list-unstyled mb-0">
                              {value.map((item, i) => {
                                const entry = item as PlatformRow;
                                return (
                                  <li key={i} className="py-1">
                                    <i
                                      className={
                                        entry.done
                                          ? "ri-checkbox-circle-fill text-success me-2"
                                          : "ri-checkbox-blank-circle-line text-muted me-2"
                                      }
                                    ></i>
                                    {String(entry.label ?? entry.key ?? "")}
                                  </li>
                                );
                              })}
                            </ul>
                          ) : key.endsWith("At") && typeof value === "number" ? (
                            fmtTime(value)
                          ) : key === "status" ? (
                            platformStatusLabel(value)
                          ) : (
                            displayValue(value)
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </Table>
            )}
          </ModalBody>
          <ModalFooter>
            <Button color="light" onClick={() => setDetail(null)}>
              Đóng
            </Button>
          </ModalFooter>
        </Modal>

        <Modal isOpen={!!secret} toggle={() => setSecret(null)} centered>
          <ModalHeader toggle={() => setSecret(null)}>
            Khoá truy cập mới
          </ModalHeader>
          <ModalBody>
            <Alert color="warning" className="py-2">
              Khoá này chỉ hiển thị một lần duy nhất. Hãy sao chép và lưu ở
              nơi an toàn ngay bây giờ.
            </Alert>
            <div className="d-flex gap-2">
              <code className="flex-grow-1 p-2 bg-light rounded text-break">
                {secret}
              </code>
              <Button
                color="primary"
                onClick={() => {
                  if (secret) void navigator.clipboard?.writeText(secret);
                  notifySuccess("Đã sao chép khoá truy cập.");
                }}
              >
                Sao chép
              </Button>
            </div>
          </ModalBody>
          <ModalFooter>
            <Button color="light" onClick={() => setSecret(null)}>
              Đã lưu, đóng lại
            </Button>
          </ModalFooter>
        </Modal>
      </div>
    </div>
  );
}
