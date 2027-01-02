"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, errText, useOrgId } from "@/components/mer/shared";
import { kindLabelKey } from "@/components/mer/ModulePlaceholder";
import i18n from "i18next";
import { useTranslation } from "react-i18next";
import type { ModuleMenu, ModuleSubmenu } from "@/config/module-menus";
import { readableGenericEndpoint } from "@/config/section-coverage";
import { merGet } from "@/lib/mer/api";
import { getDefaultOrgId } from "@/lib/mer/auth";
import {
  auditActionLabel,
  enumLabel,
  fieldLabel,
  localizeHistorySummary,
  localizeRecordText,
  localizeSystemName,
  normalizeLegacySystemText,
  type SystemNamedRecord,
  type TranslateFn,
} from "@/lib/mer/systemLabels";
import { formatDecimalTrim } from "@/lib/mer/money";

// ─────────────────────────────────────────────────────────────────────────────
// Generic real-data screen for declared submenus whose dedicated view has
// not landed yet (see src/config/section-coverage.ts). Before this, those
// routes rendered only the breadcrumb — a blank page body. This view never
// fakes data: when the submenu declares a parameter-free GET endpoint it
// calls it with the signed-in org and renders the real rows. API details
// are never shown in the admin UI (Swagger is the dev surface).
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET endpoint callable with only the org id substituted, selected by
 * the shared registry (section-coverage): query-required, portal and
 * public endpoints are never called from the admin generic view.
 */
function readableEndpoint(submenu: ModuleSubmenu) {
  return readableGenericEndpoint(submenu.id, submenu.endpoints);
}

/** Columns that are technical identifiers, never business data. */
const HIDDEN_COLUMNS: ReadonlySet<string> = new Set([
  "id",
  "tenantId",
  "orgId",
  "organisationId",
  "organizationId",
  "createdBy",
  "updatedBy",
  "correlationId",
  "hash",
  "prevHash",
  "deeplink",
  "apiBase",
]);

const isHiddenColumn = (column: string): boolean =>
  HIDDEN_COLUMNS.has(column) ||
  /(Id|ID|Key|Params|Uuid|UUID)$/.test(column);

const ENUM_COLUMNS: ReadonlySet<string> = new Set([
  "status",
  "type",
  "kind",
  "category",
  "channel",
  "source",
  "severity",
  "metric",
  "role",
  "tier",
  "scope",
  "mode",
  "state",
  "frequency",
  "environment",
  "direction",
  "basis",
]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cellText(
  t: TranslateFn,
  column: string,
  value: unknown,
  row?: Record<string, unknown>
): string {
  // System-composed text (message/title/detail/… with a sibling
  // <field>Key on the same row) renders through its locale template,
  // including enum sibling keys ({{field}}, {{status}}, …).
  if (row && column === "summary") return localizeHistorySummary(t, row);
  if (column === "action" && typeof value === "string" && value) {
    return auditActionLabel(t, value);
  }
  if (column === "actorId") {
    return value ? t("mer.audit.systemUser") : t("mer.audit.system");
  }
  if (row && typeof value === "string" && typeof row[`${column}Key`] === "string") {
    return localizeRecordText(t, row, column);
  }
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean")
    return t(value ? "mer.common.yes" : "mer.common.no");
  if (typeof value === "number") {
    if (column.endsWith("At") && value > 1_000_000_000_000)
      return new Date(value).toLocaleString(
        i18n.language?.startsWith("en") ? "en-US" : "vi-VN",
        { hour12: false }
      );
    return formatDecimalTrim(
      value,
      i18n.language?.startsWith("en") ? "en-US" : "vi-VN"
    );
  }
  if (typeof value === "string") {
    if (UUID_PATTERN.test(value)) return "—";
    if (ENUM_COLUMNS.has(column)) return enumLabel(t, value);
    return normalizeLegacySystemText(t, value);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return "—";
    return value
      .map(item =>
        item && typeof item === "object" && !Array.isArray(item)
          ? // Blocker/check items ({ text, key, params } or
            // { label, labelKey, detail, detailKey, … }) render
            // localised instead of verbatim.
            localizeRecordText(t, item as Record<string, unknown>, "text") ||
            localizeRecordText(t, item as Record<string, unknown>, "label") ||
            localizeRecordText(t, item as Record<string, unknown>, "message") ||
            localizeRecordText(t, item as Record<string, unknown>, "title") ||
            cellText(t, column, item)
          : cellText(t, column, item)
      )
      .filter(item => item !== "—")
      .join(", ") || "—";
  }
  if (typeof value === "object") {
    const named = localizeSystemName(t, value as SystemNamedRecord);
    if (named) return named;
    const record = value as Record<string, unknown>;
    const code = record.code ?? record.sku ?? record.number;
    return typeof code === "string" && !UUID_PATTERN.test(code)
      ? code
      : "—";
  }
  return "—";
}

function rowsOf(data: unknown): Record<string, unknown>[] | null {
  if (Array.isArray(data)) {
    return data.map(row =>
      row && typeof row === "object"
        ? (row as Record<string, unknown>)
        : { [i18n.t("mer.common.value")]: row }
    );
  }
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of [
      "items",
      "rows",
      "alerts",
      "history",
      "operations",
      "results",
      "data",
    ]) {
      if (Array.isArray(record[key])) return rowsOf(record[key]);
    }
    return [record];
  }
  return null;
}

export default function GenericSectionView({
  module,
  submenu,
}: {
  module: ModuleMenu;
  submenu: ModuleSubmenu;
}) {
  const { t } = useTranslation();
  const moduleTitle = t(module.titleKey, { defaultValue: module.title });
  const submenuLabel = t(submenu.labelKey, { defaultValue: submenu.label });
  const orgId = useOrgId(getDefaultOrgId);
  const endpoint = readableEndpoint(submenu);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!orgId || !endpoint) return;
    setLoading(true);
    setError(null);
    try {
      const path = endpoint.path.replaceAll(":orgId", encodeURIComponent(orgId));
      setRows(rowsOf(await merGet<unknown>(path)));
    } catch (e) {
      setError(errText(e, t("mer.shared.genericLoadFailed")));
    } finally {
      setLoading(false);
    }
  }, [orgId, endpoint, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns = rows
    ? Array.from(new Set(rows.flatMap(row => Object.keys(row))))
        .filter(column => !isHiddenColumn(column))
        .slice(0, 6)
    : [];

  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={submenuLabel} pageTitle={moduleTitle} />
        <ErrorNotice error={error} />
        <Row>
          <Col lg={12}>
            <Card>
              <CardBody>
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <h5 className="card-title mb-0">
                    {moduleTitle} — {submenuLabel}
                  </h5>
                  <Badge color="info">{t(kindLabelKey(submenu.kind))}</Badge>
                </div>
                {endpoint ? (
                  <React.Fragment>
                    <p className="text-muted fs-13">
                      {t("mer.shared.genericOrgData")}
                    </p>
                    {loading ? (
                      <div className="text-center py-4">
                        <Spinner color="primary" />
                      </div>
                    ) : rows && rows.length > 0 ? (
                      <Table hover responsive className="align-middle mb-0">
                        <thead>
                          <tr>
                            {columns.map(column => (
                              <th key={column}>{fieldLabel(t, column)}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, i) => (
                            <tr key={i}>
                              {columns.map(column => (
                                <td key={column} className="fs-13">
                                  {cellText(t, column, row[column], row)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    ) : (
                      <p className="text-muted mb-0">
                        {t("mer.shared.genericEmpty")}
                      </p>
                    )}
                  </React.Fragment>
                ) : (
                  <p className="text-muted mb-0">
                    {t("mer.shared.genericNeedsInput")}
                  </p>
                )}
                <div className="d-flex justify-content-end mt-3">
                  <Button
                    color="light"
                    size="sm"
                    disabled={loading || !endpoint}
                    onClick={() => void load()}
                  >
                    <i className="ri-refresh-line align-bottom me-1"></i>
                    {t("mer.common.reload")}
                  </Button>
                </div>
              </CardBody>
            </Card>
          </Col>
        </Row>
      </div>
    </div>
  );
}
