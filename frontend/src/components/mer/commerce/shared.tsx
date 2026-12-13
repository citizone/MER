"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button, Card, CardBody, Col, Input, Row, Spinner } from "reactstrap";
import { useTranslation } from "react-i18next";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  SuccessNotice,
  WriteButton,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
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
  ChartCard,
  KpiStatCard,
  ProgressList,
} from "@/components/mer/shared/dashboard/kit";
import { getDefaultOrgId } from "@/lib/mer/auth";
import { matchesSearch } from "@/lib/mer/text";
import {
  commerceCreate,
  commerceDelete,
  commerceUpdate,
  type CommerceCrudModule,
} from "@/lib/mer/commerce";

// ─────────────────────────────────────────────────────────────────────────────
// Shared commerce admin building blocks on the Velzon template patterns:
// page shell with breadcrumb, KPI dashboard from the module dashboard
// endpoint, status badges, and a config-driven CRUD screen (list with
// accent-insensitive auto-search, create/edit modal with inline
// validation, delete confirm) reused by shipping/tax, promotions and
// reviews instead of seven hand-written copies.
// ─────────────────────────────────────────────────────────────────────────────

export { fmtNum, fmtTime, fmtVnd };

export function useCommerceOrgId(): string {
  return useOrgId(getDefaultOrgId);
}

export function CommercePage({
  moduleTitleKey,
  titleKey,
  error,
  success,
  children,
}: {
  moduleTitleKey: string;
  titleKey: string;
  error?: string | null;
  success?: string | null;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={t(titleKey)} pageTitle={t(moduleTitleKey)} />
        <ErrorNotice error={error ?? null} />
        <SuccessNotice message={success ?? null} />
        {children}
      </div>
    </div>
  );
}

const STATUS_COLORS: Record<string, CrudBadgeColor> = {
  active: "success",
  approved: "success",
  confirmed: "info",
  processing: "primary",
  shipped: "info",
  delivered: "success",
  paid: "success",
  succeeded: "success",
  placed: "success",
  converted: "success",
  pending: "warning",
  open: "info",
  abandoned: "warning",
  "partially-paid": "warning",
  cancelled: "danger",
  rejected: "danger",
  failed: "danger",
  expired: "secondary",
  merged: "secondary",
  returned: "warning",
  refunded: "dark",
};

/** Localized status badge; labelKeyPrefix + status value. */
export function CommerceStatusBadge({
  status,
  labelKeyPrefix,
}: {
  status: string;
  labelKeyPrefix: string;
}) {
  const { t } = useTranslation();
  return (
    <StatusBadge color={STATUS_COLORS[status] ?? "secondary"}>
      {t(`${labelKeyPrefix}.${status}`, { defaultValue: status })}
    </StatusBadge>
  );
}

export function PaymentMethodLabel({ method }: { method?: string }) {
  const { t } = useTranslation();
  if (!method) return <>—</>;
  return <>{t(`mer.commerce.method.${method}`, { defaultValue: method })}</>;
}

export interface KpiSpec {
  icon: string;
  color: string;
  labelKey: string;
  value: string;
  href?: string;
}

/** KPI row + optional donut/progress breakdown from real dashboard data. */
export function CommerceDashboard({
  kpis,
  breakdownTitleKey,
  breakdown,
  breakdownLabelKeyPrefix,
  loading,
}: {
  kpis: KpiSpec[];
  breakdownTitleKey?: string;
  breakdown?: Record<string, number>;
  breakdownLabelKeyPrefix?: string;
  loading?: boolean;
}) {
  const { t } = useTranslation();
  if (loading) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <Spinner color="primary" />
        </CardBody>
      </Card>
    );
  }
  const entries = breakdown
    ? Object.entries(breakdown).filter(([, count]) => count > 0)
    : [];
  const labelOf = (key: string) =>
    breakdownLabelKeyPrefix
      ? t(`${breakdownLabelKeyPrefix}.${key}`, { defaultValue: key })
      : key;
  return (
    <React.Fragment>
      <Row className="g-3 mb-3">
        {kpis.map(kpi => (
          <Col key={kpi.labelKey} xl={3} md={6} sm={6} className="d-flex">
            <KpiStatCard
              icon={kpi.icon}
              color={kpi.color}
              label={t(kpi.labelKey)}
              value={kpi.value}
              href={kpi.href}
            />
          </Col>
        ))}
      </Row>
      {breakdownTitleKey && (
        <Row className="g-3">
          <Col xl={7} className="d-flex">
            <ChartCard
              title={t(breakdownTitleKey)}
              kind="donut"
              categories={entries.map(([key]) => labelOf(key))}
              series={[
                {
                  name: t(breakdownTitleKey),
                  data: entries.map(([, count]) => count),
                },
              ]}
              emptyText={t("mer.commerce.dashboardEmpty")}
            />
          </Col>
          <Col xl={5} className="d-flex">
            <ProgressList
              title={t(breakdownTitleKey)}
              items={entries.map(([key, count]) => ({
                label: labelOf(key),
                count,
              }))}
              emptyText={t("mer.commerce.dashboardEmpty")}
            />
          </Col>
        </Row>
      )}
    </React.Fragment>
  );
}

/** Load a module dashboard payload once per org. */
export function useDashboard<T>(load: (orgId: string) => Promise<T>) {
  const orgId = useCommerceOrgId();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const reload = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      setData(await load(orgId));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
    // load is a stable module-level API function per screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { orgId, data, error, loading, reload };
}

/** Status filter select for list toolbars. */
export function StatusFilter({
  value,
  options,
  labelKeyPrefix,
  onChange,
}: {
  value: string;
  options: readonly string[];
  labelKeyPrefix: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Input
      type="select"
      className="form-select"
      style={{ width: 190 }}
      aria-label={t("mer.commerce.status")}
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      <option value="">{t("mer.commerce.all")}</option>
      {options.map(option => (
        <option key={option} value={option}>
          {t(`${labelKeyPrefix}.${option}`, { defaultValue: option })}
        </option>
      ))}
    </Input>
  );
}

export function ReloadButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button color="light" onClick={onClick}>
      <i className="ri-refresh-line align-bottom me-1"></i>
      {t("mer.commerce.reload")}
    </Button>
  );
}

// ── Config-driven CRUD (zones/methods/tax, coupons/promotions/flash) ────────

export interface CommerceCrudConfig<T extends { id: string }> {
  module: CommerceCrudModule;
  resource: string;
  permission: string;
  titleKey: string;
  addLabelKey: string;
  columns: CrudColumn<T>[];
  fields: CrudField[];
  /** Searchable text of a row for accent-insensitive auto-search. */
  searchText: (row: T) => string;
  rowLabel: (row: T) => string;
  initialValues: (row: T | null) => CrudFormValues;
  toBody: (values: CrudFormValues, row: T | null) => Record<string, unknown>;
  load: (orgId: string) => Promise<T[]>;
  /** Extra row actions (moderate, reply…) rendered before edit/delete. */
  extraActions?: (
    row: T,
    reload: () => Promise<void>
  ) => { label: string; icon?: string; onClick: () => void }[];
  onRowClick?: (row: T) => void;
  /** Hide create/edit/delete (read-only resource screens). */
  readOnly?: boolean;
}

export function CommerceCrudView<T extends { id: string }>({
  config,
}: {
  config: CommerceCrudConfig<T>;
}) {
  const { t } = useTranslation();
  const orgId = useCommerceOrgId();
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formRow, setFormRow] = useState<T | null | undefined>(undefined);
  const [deleteRow, setDeleteRow] = useState<T | null>(null);

  const reload = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await config.load(orgId);
      // Newest first, per admin principles.
      const sorted = [...data].sort(
        (a, b) =>
          Number((b as { createdAt?: number }).createdAt ?? 0) -
          Number((a as { createdAt?: number }).createdAt ?? 0)
      );
      setRows(sorted);
    } catch (e) {
      setError(errText(e, t("mer.commerce.loadFailed")));
    } finally {
      setLoading(false);
    }
    // config is rebuilt per render from locale; orgId drives reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const visible = search.trim()
    ? rows.filter(row => matchesSearch(search, config.searchText(row)))
    : rows;

  const columns: CrudColumn<T>[] = [
    ...config.columns,
    {
      key: "__actions",
      header: "",
      render: (row: T) => (
        <CrudRowActions
          actions={[
            ...(config.extraActions?.(row, reload) ?? []),
            ...(config.readOnly
              ? []
              : [
                  {
                    label: t("mer.commerce.edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => setFormRow(row),
                  },
                  {
                    label: t("mer.commerce.delete"),
                    icon: "ri-delete-bin-fill",
                    color: "danger" as const,
                    onClick: () => setDeleteRow(row),
                  },
                ]),
          ]}
        />
      ),
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <CrudDataTable
        title={t(config.titleKey)}
        columns={columns}
        rows={visible}
        rowKey={row => row.id}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.commerce.searchPlaceholder")}
        onAdd={config.readOnly ? undefined : () => setFormRow(null)}
        addLabel={t(config.addLabelKey)}
        toolbar={<ReloadButton onClick={() => void reload()} />}
        emptyTitle={t("mer.commerce.noData")}
        onRowClick={config.onRowClick}
      />
      <CrudFormModal
        isOpen={formRow !== undefined}
        title={t(formRow ? "mer.commerce.edit" : config.addLabelKey)}
        fields={config.fields}
        initialValues={config.initialValues(formRow ?? null)}
        size="lg"
        onClose={() => setFormRow(undefined)}
        onSubmit={async values => {
          const body = config.toBody(values, formRow ?? null);
          if (formRow) {
            await commerceUpdate(
              orgId,
              config.module,
              config.resource,
              formRow.id,
              body
            );
          } else {
            await commerceCreate(orgId, config.module, config.resource, body);
          }
          setSuccess(t("mer.commerce.saved"));
          await reload();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleteRow !== null}
        message={t("mer.commerce.deleteConfirm", {
          name: deleteRow ? config.rowLabel(deleteRow) : "",
        })}
        onClose={() => setDeleteRow(null)}
        onConfirm={async () => {
          if (!deleteRow) return;
          await commerceDelete(
            orgId,
            config.module,
            config.resource,
            deleteRow.id
          );
          setSuccess(t("mer.commerce.deleted"));
          await reload();
        }}
      />
    </React.Fragment>
  );
}

/** Write-gated action button for detail screens. */
export function CommerceWriteButton({
  permission,
  ...props
}: React.ComponentProps<typeof Button> & { permission: string }) {
  return <WriteButton permission={permission} {...props} />;
}

// Form value helpers shared by CRUD configs.
export const numOrNull = (value: string | boolean | undefined) =>
  typeof value === "string" && value.trim() !== "" ? Number(value) : null;

export const numOrZero = (value: string | boolean | undefined) =>
  typeof value === "string" && value.trim() !== "" ? Number(value) : 0;

export const textOrNull = (value: string | boolean | undefined) =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

/** Epoch ms <-> yyyy-mm-dd for the shared date field. */
export const msToDate = (ms: number | null | undefined): string =>
  ms ? new Date(ms).toISOString().slice(0, 10) : "";

export const dateToMs = (value: string | boolean | undefined) =>
  typeof value === "string" && value
    ? new Date(`${value}T00:00:00`).getTime()
    : null;
