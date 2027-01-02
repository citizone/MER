"use client";

import React, { useState } from "react";
import { Alert, Button, ButtonGroup } from "reactstrap";
import { userFacingErrorText, type PageResult } from "@/lib/mer/api";
import i18n from "i18next";
import { useTranslation } from "react-i18next";
import { canWrite, isReadOnlySession } from "@/lib/mer/permissions";
import { formatDecimalTrim, formatVndAmount } from "@/lib/mer/money";

// ─────────────────────────────────────────────────────────────────────────────
// Shared building blocks for the module screen waves (Phase 2+), in the
// same shape as the reference module's local helpers
// (src/components/mer/inventory/InventorySection.tsx): error notice, vi-VN formatting and a minimal pager for ARCH-03
// PaginatedResult lists.
// ─────────────────────────────────────────────────────────────────────────────

export const numberLocale = (): string =>
  i18n.language?.startsWith("en") ? "en-US" : "vi-VN";

export const fmtTime = (ms?: number | null): string =>
  ms ? new Date(ms).toLocaleString(numberLocale(), { hour12: false }) : "—";

export const fmtVnd = (value?: number | null): string =>
  value === undefined || value === null
    ? "—"
    : formatVndAmount(value, numberLocale());

export const fmtNum = (value?: number | null): string =>
  value === undefined || value === null
    ? "—"
    : formatDecimalTrim(value, numberLocale());

export function useOrgId(getter: () => string): string {
  const [orgId] = useState<string>(() => getter());
  return orgId;
}

export function ErrorNotice({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Alert color="danger" className="py-2">
      {error}
    </Alert>
  );
}

/**
 * Error scoped to one related panel of a detail/edit page. A failed
 * related module must never become a page-wide banner: the primary
 * record stays visible and editable, only this panel shows the
 * failure with its own retry.
 */
export function PanelErrorNotice({
  error,
  onRetry,
}: {
  error: string | null;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <Alert color="warning" className="py-2">
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <span className="flex-grow-1 fs-13">
          <strong>{t("mer.shared.panelLoadFailed")}</strong> {error}
        </span>
        {onRetry && (
          <Button size="sm" color="light" onClick={onRetry}>
            <i className="ri-refresh-line align-bottom me-1" aria-hidden="true" />
            {t("mer.common.retry")}
          </Button>
        )}
      </div>
    </Alert>
  );
}

export function SuccessNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Alert color="success" className="py-2">
      {message}
    </Alert>
  );
}

export function errText(e: unknown, fallback?: string): string {
  return userFacingErrorText(e, fallback);
}

export function Pager<T>({
  page,
  onChange,
}: {
  page: PageResult<T> | null;
  onChange: (page: number) => void;
}) {
  const { t } = useTranslation();
  if (!page || page.total === 0) return null;
  const totalPages = page.totalPages ?? 1;
  return (
    <div className="d-flex align-items-center justify-content-between mt-3">
      <span className="text-muted fs-13">
        {t("mer.common.pagerSummary", {
          total: page.total,
          page: page.page,
          totalPages,
        })}
      </span>
      <ButtonGroup size="sm">
        <Button
          color="light"
          disabled={page.page <= 1}
          onClick={() => onChange(page.page - 1)}
        >
          {t("mer.common.previous")}
        </Button>
        <Button
          color="light"
          disabled={page.page >= totalPages}
          onClick={() => onChange(page.page + 1)}
        >
          {t("mer.common.next")}
        </Button>
      </ButtonGroup>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Reform B write gating for shared screens: a viewer/demo session
// sees write buttons disabled with the bilingual permission tooltip
// instead of clicking into a 403. Super admin and staff with the
// permission are unaffected; the API guard stays the authority.
// ─────────────────────────────────────────────────────────────────────────────

export function useCanWrite(permission?: string): boolean {
  const [allowed] = useState<boolean>(() => canWrite(permission));
  return allowed;
}

export function WriteButton({
  permission,
  disabled,
  title,
  ...props
}: React.ComponentProps<typeof Button> & { permission?: string }) {
  const { t } = useTranslation();
  const allowed = useCanWrite(permission);
  return (
    <Button
      {...props}
      disabled={disabled || !allowed}
      title={!allowed ? t("mer.permission.noPermission") : title}
      aria-disabled={disabled || !allowed}
    />
  );
}

/** Shell banner shown to viewer/demo sessions on every admin screen. */
export function ReadOnlyBanner() {
  const { t } = useTranslation();
  const [readOnly] = useState<boolean>(() => isReadOnlySession());
  if (!readOnly) return null;
  return (
    <Alert color="warning" className="py-2 mb-3" role="status">
      <i className="ri-eye-line me-2" aria-hidden="true" />
      <strong>{t("mer.permission.viewerBadge")}.</strong>{" "}
      {t("mer.permission.readOnlyBanner")}
    </Alert>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CATALOG-FIX-2012 cross-links: every admin record links to its
// neighbours (product -> inventory/orders/SEO/reviews/web, taxonomy ->
// products, inbox -> lead/classified, ...) instead of dead ends.
// ─────────────────────────────────────────────────────────────────────────────

export interface RelatedAction {
  label: string;
  href: string;
  icon?: string;
  external?: boolean;
}

export function RelatedActions({ actions }: { actions: RelatedAction[] }) {
  const { t } = useTranslation();
  if (actions.length === 0) return null;
  return (
    <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
      <span className="text-muted fs-12 fw-medium">
        {t("mer.shared.related")}
      </span>
      {actions.map(action => (
        <a
          key={`${action.href}-${action.label}`}
          href={action.href}
          className="btn btn-sm btn-light"
          {...(action.external
            ? { target: "_blank", rel: "noreferrer" }
            : {})}
        >
          {action.icon && <i className={`${action.icon} me-1`} aria-hidden="true" />}
          {action.label}
        </a>
      ))}
    </div>
  );
}

/** Org/site context header so taxonomy errors are diagnosable. */
export function OrgSiteHeader({
  orgId,
  siteKey = "mercms",
}: {
  orgId?: string | null;
  siteKey?: string;
}) {
  const { t } = useTranslation();
  return (
    <p className="text-muted fs-12 mb-2">
      {t("mer.shared.orgSiteContext", {
        orgId: orgId ? `${orgId.slice(0, 8)}…` : "—",
        siteKey,
      })}
    </p>
  );
}

/** Taxonomy load failure: reason (permission/org) + retry, never empty. */
export function TaxonomyErrorAlert({
  error,
  orgId,
  onRetry,
}: {
  error: string | null;
  orgId?: string | null;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <Alert color="danger" className="py-2">
      <div className="fw-medium">{t("mer.catalog.taxonomyLoadFailed")}</div>
      <div className="fs-13">{error}</div>
      <div className="fs-12 text-muted">
        {t("mer.catalog.taxonomyLoadHint", {
          orgId: orgId ? `${orgId.slice(0, 8)}…` : "—",
        })}
      </div>
      <Button size="sm" color="light" className="mt-2" onClick={onRetry}>
        <i className="ri-refresh-line me-1" aria-hidden="true" />
        {t("mer.common.retry")}
      </Button>
    </Alert>
  );
}
