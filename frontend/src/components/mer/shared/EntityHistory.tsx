"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Spinner } from "reactstrap";
import { useTranslation } from "react-i18next";
import { queryAuditLogs, type AuditEvent } from "@/lib/mer/audit";
import {
  auditActionLabel,
  fieldLabel,
  groupConsecutiveHistory,
  localizeHistorySummary,
} from "@/lib/mer/systemLabels";
import { errText, fmtTime } from "@/components/mer/shared";
import { RelatedSection } from "./RelatedData";
import { ReadableValue } from "./KeyValue";

// ─────────────────────────────────────────────────────────────────────────────
// Audit/history timeline for one record, inside its detail page
// (no-popup standard). Reads the real append-only audit store filtered
// by objectId (and objectType when the caller knows it), newest first,
// with field-level before → after changes. Read-only for every role —
// the audit store has no write surface. Actor ids are never shown raw
// (admin shows no technical identifiers); a named actor from metadata
// wins, otherwise the system-user label.
// ─────────────────────────────────────────────────────────────────────────────

export interface EntityHistoryProps {
  orgId: string;
  objectId: string;
  objectType?: string;
  /** Render without the RelatedSection card (caller provides chrome). */
  bare?: boolean;
  pageSize?: number;
}

const actorLabel = (
  event: AuditEvent,
  systemUser: string,
  system: string
): string => {
  const named = event.metadata?.actorName;
  if (typeof named === "string" && named.trim()) return named;
  return event.actorId ? systemUser : system;
};

export function EntityHistory({
  orgId,
  objectId,
  objectType,
  bare,
  pageSize = 10,
}: EntityHistoryProps) {
  const { t } = useTranslation();
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (nextPage: number, append: boolean) => {
      if (!orgId || !objectId) return;
      setLoading(true);
      try {
        const result = await queryAuditLogs(
          orgId,
          { objectId, objectType },
          nextPage,
          pageSize
        );
        setEvents(prev => (append ? [...prev, ...result.items] : result.items));
        setTotal(result.total);
        setPage(nextPage);
        setError(null);
      } catch (e) {
        setError(errText(e, t("mer.adminOps.historyLoadFailed")));
      } finally {
        setLoading(false);
      }
    },
    [orgId, objectId, objectType, pageSize, t]
  );

  useEffect(() => {
    void load(1, false);
  }, [load]);

  const body = (
    <React.Fragment>
      {events.length === 0 && !loading && !error && (
        <p className="text-muted fs-13 mb-0">
          {t("mer.adminOps.historyEmpty")}
        </p>
      )}
      <div className="acitivity-timeline">
        {groupConsecutiveHistory(events, event => {
          const summary =
            typeof event.after?.summary === "string"
              ? event.after.summary
              : typeof event.metadata?.summary === "string"
                ? event.metadata.summary
                : "";
          return summary
            ? localizeHistorySummary(t, { summary, action: event.action })
            : auditActionLabel(t, event.action);
        }).map(group => {
          const event = group.row;
          const summaryText = group.text;
          return (
          <div key={event.id} className="d-flex mb-3">
            <div className="flex-shrink-0">
              <span className="avatar-xs">
                <span className="avatar-title rounded-circle bg-light text-muted">
                  <i className="ri-history-line" />
                </span>
              </span>
            </div>
            <div className="flex-grow-1 ms-3">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <span className="fw-medium fs-13 text-break">
                  {summaryText}
                </span>
                {group.count > 1 && (
                  <Badge color="light" className="text-muted">
                    {t("mer.merPlatform.repeatedTimes", {
                      count: group.count,
                    })}
                  </Badge>
                )}
                <Badge color="light" className="text-muted">
                  {group.count > 1 &&
                  group.firstAt &&
                  group.lastAt &&
                  group.firstAt !== group.lastAt
                    ? `${fmtTime(group.firstAt)} – ${fmtTime(group.lastAt)}`
                    : fmtTime(event.timestamp)}
                </Badge>
                <span className="text-muted fs-12">
                  {actorLabel(
                    event,
                    t("mer.audit.systemUser"),
                    t("mer.audit.system")
                  )}
                </span>
              </div>
              {(event.changes ?? []).length > 0 && (
                <ul className="list-unstyled mb-0 mt-1 fs-13">
                  {event.changes.map((change, index) => (
                    <li key={`${change.field}-${index}`} className="py-1">
                      <span className="text-muted">
                        {fieldLabel(t, change.field)}:{" "}
                      </span>
                      <span className="text-decoration-line-through text-muted">
                        <ReadableValue value={change.from} />
                      </span>
                      <i className="ri-arrow-right-line align-bottom mx-1 text-muted" />
                      <span className="fw-medium">
                        <ReadableValue value={change.to} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          );
        })}
      </div>
      {loading && (
        <div className="text-center py-2">
          <Spinner size="sm" className="me-2" />
          <span className="text-muted fs-13">
            {t("mer.common.loadingData")}
          </span>
        </div>
      )}
      {error && events.length > 0 && (
        <p className="text-danger fs-13 mb-2">{error}</p>
      )}
      {events.length < total && !loading && (
        <Button
          size="sm"
          color="light"
          onClick={() => void load(page + 1, true)}
        >
          {t("mer.adminOps.historyLoadMore", {
            shown: events.length,
            total,
          })}
        </Button>
      )}
    </React.Fragment>
  );

  if (bare) return body;
  return (
    <RelatedSection
      title={t("mer.adminOps.history")}
      icon="ri-history-line"
      count={total}
      viewAllHref="/modules/audit-activity/audit-logs"
      loading={loading && events.length === 0}
      error={events.length === 0 ? error : null}
      onRetry={() => void load(1, false)}
    >
      {body}
    </RelatedSection>
  );
}
