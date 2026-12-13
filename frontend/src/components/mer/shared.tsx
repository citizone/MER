"use client";

import React, { useState } from "react";
import { Alert, Button, ButtonGroup } from "reactstrap";
import { userFacingErrorText, type PageResult } from "@/lib/mer/api";
import i18n from "i18next";
import { useTranslation } from "react-i18next";
import { canWrite, isReadOnlySession } from "@/lib/mer/permissions";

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
    : `${value.toLocaleString(numberLocale())} ₫`;

export const fmtNum = (value?: number | null): string =>
  value === undefined || value === null
    ? "—"
    : value.toLocaleString(numberLocale());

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
