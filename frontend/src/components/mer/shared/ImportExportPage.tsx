"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Input,
  Label,
  Progress,
  Spinner,
  Table,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import { WriteButton, errText, useCanWrite } from "@/components/mer/shared";
import { EntityPage } from "./EntityPage";
import { normalizeCsvHeader, parseCsv, toCsv } from "./csv";

// ─────────────────────────────────────────────────────────────────────────────
// Import / export as separate entity pages (…/import, …/export —
// no-popup standard 2026-12-21), Velzon card/table patterns.
// Export downloads real rows the caller fetched from the API (current
// filter scope, stated on the page) as UTF-8 CSV. Import parses the
// chosen file on the page, previews every row with all validation
// errors at once (required columns, caller validation), then imports
// row by row through the real create API with a per-row result report.
// Viewer/demo sessions may export (read) but import stays locked.
// ─────────────────────────────────────────────────────────────────────────────

export interface ImportColumn {
  key: string;
  label: string;
  required?: boolean;
  example?: string;
}

export interface ExportColumn<T> {
  key: string;
  label: string;
  value: (row: T) => string | number | null | undefined;
}

const MAX_IMPORT_ROWS = 500;
const PREVIEW_ROWS = 20;

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// ── Export ───────────────────────────────────────────────────────────────────

export interface ExportPageProps<T> {
  isOpen: boolean;
  title: string;
  filename: string;
  columns: ExportColumn<T>[];
  /** Rows already loaded (e.g. current page/selection). */
  rows?: T[];
  /** Fetch the full filtered scope from the API before downloading. */
  fetchRows?: () => Promise<T[]>;
  /** Human scope note, e.g. "current filter, all pages". */
  scopeNote?: string;
  onClose: () => void;
}

export function ExportPage<T>({
  isOpen,
  title,
  filename,
  columns,
  rows,
  fetchRows,
  scopeNote,
  onClose,
}: ExportPageProps<T>) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exported, setExported] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setExported(null);
      setBusy(false);
    }
  }, [isOpen]);

  const runExport = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = fetchRows ? await fetchRows() : (rows ?? []);
      downloadCsv(
        filename,
        toCsv(
          columns.map(column => column.label),
          data.map(row => columns.map(column => column.value(row)))
        )
      );
      setExported(data.length);
    } catch (e) {
      setError(errText(e, t("mer.adminOps.exportFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <EntityPage
      isOpen={isOpen}
      title={title}
      mode="export"
      onClose={onClose}
      footer={
        <React.Fragment>
          <Button color="light" onClick={onClose} disabled={busy}>
            {t("mer.common.back")}
          </Button>
          <Button
            color="primary"
            disabled={busy}
            onClick={() => void runExport()}
          >
            {busy ? (
              <Spinner size="sm" />
            ) : (
              <React.Fragment>
                <i className="ri-download-2-line align-bottom me-1" />
                {t("mer.adminOps.exportDownload")}
              </React.Fragment>
            )}
          </Button>
        </React.Fragment>
      }
    >
      {error && (
        <Alert color="danger" className="py-2">
          {error}
        </Alert>
      )}
      {exported !== null && (
        <Alert color="success" className="py-2">
          {t("mer.adminOps.exportDone", { count: exported })}
        </Alert>
      )}
      <p className="text-muted fs-13">
        {scopeNote ?? t("mer.adminOps.exportScope")}
        {rows && !fetchRows
          ? ` ${t("mer.adminOps.exportRowCount", { count: rows.length })}`
          : ""}
      </p>
      <h6 className="mb-2">{t("mer.adminOps.exportColumns")}</h6>
      <div className="d-flex flex-wrap gap-1">
        {columns.map(column => (
          <Badge key={column.key} color="light" className="text-body">
            {column.label}
          </Badge>
        ))}
      </div>
    </EntityPage>
  );
}

// ── Import ───────────────────────────────────────────────────────────────────

export interface ImportPageProps {
  isOpen: boolean;
  title: string;
  templateFilename: string;
  columns: ImportColumn[];
  permission?: string;
  /** Extra per-row validation; return localized messages (all shown). */
  validateRow?: (row: Record<string, string>) => string[];
  /** Create one record through the real API; throw to fail the row. */
  onImportRow: (row: Record<string, string>) => Promise<void>;
  onClose: () => void;
  onDone?: (summary: { ok: number; failed: number }) => void;
}

interface PreviewRow {
  index: number;
  values: Record<string, string>;
  errors: string[];
  result?: { state: "ok" | "failed"; message?: string };
}

export function ImportPage({
  isOpen,
  title,
  templateFilename,
  columns,
  permission,
  validateRow,
  onImportRow,
  onClose,
  onDone,
}: ImportPageProps) {
  const { t } = useTranslation();
  const canWrite = useCanWrite(permission);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFileName("");
      setPreview([]);
      setFileErrors([]);
      setRunning(false);
      setFinished(false);
    }
  }, [isOpen]);

  const validRows = useMemo(
    () => preview.filter(row => row.errors.length === 0),
    [preview]
  );
  const doneCount = preview.filter(row => row.result).length;
  const okCount = preview.filter(row => row.result?.state === "ok").length;

  const downloadTemplate = () => {
    downloadCsv(
      templateFilename,
      toCsv(
        columns.map(column => column.key),
        [columns.map(column => column.example ?? "")]
      )
    );
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setFinished(false);
    const parsed = parseCsv(await file.text());
    const errors: string[] = [];
    if (parsed.headers.length === 0) {
      errors.push(t("mer.adminOps.importEmptyFile"));
    }
    if (parsed.rows.length > MAX_IMPORT_ROWS) {
      errors.push(t("mer.adminOps.importTooMany", { max: MAX_IMPORT_ROWS }));
    }
    // Map file headers to column keys by key or localized label,
    // accent/case-insensitive so Excel edits in vi or en both match.
    const headerFor = new Map<string, string>();
    for (const column of columns) {
      const match = parsed.headers.find(
        header =>
          normalizeCsvHeader(header) === normalizeCsvHeader(column.key) ||
          normalizeCsvHeader(header) === normalizeCsvHeader(column.label)
      );
      if (match) headerFor.set(column.key, match);
      else if (column.required)
        errors.push(
          t("mer.adminOps.importMissingColumn", { column: column.label })
        );
    }
    setFileErrors(errors);
    setPreview(
      parsed.rows.slice(0, MAX_IMPORT_ROWS).map((raw, index) => {
        const values: Record<string, string> = {};
        for (const column of columns) {
          const header = headerFor.get(column.key);
          values[column.key] = header ? (raw[header] ?? "") : "";
        }
        const rowErrors: string[] = [];
        for (const column of columns) {
          if (column.required && !values[column.key]?.trim()) {
            rowErrors.push(
              t("mer.adminOps.importRequired", { column: column.label })
            );
          }
        }
        if (validateRow) rowErrors.push(...validateRow(values));
        return { index: index + 2, values, errors: rowErrors };
      })
    );
  };

  const runImport = async () => {
    if (!canWrite || running || validRows.length === 0) return;
    setRunning(true);
    const next = [...preview];
    for (const row of next) {
      if (row.errors.length > 0) continue;
      try {
        await onImportRow(row.values);
        row.result = { state: "ok" };
      } catch (e) {
        row.result = {
          state: "failed",
          message: errText(e, t("mer.adminOps.importRowFailed")),
        };
      }
      setPreview([...next]);
    }
    setRunning(false);
    setFinished(true);
    onDone?.({
      ok: next.filter(row => row.result?.state === "ok").length,
      failed: next.filter(
        row => row.result?.state === "failed" || row.errors.length > 0
      ).length,
    });
  };

  return (
    <EntityPage
      isOpen={isOpen}
      title={title}
      mode="import"
      onClose={onClose}
      footer={
        <React.Fragment>
          <Button color="light" onClick={onClose} disabled={running}>
            {finished ? t("mer.common.back") : t("mer.common.cancel")}
          </Button>
          {!finished && (
            <WriteButton
              permission={permission}
              color="primary"
              disabled={
                !canWrite ||
                running ||
                validRows.length === 0 ||
                fileErrors.length > 0
              }
              onClick={() => void runImport()}
            >
              {running ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <i className="ri-upload-2-line align-bottom me-1" />
                  {t("mer.adminOps.importRun", { count: validRows.length })}
                </React.Fragment>
              )}
            </WriteButton>
          )}
        </React.Fragment>
      }
    >
      {!canWrite && (
        <Alert color="warning" className="py-2">
          <i className="ri-eye-line me-2" aria-hidden="true" />
          {t("mer.permission.readOnlyBanner")}
        </Alert>
      )}
      <div className="d-flex flex-wrap align-items-end gap-3 mb-3">
        <div className="flex-grow-1" style={{ minWidth: "min(260px, 100%)" }}>
          <Label for="mer-import-file">{t("mer.adminOps.importFile")}</Label>
          <Input
            id="mer-import-file"
            type="file"
            accept=".csv,text/csv"
            disabled={running || finished}
            onChange={event => void onFile(event.target.files?.[0])}
          />
          {fileName && (
            <div className="form-text">
              {fileName} ·{" "}
              {t("mer.adminOps.importRowCount", { count: preview.length })}
            </div>
          )}
        </div>
        <Button color="light" onClick={downloadTemplate}>
          <i className="ri-file-download-line align-bottom me-1" />
          {t("mer.adminOps.importTemplate")}
        </Button>
      </div>

      <h6 className="mb-2">{t("mer.adminOps.importColumns")}</h6>
      <div className="d-flex flex-wrap gap-1 mb-3">
        {columns.map(column => (
          <Badge key={column.key} color="light" className="text-body">
            {column.label}
            {column.required && <span className="text-danger"> *</span>}
          </Badge>
        ))}
      </div>

      {fileErrors.length > 0 && (
        <Alert color="danger" className="py-2">
          <ul className="mb-0 ps-3">
            {fileErrors.map(error => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </Alert>
      )}

      {(running || finished) && validRows.length > 0 && (
        <div className="mb-3">
          <div className="d-flex justify-content-between fs-13 mb-1">
            <span>
              {t("mer.adminOps.bulkProgress", {
                done: doneCount,
                total: validRows.length,
              })}
            </span>
            <span className="text-success">
              {t("mer.adminOps.bulkOk", { count: okCount })}
            </span>
          </div>
          <Progress
            value={(doneCount / validRows.length) * 100}
            color="success"
          />
        </div>
      )}

      {preview.length > 0 && (
        <React.Fragment>
          <h6 className="mb-2">
            {t("mer.adminOps.importPreview", {
              shown: Math.min(preview.length, PREVIEW_ROWS),
              total: preview.length,
              valid: validRows.length,
            })}
          </h6>
          <div className="table-responsive">
            <Table className="align-middle mb-0" hover>
              <thead className="table-light text-muted">
                <tr>
                  <th>#</th>
                  {columns.map(column => (
                    <th key={column.key}>{column.label}</th>
                  ))}
                  <th>{t("mer.adminOps.importResult")}</th>
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, PREVIEW_ROWS).map(row => (
                  <tr key={row.index}>
                    <td className="text-muted">{row.index}</td>
                    {columns.map(column => (
                      <td key={column.key}>{row.values[column.key] || "—"}</td>
                    ))}
                    <td className="fs-13">
                      {row.errors.length > 0 ? (
                        <span className="text-danger">
                          {row.errors.join(" · ")}
                        </span>
                      ) : row.result?.state === "ok" ? (
                        <Badge color="success">
                          {t("mer.adminOps.bulkDone")}
                        </Badge>
                      ) : row.result?.state === "failed" ? (
                        <span className="text-danger">
                          {row.result.message}
                        </span>
                      ) : (
                        <Badge color="light" className="text-muted">
                          {t("mer.adminOps.importReady")}
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          {preview.length > PREVIEW_ROWS && (
            <p className="text-muted fs-13 mt-2 mb-0">
              {t("mer.adminOps.importPreviewMore", {
                count: preview.length - PREVIEW_ROWS,
              })}
            </p>
          )}
        </React.Fragment>
      )}
    </EntityPage>
  );
}
