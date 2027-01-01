"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  Pager,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  applyAuditRetention,
  auditOrgId,
  exportAuditLogsCsv,
  exportAuditLogsXlsx,
  getAuditEvent,
  getAuditFilterOptions,
  getAuditRetention,
  getUserTimeline,
  listAuditAlerts,
  queryAuditLogs,
  shortAuditId,
  type AuditAlert,
  type AuditEvent,
  type AuditFilter,
  type AuditFilterOptions,
  type AuditOption,
  type AuditRetention,
} from "@/lib/mer/audit";
import { useTranslation } from "react-i18next";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import { EntityHistory } from "@/components/mer/shared/EntityHistory";
import i18n from "@/components/Common/data/i18n";
import {
  auditActionLabel,
  containsTechnicalText,
  enumLabel,
  fieldLabel,
  normalizeLegacySystemText,
  scrubTechnicalText,
} from "@/lib/mer/systemLabels";
// Module-level labels/configs cannot call hooks; they resolve through the
// same i18next instance (keySeparator: false). Components shadow this with
// useTranslation() so they re-render on language change.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

type Translate = (
  key: string,
  params?: Record<string, string | number>
) => string;

/** Readable diff value: no JSON, no raw enum codes. */
function formatChangeValue(
  translate: Translate,
  value: unknown
): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean")
    return translate(value ? "mer.common.yes" : "mer.common.no");
  if (typeof value === "number") return value.toLocaleString();
  if (typeof value === "string") {
    if (containsTechnicalText(value)) {
      return normalizeLegacySystemText(translate, value) || "—";
    }
    return /^[a-z][a-z0-9_-]*$/.test(value)
      ? enumLabel(translate, value)
      : scrubTechnicalText(value) || value;
  }
  if (Array.isArray(value))
    return value.map(item => formatChangeValue(translate, item)).join(", ");
  return "—";
}

/** Actor display: resolved name first, shortened id, never a raw UUID. */
function actorDisplay(translate: Translate, event: AuditEvent): string {
  const named =
    event.actorName?.trim() ||
    (typeof event.metadata?.actorName === "string"
      ? event.metadata.actorName.trim()
      : "");
  if (named) return named;
  if (event.actorId) return shortAuditId(event.actorId);
  return translate("mer.audit.system");
}

function resultBadge(translate: Translate, result?: string) {
  if (!result) return <span className="text-muted">—</span>;
  if (result === "allowed")
    return (
      <Badge color="success">{translate("mer.audit.resultAllowed")}</Badge>
    );
  if (result === "denied")
    return (
      <Badge color="danger">{translate("mer.audit.resultDenied")}</Badge>
    );
  return <Badge color="light" className="text-muted">{enumLabel(translate, result)}</Badge>;
}

// ─────────────────────────────────────────────────────────────────────────────
// audit-activity admin screens (frontend Phase 6 — FE-15, system).
// Submenus: audit-logs / alerts / timeline. Read-only by design: the
// audit store is append-only and hash-chained (AUD-01/AUD-05); the
// detail view shows the field-level diff and the chain hashes.
//
// Admin upgrade (2027-01-01): accent-insensitive auto-search, seeded
// module/action/actor/source/result selects from /options, date range,
// server CSV export with the active filter, retention policy card, and
// a detail page with actor/branch/IP/device/request/grant context plus
// the record history. Detail stays an EntityPage (no popup standard).
// ─────────────────────────────────────────────────────────────────────────────

interface LogsFilter {
  q: string;
  module: string;
  action: string;
  actorId: string;
  source: string;
  result: string;
  from: string;
  to: string;
}

const EMPTY_FILTER: LogsFilter = {
  q: "",
  module: "",
  action: "",
  actorId: "",
  source: "",
  result: "",
  from: "",
  to: "",
};

/**
 * Date inputs are local calendar days; the API parses timestamps, so
 * widen the range to the full local day (from 00:00, to 23:59:59.999)
 * instead of letting "to" cut the selected day at UTC midnight.
 */
const toAuditFilter = (filter: LogsFilter): AuditFilter => ({
  ...filter,
  from: filter.from
    ? new Date(`${filter.from}T00:00:00`).toISOString()
    : "",
  to: filter.to ? new Date(`${filter.to}T23:59:59.999`).toISOString() : "",
});

function FilterSelect({
  label,
  value,
  allLabel,
  options,
  optionLabel,
  onChange,
}: {
  label: string;
  value: string;
  allLabel: string;
  options: AuditOption[];
  optionLabel: (option: AuditOption) => string;
  onChange: (value: string) => void;
}) {
  return (
    <FormGroup className="mb-0">
      <Label className="fs-12">{label}</Label>
      <Input
        type="select"
        bsSize="sm"
        value={value}
        onChange={e => onChange(e.target.value)}
      >
        {/* Seeded default: "All …" is always present and selected. */}
        <option value="">{allLabel}</option>
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {optionLabel(option)}
          </option>
        ))}
      </Input>
    </FormGroup>
  );
}

function RetentionCard({
  orgId,
  onApplied,
}: {
  orgId: string;
  onApplied: () => void;
}) {
  const { t } = useTranslation();
  const [retention, setRetention] = useState<AuditRetention | null>(null);
  const [hidden, setHidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    let cancelled = false;
    getAuditRetention(orgId)
      .then(data => {
        if (!cancelled) setRetention(data);
      })
      .catch(e => {
        if (cancelled) return;
        // No permission for retention: hide the card, keep the page.
        if ((e as { status?: number })?.status === 403) setHidden(true);
        else setLoadError(errText(e, t("mer.audit.retentionLoadFailed")));
      });
    return () => {
      cancelled = true;
    };
  }, [orgId, t]);

  if (hidden) return null;
  if (!retention && !loadError) return null;

  const apply = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await applyAuditRetention(orgId);
      setRetention(prev => ({
        hotDays: result.hotDays ?? prev?.hotDays ?? null,
        hotCount: result.hotCount ?? prev?.hotCount ?? null,
        coldCount: result.coldCount ?? prev?.coldCount ?? null,
        totalCount: result.totalCount ?? prev?.totalCount ?? null,
        movedCount: result.movedCount,
      }));
      setNotice(
        result.movedCount !== null
          ? t("mer.audit.retentionAppliedMoved", { count: result.movedCount })
          : t("mer.audit.retentionApplied")
      );
      setConfirming(false);
      onApplied();
      // Refresh counts from the server; a refresh failure keeps the
      // applied notice and the last known numbers.
      getAuditRetention(orgId)
        .then(setRetention)
        .catch(() => undefined);
    } catch (e) {
      setError(errText(e, t("mer.audit.retentionFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardBody className="py-3">
        <div className="d-flex align-items-center gap-3 flex-wrap">
          <h6 className="card-title mb-0">
            <i className="ri-archive-line align-bottom me-1"></i>
            {t("mer.audit.retentionTitle")}
          </h6>
          {retention?.hotDays !== null && retention?.hotDays !== undefined && (
            <span className="fs-13 text-muted">
              {t("mer.audit.retentionHotDays", { count: retention.hotDays })}
            </span>
          )}
          {retention &&
            retention.hotCount !== null &&
            retention.coldCount !== null && (
              <span className="fs-13 text-muted">
                {t("mer.audit.retentionCounts", {
                  hot: retention.hotCount.toLocaleString(),
                  cold: retention.coldCount.toLocaleString(),
                })}
              </span>
            )}
          {loadError && <span className="fs-13 text-muted">{loadError}</span>}
          <span className="flex-grow-1"></span>
          {retention && !confirming && (
            <Button
              size="sm"
              color="light"
              disabled={busy}
              onClick={() => setConfirming(true)}
            >
              {t("mer.audit.retentionApply")}
            </Button>
          )}
        </div>
        {confirming && (
          <Alert color="warning" className="mt-3 mb-0">
            <p className="mb-2 fs-13">{t("mer.audit.retentionConfirm")}</p>
            <div className="d-flex gap-2">
              <Button
                size="sm"
                color="primary"
                disabled={busy}
                onClick={() => void apply()}
              >
                {busy && <Spinner size="sm" className="me-1" />}
                {t("mer.audit.retentionConfirmYes")}
              </Button>
              <Button
                size="sm"
                color="light"
                disabled={busy}
                onClick={() => setConfirming(false)}
              >
                {t("mer.audit.retentionCancel")}
              </Button>
            </div>
          </Alert>
        )}
        {notice && (
          <Alert color="success" className="mt-3 mb-0" toggle={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {error && (
          <Alert color="danger" className="mt-3 mb-0" toggle={() => setError(null)}>
            {error}
          </Alert>
        )}
      </CardBody>
    </Card>
  );
}

const LogsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(auditOrgId);
  const [filter, setFilter] = useState<LogsFilter>(EMPTY_FILTER);
  const [searchInput, setSearchInput] = useState("");
  const [options, setOptions] = useState<AuditFilterOptions | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [page, setPage] = useState<PageResult<AuditEvent> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const result = await queryAuditLogs(
        orgId,
        toAuditFilter(filter),
        pageNum,
        20
      );
      setPage(result);
    } catch (e) {
      setError(errText(e, t("mer.audit.couldNotLoadTheAuditLog")));
    }
  }, [orgId, filter, pageNum, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!orgId) return;
    let cancelled = false;
    getAuditFilterOptions(orgId)
      .then(data => {
        if (!cancelled) {
          setOptions(data);
          setOptionsError(null);
        }
      })
      .catch(() => {
        // Selects keep their seeded "All …" default; search/date
        // filtering keeps working and the failure stays visible.
        if (!cancelled) setOptionsError(t("mer.audit.optionsLoadFailed"));
      });
    return () => {
      cancelled = true;
    };
  }, [orgId, t]);

  useEffect(
    () => () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    },
    []
  );

  const updateFilter = (patch: Partial<LogsFilter>) => {
    setFilter(prev => ({ ...prev, ...patch }));
    setPageNum(1);
  };

  const onSearchChange = (value: string) => {
    setSearchInput(value);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      updateFilter({ q: value.trim() });
    }, 350);
  };

  const clearFilters = () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    setSearchInput("");
    setFilter(EMPTY_FILTER);
    setPageNum(1);
  };

  const hasFilter =
    searchInput.trim() !== "" ||
    Object.values(filter).some(value => value !== "");

  const openDetail = async (event: AuditEvent) => {
    try {
      setSelected(await getAuditEvent(orgId, event.id));
    } catch (e) {
      setError(errText(e, t("mer.audit.couldNotLoadEventDetails")));
    }
  };

  const exportExcel = async () => {
    setExporting(true);
    setNotice(null);
    try {
      const blob = await exportAuditLogsXlsx(orgId, toAuditFilter(filter));
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "mer-audit-logs.xlsx";
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice(t("mer.audit.exportedExcel"));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.audit.exportFailed")));
    } finally {
      setExporting(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    setNotice(null);
    try {
      const csv = await exportAuditLogsCsv(orgId, toAuditFilter(filter));
      const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" })
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "mer-audit-logs.csv";
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice(t("mer.audit.exportedCsv"));
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.audit.exportFailed")));
    } finally {
      setExporting(false);
    }
  };

  // Seeded result choices until /options answers (allowed/denied are
  // the contract values); server options win when present.
  const resultOptions: AuditOption[] =
    options && options.results.length > 0
      ? options.results
      : [
          { value: "allowed", label: t("mer.audit.resultAllowed") },
          { value: "denied", label: t("mer.audit.resultDenied") },
        ];

  const detailRows: Array<[string, React.ReactNode]> = selected
    ? (
        [
          [t("mer.audit.performedBy"), actorDisplay(t, selected)],
          selected.actorRoles && selected.actorRoles.length > 0
            ? [
                t("mer.audit.role"),
                selected.actorRoles
                  .map(role => enumLabel(t, role))
                  .join(", "),
              ]
            : null,
          selected.module
            ? [t("mer.audit.module"), enumLabel(t, selected.module)]
            : null,
          selected.source
            ? [t("mer.audit.source"), enumLabel(t, selected.source)]
            : null,
          selected.result
            ? [t("mer.audit.result"), resultBadge(t, selected.result)]
            : null,
          [
            t("mer.audit.record"),
            `${selected.objectName?.trim() || enumLabel(t, selected.objectType)} · ${shortAuditId(selected.objectId)}`,
          ],
          selected.branchName?.trim() || selected.branchId
            ? [
                t("mer.audit.branch"),
                selected.branchName?.trim() || shortAuditId(selected.branchId),
              ]
            : null,
          selected.tenantId
            ? [t("mer.audit.tenant"), shortAuditId(selected.tenantId)]
            : null,
          selected.ip ? [t("mer.audit.ipAddress"), selected.ip] : null,
          selected.userAgent
            ? [
                t("mer.audit.device"),
                <span key="ua" title={selected.userAgent}>
                  {selected.userAgent.length > 80
                    ? `${selected.userAgent.slice(0, 80)}…`
                    : selected.userAgent}
                </span>,
              ]
            : null,
          selected.requestId
            ? [t("mer.audit.requestCode"), shortAuditId(selected.requestId)]
            : null,
          selected.grantedByName?.trim() || selected.grantedById
            ? [
                t("mer.audit.grantedBy"),
                selected.grantedByName?.trim() ||
                  shortAuditId(selected.grantedById),
              ]
            : null,
          [t("mer.audit.layer"), enumLabel(t, selected.tier)],
          selected.hash
            ? [
                t("mer.audit.currentHash"),
                <span key="hash" className="font-monospace">
                  {shortAuditId(selected.hash)}
                </span>,
              ]
            : null,
          selected.prevHash
            ? [
                t("mer.audit.previousHash"),
                <span key="prev" className="font-monospace">
                  {shortAuditId(selected.prevHash)}
                </span>,
              ]
            : null,
        ] as Array<[string, React.ReactNode] | null>
      ).filter((row): row is [string, React.ReactNode] => row !== null)
    : [];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      {notice && (
        <Alert color="success" toggle={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      <Row>
        <Col xl={12}>
          <RetentionCard orgId={orgId} onApplied={() => void load()} />
        </Col>
      </Row>
      <Row>
        <Col xl={12}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
                <h5 className="card-title mb-0 flex-grow-1">{t("mer.audit.auditLog")}</h5>
                <Button
                  color="light"
                  disabled={exporting}
                  onClick={() => void exportCsv()}
                >
                  {exporting ? (
                    <Spinner size="sm" className="me-1" />
                  ) : (
                    <i className="ri-download-2-line align-bottom me-1"></i>
                  )}
                  {t("mer.audit.exportCsv")}
                </Button>
                <Button
                  color="light"
                  disabled={exporting}
                  onClick={() => void exportExcel()}
                >
                  {exporting ? (
                    <Spinner size="sm" className="me-1" />
                  ) : (
                    <i className="ri-file-excel-2-line align-bottom me-1"></i>
                  )}
                  {t("mer.audit.exportExcel")}
                </Button>
              </div>
              <Row className="g-2 mb-2">
                <Col md={4}>
                  <FormGroup className="mb-0">
                    <Label className="fs-12">{t("mer.audit.search")}</Label>
                    <Input
                      bsSize="sm"
                      placeholder={t("mer.audit.searchPlaceholder")}
                      value={searchInput}
                      onChange={e => onSearchChange(e.target.value)}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FilterSelect
                    label={t("mer.audit.module")}
                    value={filter.module}
                    allLabel={t("mer.audit.allModules")}
                    options={options?.modules ?? []}
                    optionLabel={option => enumLabel(t, option.value)}
                    onChange={value => updateFilter({ module: value })}
                  />
                </Col>
                <Col md={2}>
                  <FilterSelect
                    label={t("mer.audit.action")}
                    value={filter.action}
                    allLabel={t("mer.audit.allActions")}
                    options={options?.actions ?? []}
                    optionLabel={option => auditActionLabel(t, option.value)}
                    onChange={value => updateFilter({ action: value })}
                  />
                </Col>
                <Col md={2}>
                  <FilterSelect
                    label={t("mer.audit.performedBy")}
                    value={filter.actorId}
                    allLabel={t("mer.audit.allActors")}
                    options={options?.actors ?? []}
                    optionLabel={option =>
                      option.label !== option.value
                        ? option.label
                        : shortAuditId(option.value)
                    }
                    onChange={value => updateFilter({ actorId: value })}
                  />
                </Col>
                <Col md={2}>
                  <FilterSelect
                    label={t("mer.audit.source")}
                    value={filter.source}
                    allLabel={t("mer.audit.allSources")}
                    options={options?.sources ?? []}
                    optionLabel={option => enumLabel(t, option.value)}
                    onChange={value => updateFilter({ source: value })}
                  />
                </Col>
              </Row>
              <Row className="g-2 mb-3 align-items-end">
                <Col md={2}>
                  <FilterSelect
                    label={t("mer.audit.result")}
                    value={filter.result}
                    allLabel={t("mer.audit.allResults")}
                    options={resultOptions}
                    optionLabel={option =>
                      option.value === "allowed"
                        ? t("mer.audit.resultAllowed")
                        : option.value === "denied"
                          ? t("mer.audit.resultDenied")
                          : enumLabel(t, option.value)
                    }
                    onChange={value => updateFilter({ result: value })}
                  />
                </Col>
                <Col md={2}>
                  <FormGroup className="mb-0">
                    <Label className="fs-12">{t("mer.audit.dateFrom")}</Label>
                    <Input
                      type="date"
                      bsSize="sm"
                      value={filter.from}
                      max={filter.to || undefined}
                      onChange={e => updateFilter({ from: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup className="mb-0">
                    <Label className="fs-12">{t("mer.audit.dateTo")}</Label>
                    <Input
                      type="date"
                      bsSize="sm"
                      value={filter.to}
                      min={filter.from || undefined}
                      onChange={e => updateFilter({ to: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <Button
                    size="sm"
                    color="light"
                    disabled={!hasFilter}
                    onClick={clearFilters}
                  >
                    <i className="ri-filter-off-line align-bottom me-1"></i>
                    {t("mer.audit.clearFilters")}
                  </Button>
                </Col>
              </Row>
              {optionsError && (
                <p className="text-muted fs-12 mb-2">{optionsError}</p>
              )}
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.audit.time")}</th>
                    <th>{t("mer.audit.performedBy")}</th>
                    <th>{t("mer.audit.action")}</th>
                    <th>{t("mer.audit.module")}</th>
                    <th>{t("mer.audit.record")}</th>
                    <th>{t("mer.audit.source")}</th>
                    <th>{t("mer.audit.result")}</th>
                    <th>{t("mer.audit.changedFields")}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {(page?.items ?? []).map(ev => (
                    <tr key={ev.id}>
                      <td className="fs-13 text-nowrap">{fmtTime(ev.timestamp)}</td>
                      <td className="fs-13">{actorDisplay(t, ev)}</td>
                      <td>
                        <Badge color="primary">{auditActionLabel(t, ev.action)}</Badge>
                      </td>
                      <td className="fs-13">
                        {ev.module ? enumLabel(t, ev.module) : "—"}
                      </td>
                      <td className="fs-13">
                        {ev.objectName?.trim() || enumLabel(t, ev.objectType)}
                        {ev.objectId && (
                          <span className="text-muted fs-12 d-block">
                            {shortAuditId(ev.objectId)}
                          </span>
                        )}
                      </td>
                      <td className="fs-13">
                        {ev.source ? enumLabel(t, ev.source) : "—"}
                      </td>
                      <td>{resultBadge(t, ev.result)}</td>
                      <td className="fs-12">
                        {(ev.changes ?? []).length > 0
                          ? ev.changes
                              .map(c => fieldLabel(t, c.field))
                              .join(", ")
                          : "—"}
                      </td>
                      <td>
                        <Button size="sm" color="light" onClick={() => void openDetail(ev)}>
                          {t("mer.audit.details")}
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {(page?.items ?? []).length === 0 && (
                    <tr>
                      <td colSpan={9} className="text-center text-muted py-4">
                        {t("mer.audit.noEventsMatchTheFilter")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Pager page={page} onChange={setPageNum} />
            </CardBody>
          </Card>
        </Col>
      </Row>

      <EntityPage
        isOpen={selected !== null}
        title={t("mer.audit.eventDetails")}
        mode="view"
        entityId={selected?.id}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <React.Fragment>
                <p className="fs-13 mb-3">
                  <strong>{auditActionLabel(t, selected.action)}</strong> · {fmtTime(selected.timestamp)}
                </p>
                <Row className="g-2 mb-3">
                  {detailRows.map(([label, value]) => (
                    <Col md={4} key={label}>
                      <div className="text-muted fs-12">{label}</div>
                      <div className="fs-13 text-break">{value}</div>
                    </Col>
                  ))}
                </Row>
                <h6>{t("mer.audit.fieldChanges")}</h6>
                {(selected.changes ?? []).length === 0 ? (
                  <p className="text-muted fs-13">{t("mer.audit.noFieldDiffSignalEvent")}</p>
                ) : (
                  <Table responsive size="sm" className="align-middle">
                    <thead>
                      <tr>
                        <th>{t("mer.audit.field")}</th>
                        <th>{t("mer.audit.from")}</th>
                        <th>{t("mer.audit.to")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.changes.map((c, i) => (
                        <tr key={i}>
                          <td>{fieldLabel(t, c.field)}</td>
                          <td className="fs-12">{formatChangeValue(t, c.from)}</td>
                          <td className="fs-12">{formatChangeValue(t, c.to)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
                <p className="fs-12 text-muted mb-0 mt-3">
                  <i className="ri-shield-check-line align-bottom me-1"></i>
                  {t("mer.audit.hashChainAud05")}
                </p>
                {selected.objectId && selected.objectType && (
                  <div className="mt-4">
                    <h6>{t("mer.audit.recordHistory")}</h6>
                    <EntityHistory
                      orgId={orgId}
                      objectId={selected.objectId}
                      objectType={selected.objectType}
                      bare
                    />
                  </div>
                )}
          </React.Fragment>
        )}
      </EntityPage>
    </React.Fragment>
  );
};

const AlertsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(auditOrgId);
  const [page, setPage] = useState<PageResult<AuditAlert> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listAuditAlerts(orgId, pageNum, 20)
      .then(setPage)
      .catch(e => setError(errText(e, t("mer.audit.couldNotLoadAuditAlerts"))));
  }, [orgId, pageNum, t]);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.audit.sensitiveActionAlertsAud07")}</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.audit.time")}</th>
                <th>{t("mer.audit.action")}</th>
                <th>{t("mer.audit.object")}</th>
                <th>{t("mer.audit.performedBy")}</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map((a, i) => (
                <tr key={`${a.eventId}-${i}`}>
                  <td className="fs-13">{fmtTime(a.timestamp)}</td>
                  <td>
                    <Badge color="danger">{auditActionLabel(t, a.action)}</Badge>
                  </td>
                  <td className="fs-13">
                    {a.objectName?.trim() || enumLabel(t, a.objectType)}
                  </td>
                  <td className="fs-12">
                    {a.actorName?.trim() ||
                      (a.actorId
                        ? shortAuditId(a.actorId)
                        : t("mer.audit.system"))}
                  </td>
                </tr>
              ))}
              {(page?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-muted py-4">
                    {t("mer.audit.noAlertsYet")}
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <p className="text-muted fs-13 mt-3 mb-0">
            {t("mer.audit.alertsAriseFromSensitiveActionsDataExport")}
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const TimelineView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(auditOrgId);
  const [userId, setUserId] = useState("");
  const [page, setPage] = useState<PageResult<AuditEvent> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (p = 1) => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      setPage(await getUserTimeline(orgId, userId, p, 20));
      setPageNum(p);
    } catch (e) {
      setError(errText(e, t("mer.audit.couldNotLoadTheTimeline")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">{t("mer.audit.timelineByUserAud04")}</h5>
          <div className="d-flex gap-2 mb-3">
            <Input
              placeholder={t("mer.audit.userIdAccountId")}
              value={userId}
              onChange={e => setUserId(e.target.value)}
            />
            <Button color="primary" disabled={busy || !userId} onClick={() => void load(1)}>
              {t("mer.audit.lookUp")}
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>{t("mer.audit.time")}</th>
                <th>{t("mer.audit.action")}</th>
                <th>{t("mer.audit.object")}</th>
                <th>{t("mer.audit.source")}</th>
                <th>{t("mer.audit.result")}</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(ev => (
                <tr key={ev.id}>
                  <td className="fs-13">{fmtTime(ev.timestamp)}</td>
                  <td>
                    <Badge color="primary">{auditActionLabel(t, ev.action)}</Badge>
                  </td>
                  <td className="fs-13">
                    {ev.objectName?.trim() || enumLabel(t, ev.objectType)}
                  </td>
                  <td className="fs-13">
                    {ev.source ? enumLabel(t, ev.source) : "—"}
                  </td>
                  <td>{resultBadge(t, ev.result)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={p => void load(p)} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AuditSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    "audit-logs": t("mer.audit.auditLog"),
    alerts: t("mer.audit.sensitiveAlerts"),
    timeline: t("mer.audit.userTimeline"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.audit.logAudit")}
          pageTitle={t("mer.audit.systemAudit")}
        />
        {section === "audit-logs" && <LogsView />}
        {section === "alerts" && <AlertsView />}
        {section === "timeline" && <TimelineView />}
      </div>
    </div>
  );
};

export default AuditSection;
