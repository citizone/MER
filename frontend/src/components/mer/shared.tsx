"use client";

import React, { useState } from "react";
import { Alert, Button, ButtonGroup } from "reactstrap";
import { userFacingErrorText, type PageResult } from "@/lib/mer/api";

// ─────────────────────────────────────────────────────────────────────────────
// Shared building blocks for the module screen waves (Phase 2+), in the
// same shape as the reference module's local helpers
// (src/components/mer/inventory/InventorySection.tsx): error notice, vi-VN formatting and a minimal pager for ARCH-03
// PaginatedResult lists.
// ─────────────────────────────────────────────────────────────────────────────

export const fmtTime = (ms?: number | null): string =>
  ms ? new Date(ms).toLocaleString("vi-VN", { hour12: false }) : "—";

export const fmtVnd = (value?: number | null): string =>
  value === undefined || value === null
    ? "—"
    : `${value.toLocaleString("vi-VN")} ₫`;

export const fmtNum = (value?: number | null): string =>
  value === undefined || value === null
    ? "—"
    : value.toLocaleString("vi-VN");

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

export function errText(
  e: unknown,
  fallback: string = "Đã xảy ra lỗi, vui lòng thử lại."
): string {
  return userFacingErrorText(e, fallback);
}

export function Pager<T>({
  page,
  onChange,
}: {
  page: PageResult<T> | null;
  onChange: (page: number) => void;
}) {
  if (!page || page.total === 0) return null;
  const totalPages = page.totalPages ?? 1;
  return (
    <div className="d-flex align-items-center justify-content-between mt-3">
      <span className="text-muted fs-13">
        Tổng {page.total} bản ghi · trang {page.page}/{totalPages}
      </span>
      <ButtonGroup size="sm">
        <Button
          color="light"
          disabled={page.page <= 1}
          onClick={() => onChange(page.page - 1)}
        >
          Trước
        </Button>
        <Button
          color="light"
          disabled={page.page >= totalPages}
          onClick={() => onChange(page.page + 1)}
        >
          Sau
        </Button>
      </ButtonGroup>
    </div>
  );
}
