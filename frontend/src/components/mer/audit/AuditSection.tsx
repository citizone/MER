"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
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
  auditOrgId,
  getAuditEvent,
  getUserTimeline,
  listAuditAlerts,
  queryAuditLogs,
  type AuditAlert,
  type AuditEvent,
} from "@/lib/mer/audit";
import { useTranslation } from "react-i18next";
import { EntityPage } from "@/components/mer/shared/EntityPage";
import { ExportPage } from "@/components/mer/shared/ImportExportPage";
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

/** Readable diff value: no JSON, no raw enum codes. */
function formatChangeValue(
  translate: (key: string, params?: Record<string, string | number>) => string,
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

// ─────────────────────────────────────────────────────────────────────────────
// audit-activity admin screens (frontend Phase 6 — FE-15, system).
// Submenus: audit-logs / alerts / timeline. Read-only by design: the
// audit store is append-only and hash-chained (AUD-01/AUD-05); the
// detail view shows the field-level diff and the chain hashes.
// ─────────────────────────────────────────────────────────────────────────────

const LogsView = () => {
  const { t } = useTranslation();
  const orgId = useOrgId(auditOrgId);
  const [filter, setFilter] = useState({ actorId: "", action: "", objectType: "", objectId: "" });
  const [page, setPage] = useState<PageResult<AuditEvent> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const result = await queryAuditLogs(
        orgId,
        {
          actorId: filter.actorId || undefined,
          action: filter.action || undefined,
          objectType: filter.objectType || undefined,
          objectId: filter.objectId || undefined,
        },
        pageNum,
        20
      );
      setPage(result);
    } catch (e) {
      setError(errText(e, t("mer.audit.couldNotLoadTheAuditLog")));
    }
  }, [orgId, filter, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (event: AuditEvent) => {
    try {
      setSelected(await getAuditEvent(orgId, event.id));
    } catch (e) {
      setError(errText(e, t("mer.audit.couldNotLoadEventDetails")));
    }
  };

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row>
        <Col xl={12}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
                <h5 className="card-title mb-0 flex-grow-1">{t("mer.audit.auditLog")}</h5>
                <Button color="light" onClick={() => setExportOpen(true)}>
                  <i className="ri-download-2-line align-bottom me-1"></i>
                  {t("mer.adminOps.exportOpen")}
                </Button>
              </div>
              <Row className="mb-3">
                {(
                  [
                    ["actorId", t("mer.audit.actorId")],
                    ["action", t("mer.audit.action")],
                    ["objectType", t("mer.audit.objectType")],
                    ["objectId", t("mer.audit.objectId")],
                  ] as const
                ).map(([key, label]) => (
                  <Col md={3} key={key}>
                    <FormGroup className="mb-0">
                      <Label className="fs-12">{label}</Label>
                      <Input
                        bsSize="sm"
                        value={filter[key]}
                        onChange={e => {
                          setFilter({ ...filter, [key]: e.target.value });
                          setPageNum(1);
                        }}
                      />
                    </FormGroup>
                  </Col>
                ))}
              </Row>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.audit.time")}</th>
                    <th>{t("mer.audit.action")}</th>
                    <th>{t("mer.audit.object")}</th>
                    <th>{t("mer.audit.performedBy")}</th>
                    <th>{t("mer.audit.layer")}</th>
                    <th></th>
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
                        {enumLabel(t, ev.objectType)}
                      </td>
                      <td className="fs-12">{ev.actorId ? t("mer.audit.systemUser") : t("mer.audit.system")}</td>
                      <td>{enumLabel(t, ev.tier)}</td>
                      <td>
                        <Button size="sm" color="light" onClick={() => void openDetail(ev)}>
                          
                          {t("mer.audit.details")}
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {(page?.items ?? []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        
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
                <p className="fs-13 mb-2">
                  <strong>{auditActionLabel(t, selected.action)}</strong> · {fmtTime(selected.timestamp)}
                  
                </p>
                <h6>{t("mer.audit.fieldChanges")}</h6>
                {selected.changes.length === 0 ? (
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
                {selected.objectId && (
                  <div className="mt-3">
                    <EntityHistory
                      orgId={orgId}
                      objectId={selected.objectId}
                      objectType={selected.objectType}
                    />
                  </div>
                )}
          </React.Fragment>
        )}
      </EntityPage>

      <ExportPage
        isOpen={exportOpen}
        title={`${t("mer.adminOps.exportTitle")} — ${t("mer.audit.auditLog")}`}
        filename="mer-audit-logs.csv"
        columns={[
          { key: "time", label: t("mer.audit.time"), value: (ev: AuditEvent) => fmtTime(ev.timestamp) },
          { key: "action", label: t("mer.audit.action"), value: (ev: AuditEvent) => auditActionLabel(t, ev.action) },
          { key: "object", label: t("mer.audit.object"), value: (ev: AuditEvent) => enumLabel(t, ev.objectType) },
          { key: "actor", label: t("mer.audit.performedBy"), value: (ev: AuditEvent) => ev.actorId ? t("mer.audit.systemUser") : t("mer.audit.system") },
          { key: "changes", label: t("mer.audit.fieldChanges"), value: (ev: AuditEvent) => ev.changes.map(c => fieldLabel(t, c.field)).join(", ") },
        ]}
        fetchRows={async () => {
          const all: AuditEvent[] = [];
          for (let p = 1; p <= 50; p++) {
            const chunk = await queryAuditLogs(
              orgId,
              {
                actorId: filter.actorId || undefined,
                action: filter.action || undefined,
                objectType: filter.objectType || undefined,
                objectId: filter.objectId || undefined,
              },
              p,
              100
            );
            all.push(...chunk.items);
            if (all.length >= chunk.total || chunk.items.length === 0)
              break;
          }
          return all;
        }}
        onClose={() => setExportOpen(false)}
      />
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
  }, [orgId, pageNum]);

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
                    {enumLabel(t, a.objectType)}
                  </td>
                  <td className="fs-12">{a.actorId ? t("mer.audit.systemUser") : t("mer.audit.system")}</td>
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
                    {enumLabel(t, ev.objectType)}
                  </td>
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
