"use client";

import React, { useEffect, useState } from "react";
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

// ─────────────────────────────────────────────────────────────────────────────
// Bulk action as its own entity page (…/bulk, no-popup standard
// 2026-12-21): the selected records are listed on the page, the action
// is chosen with radio cards, dangerous actions need an explicit
// in-page acknowledgement (never window.confirm), execution runs
// record by record against the real API and every result — success or
// the localized failure reason — stays visible on the page. Viewer /
// demo sessions see the page read-only with execution locked.
// ─────────────────────────────────────────────────────────────────────────────

export interface BulkItem {
  id: string;
  label: string;
  hint?: string;
}

export interface BulkActionDef {
  key: string;
  label: string;
  description?: string;
  icon?: string;
  color?: "primary" | "success" | "warning" | "danger" | "info";
  danger?: boolean;
  /** Extra in-page controls for this action (status/segment picker…). */
  extra?: React.ReactNode;
  /** Throw to mark this record failed; the message is shown localized. */
  run: (item: BulkItem) => Promise<void>;
}

export interface BulkActionPageProps {
  isOpen: boolean;
  title: string;
  items: BulkItem[];
  actions: BulkActionDef[];
  permission?: string;
  onClose: () => void;
  /** Called once after a run finishes (reload the list). */
  onDone?: (summary: { ok: number; failed: number }) => void;
}

type ItemResult = { state: "ok" | "failed"; message?: string };

export function BulkActionPage({
  isOpen,
  title,
  items,
  actions,
  permission,
  onClose,
  onDone,
}: BulkActionPageProps) {
  const { t } = useTranslation();
  const canWrite = useCanWrite(permission);
  const [actionKey, setActionKey] = useState(actions[0]?.key ?? "");
  const [acknowledged, setAcknowledged] = useState(false);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<Record<string, ItemResult>>({});
  const [finished, setFinished] = useState(false);
  const itemsKey = items.map(item => item.id).join(",");

  useEffect(() => {
    if (isOpen) {
      setActionKey(actions[0]?.key ?? "");
      setAcknowledged(false);
      setResults({});
      setFinished(false);
      setRunning(false);
    }
    // Reset per open and when the selected set changes while open;
    // actions identity changes every parent render, itemsKey does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, itemsKey]);

  const action = actions.find(entry => entry.key === actionKey);
  const doneCount = Object.keys(results).length;
  const okCount = Object.values(results).filter(r => r.state === "ok").length;
  const failedCount = doneCount - okCount;
  const canRun =
    canWrite &&
    !!action &&
    items.length > 0 &&
    !running &&
    !finished &&
    (!action.danger || acknowledged);

  const execute = async () => {
    if (!action || !canRun) return;
    setRunning(true);
    const next: Record<string, ItemResult> = {};
    for (const item of items) {
      try {
        await action.run(item);
        next[item.id] = { state: "ok" };
      } catch (e) {
        next[item.id] = {
          state: "failed",
          message: errText(e, t("mer.adminOps.bulkItemFailed")),
        };
      }
      setResults({ ...next });
    }
    setRunning(false);
    setFinished(true);
    onDone?.({
      ok: Object.values(next).filter(r => r.state === "ok").length,
      failed: Object.values(next).filter(r => r.state === "failed").length,
    });
  };

  return (
    <EntityPage
      isOpen={isOpen}
      title={title}
      mode="bulk"
      onClose={onClose}
      footer={
        <React.Fragment>
          <Button color="light" onClick={onClose} disabled={running}>
            {finished ? t("mer.common.back") : t("mer.common.cancel")}
          </Button>
          {!finished && (
            <WriteButton
              permission={permission}
              color={action?.danger ? "danger" : "primary"}
              disabled={!canRun}
              onClick={() => void execute()}
            >
              {running ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <i className="ri-play-line align-bottom me-1" />
                  {t("mer.adminOps.bulkRun", { count: items.length })}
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
      {items.length === 0 ? (
        <p className="text-muted mb-0">{t("mer.adminOps.bulkEmpty")}</p>
      ) : (
        <React.Fragment>
          <h6 className="mb-2">{t("mer.adminOps.bulkChooseAction")}</h6>
          <div className="d-flex flex-column gap-2 mb-3">
            {actions.map(entry => (
              <div
                key={entry.key}
                className={`border rounded p-3 ${
                  entry.key === actionKey ? "border-primary" : ""
                }`}
              >
                <div className="form-check">
                  <Input
                    type="radio"
                    className="form-check-input"
                    id={`bulk-action-${entry.key}`}
                    name="bulk-action"
                    checked={entry.key === actionKey}
                    disabled={running || finished}
                    onChange={() => {
                      setActionKey(entry.key);
                      setAcknowledged(false);
                    }}
                  />
                  <Label
                    className="form-check-label fw-medium"
                    for={`bulk-action-${entry.key}`}
                  >
                    {entry.icon && (
                      <i className={`${entry.icon} align-bottom me-1`} />
                    )}
                    {entry.label}
                    {entry.danger && (
                      <Badge color="danger" className="ms-2">
                        {t("mer.adminOps.bulkDanger")}
                      </Badge>
                    )}
                  </Label>
                </div>
                {entry.description && (
                  <p className="text-muted fs-13 mb-0 ms-4 mt-1">
                    {entry.description}
                  </p>
                )}
                {entry.key === actionKey && entry.extra && (
                  <div className="ms-4 mt-2">{entry.extra}</div>
                )}
              </div>
            ))}
          </div>

          {action?.danger && !finished && (
            <Alert color="danger" className="py-2">
              <div className="fw-medium mb-1">
                {t("mer.adminOps.bulkDangerWarning", {
                  count: items.length,
                })}
              </div>
              <div className="form-check">
                <Input
                  type="checkbox"
                  className="form-check-input"
                  id="bulk-acknowledge"
                  checked={acknowledged}
                  disabled={running || !canWrite}
                  onChange={event => setAcknowledged(event.target.checked)}
                />
                <Label className="form-check-label" for="bulk-acknowledge">
                  {t("mer.adminOps.bulkAcknowledge")}
                </Label>
              </div>
            </Alert>
          )}

          {(running || finished) && (
            <div className="mb-3">
              <div className="d-flex justify-content-between fs-13 mb-1">
                <span>
                  {t("mer.adminOps.bulkProgress", {
                    done: doneCount,
                    total: items.length,
                  })}
                </span>
                <span>
                  <span className="text-success">
                    {t("mer.adminOps.bulkOk", { count: okCount })}
                  </span>
                  {failedCount > 0 && (
                    <span className="text-danger ms-2">
                      {t("mer.adminOps.bulkFailed", { count: failedCount })}
                    </span>
                  )}
                </span>
              </div>
              <Progress
                value={items.length ? (doneCount / items.length) * 100 : 0}
                color={failedCount > 0 ? "warning" : "success"}
              />
            </div>
          )}

          <h6 className="mb-2">
            {t("mer.adminOps.bulkSelected", { count: items.length })}
          </h6>
          <div className="table-responsive">
            <Table className="align-middle mb-0" hover>
              <tbody>
                {items.map(item => {
                  const result = results[item.id];
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="fw-medium">{item.label}</div>
                        {item.hint && (
                          <div className="text-muted fs-13">{item.hint}</div>
                        )}
                        {result?.state === "failed" && result.message && (
                          <div className="text-danger fs-13">
                            {result.message}
                          </div>
                        )}
                      </td>
                      <td className="text-end text-nowrap">
                        {result?.state === "ok" && (
                          <Badge color="success">
                            <i className="ri-check-line align-bottom me-1" />
                            {t("mer.adminOps.bulkDone")}
                          </Badge>
                        )}
                        {result?.state === "failed" && (
                          <Badge color="danger">
                            <i className="ri-close-line align-bottom me-1" />
                            {t("mer.adminOps.bulkError")}
                          </Badge>
                        )}
                        {!result && running && (
                          <Spinner size="sm" className="text-muted" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        </React.Fragment>
      )}
    </EntityPage>
  );
}
