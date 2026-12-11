"use client";

import { useTranslation } from "react-i18next";
import { matchesSearch } from "@/lib/mer/text";
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, Card, CardBody, Input, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  approveExchange, completeClaim, createCenter, createClaim, createClaimSurvey,
  createTicketFromConversation, diagnoseClaim, getPolicy, listCenters,
  listClaims, listPacks, listSerials, listTickets, lookupWarranty,
  registerSerial, rejectClaim, replySuggestions, sellExtendedWarranty,
  slaAlerts, startRepair, supportOrgId, surveySummary, updatePolicy,
  type ExtendedWarrantyPack, type ReplySuggestion, type SerialRecord,
  type SlaAlert, type SupportTicket, type SurveySummary, type WarrantyCenter,
  type WarrantyClaim, type WarrantyLookup, type WarrantyPolicy,
} from "@/lib/mer/support";
import {
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, PHONE_RE,
  StatusPill, ValidatedInput, countBy, newestFirst, sanitizePhone,
  sumBy, type ConfirmState,
} from "../documents/bizKit";

// Support & warranty: claim workflow (report → diagnose → repair →
// complete / reject / exchange), serial registry + warranty lookup by
// serial or phone, extended-warranty packs, service centers, exchange
// policy, support tickets with SLA alerts and satisfaction summary.
// Claim/ticket numbers and serials are business codes; internal ids
// are never shown. Ticket status transitions have no backend endpoint
// yet, so tickets are create/list only (no invented client transitions).

const CLAIM_STATUS = {
  reported: { labelKey: "mer.support.reported2", color: "warning" as const },
  diagnosed: { labelKey: "mer.support.diagnosed", color: "info" as const },
  "in-repair": { labelKey: "mer.support.inRepair", color: "primary" as const },
  done: { labelKey: "mer.support.done", color: "success" as const },
  rejected: { labelKey: "mer.support.rejected", color: "danger" as const },
};
const ISSUE_TYPE: Record<string, { labelKey: string }> = {
  "manufacturer-defect": { labelKey: "mer.support.manufacturerDefect" },
  accidental: { labelKey: "mer.support.accidentalDamage" },
  wear: { labelKey: "mer.support.wear" },
  other: { labelKey: "mer.support.other" },
};
const SERIAL_STATUS = {
  active: { labelKey: "mer.support.active2", color: "success" as const },
  exchanged: { labelKey: "mer.support.exchanged", color: "info" as const },
  retired: { labelKey: "mer.support.retired", color: "secondary" as const },
  "in-warranty": { labelKey: "mer.support.inWarranty", color: "success" as const },
  expired: { labelKey: "mer.support.expired", color: "danger" as const },
};
const TICKET_STATUS = {
  open: { labelKey: "mer.support.open", color: "warning" as const },
  "in-progress": { labelKey: "mer.support.inProgress", color: "info" as const },
  resolved: { labelKey: "mer.support.resolved", color: "success" as const },
  closed: { labelKey: "mer.support.closed", color: "secondary" as const },
};
const PRIORITY: Record<string, { labelKey: string; color: "secondary" | "info" | "warning" | "danger" }> = {
  low: { labelKey: "mer.support.low", color: "secondary" },
  normal: { labelKey: "mer.support.normal", color: "info" },
  high: { labelKey: "mer.support.high", color: "warning" },
  urgent: { labelKey: "mer.support.urgent", color: "danger" },
};

function useSupport() {
  const { t } = useTranslation();
  const orgId = supportOrgId();
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [serials, setSerials] = useState<SerialRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [centers, setCenters] = useState<WarrantyCenter[]>([]);
  const [packs, setPacks] = useState<ExtendedWarrantyPack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [cl, se, ti, ce, pa] = await Promise.all([
        listClaims(orgId, {}, 1, 100), listSerials(orgId, {}, 1, 100),
        listTickets(orgId, {}, 1, 100), listCenters(orgId, 1, 100),
        listPacks(orgId, {}, 1, 100),
      ]);
      setClaims(newestFirst(cl.items));
      setSerials(newestFirst(se.items));
      setTickets(newestFirst(ti.items));
      setCenters(newestFirst(ce.items));
      setPacks(newestFirst(pa.items));
    } catch (e) {
      setError(errText(e, t("mer.support.couldNotLoadWarrantyData")));
    } finally { setLoading(false); }
  }, [orgId]);
  useEffect(() => { void load(); }, [load]);
  const serialOf = useCallback(
    (id: string) => serials.find(s => s.id === id)?.serial ?? "—", [serials]);
  const centerName = useCallback(
    (id?: string) => centers.find(c => c.id === id)?.name ?? "—", [centers]);
  return { orgId, claims, serials, tickets, centers, packs, loading, error, load, serialOf, centerName };
}
type SupportData = ReturnType<typeof useSupport>;

function Dashboard({ data }: { data: SupportData }) {
  const { t } = useTranslation();
  const byStatus = countBy(data.claims, c => c.status);
  return (
    <KpiDashboard
      kpis={[
        { label: t("mer.support.warrantyClaims"), value: data.claims.length, icon: "ri-shield-check-line", color: "primary" },
        { label: t("mer.support.inProgress"),
          value: data.claims.filter(c => c.status !== "done" && c.status !== "rejected").length,
          icon: "ri-tools-line", color: "warning" },
        { label: t("mer.support.warrantyCostCovered"),
          value: fmtVnd(sumBy(data.claims, c => c.coveredAmount)), icon: "ri-money-dollar-circle-line", color: "success" },
        { label: t("mer.support.openSupportTickets"),
          value: data.tickets.filter(t => t.status === "open" || t.status === "in-progress").length,
          icon: "ri-customer-service-line", color: "info" },
      ]}
      chartTitle={t("mer.support.claimsByStatus")}
      chart={Object.entries(CLAIM_STATUS).map(([k, v]) => ({
        label: t(v.labelKey), value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Claims ──────────────────────────────────────────────────────────────────
const ClaimsView = () => {
  const { t } = useTranslation();
  const data = useSupport();
  const { orgId, claims, centers, loading, error, load, serialOf, centerName } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<WarrantyClaim | null>(null);
  const [diagnosing, setDiagnosing] = useState<WarrantyClaim | null>(null);
  const [completing, setCompleting] = useState<WarrantyClaim | null>(null);
  const [rejecting, setRejecting] = useState<WarrantyClaim | null>(null);
  const [exchanging, setExchanging] = useState<WarrantyClaim | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [suggestions, setSuggestions] = useState<ReplySuggestion[]>([]);
  const filtered = claims.filter(c => (!status || c.status === status) &&
    matchesSearch(search, c.number, c.issue, serialOf(c.serialId)));

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.support.warrantyClaims")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.support.searchClaimNumberSerialIssue")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.support.newClaim")}
        emptyTitle={t("mer.support.noWarrantyClaimsYet")}
        onRowClick={setSelected} rowKey={c => c.id}
        toolbar={
          <Input type="select" style={{ width: 200 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.support.filterByStatus")}>
            <option value="">{t("mer.support.allStatuses")}</option>
            {Object.entries(CLAIM_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{t(v.labelKey)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: t("mer.support.claimNo"), render: c => <span className="fw-medium">{c.number}</span> },
          { key: "serial", header: "Serial / IMEI", render: c => serialOf(c.serialId) },
          { key: "issue", header: t("mer.support.reportedIssue"), render: c => c.issue },
          { key: "warranty", header: t("mer.support.coverage"),
            render: c => c.inWarranty
              ? <Badge color="success">{t("mer.support.inWarranty")}</Badge>
              : <Badge color="danger">{t("mer.support.expired")}</Badge> },
          { key: "reported", header: t("mer.support.reported"), render: c => fmtTime(c.reportedAt) },
          { key: "status", header: t("mer.support.status"), render: c => <StatusPill status={c.status} map={CLAIM_STATUS} /> },
          { key: "actions", header: "", render: c => (
            <CrudRowActions actions={[
              { label: t("mer.support.diagnose"), icon: "ri-stethoscope-line",
                hidden: c.status !== "reported", onClick: () => setDiagnosing(c) },
              { label: t("mer.support.startRepair"), icon: "ri-tools-line",
                hidden: c.status !== "diagnosed",
                onClick: async () => {
                  try {
                    await startRepair(orgId, c.id);
                    notifySuccess(t("mer.support.repairStarted"));
                    void load();
                  } catch (e) { notifyError(e); }
                } },
              { label: t("mer.support.completeCost"), icon: "ri-checkbox-circle-line",
                hidden: c.status !== "in-repair" && c.status !== "diagnosed",
                onClick: () => setCompleting(c) },
              { label: t("mer.support.approveExchange"), icon: "ri-refresh-line",
                hidden: c.status === "done" || c.status === "rejected",
                onClick: () => setExchanging(c) },
              { label: t("mer.support.rejectClaim"), icon: "ri-close-line", color: "danger",
                hidden: c.status === "done" || c.status === "rejected",
                onClick: () => setRejecting(c) },
              { label: t("mer.support.sendSatisfactionSurvey"), icon: "ri-star-line",
                hidden: c.status !== "done",
                onClick: async () => {
                  try {
                    await createClaimSurvey(orgId, c.id);
                    notifySuccess(t("mer.support.satisfactionSurveyCreated"));
                  } catch (e) { notifyError(e); }
                } },
              { label: t("mer.support.replySuggestions"), icon: "ri-chat-quote-line",
                onClick: async () => {
                  try {
                    const r = await replySuggestions(orgId, c.issue);
                    setSuggestions(r.suggestions);
                    if (r.suggestions.length === 0)
                      notifySuccess(t("mer.support.noSimilarResolvedCaseYet"));
                  } catch (e) { notifyError(e); }
                } },
            ]} />
          ) },
        ]}
      />
      {suggestions.length > 0 && (
        <Card><CardBody>
          <h5 className="card-title mb-3">{t("mer.support.replySuggestionsFromSimilarCases")}</h5>
          {suggestions.map((s, i) => (
            <div key={i} className="border rounded p-2 mb-2">
              <div className="fw-medium">{s.number} · {s.issue}</div>
              <div className="text-muted fs-13">{s.suggestedReply}</div>
            </div>
          ))}
        </CardBody></Card>
      )}
      <CrudFormModal isOpen={createOpen} title={t("mer.support.newWarrantyClaim")}
        submitLabel={t("mer.support.createClaim")} onClose={() => setCreateOpen(false)}
        initialValues={{ serial: "", issue: "", issueType: "manufacturer-defect", centerId: "" }}
        fields={[
          { name: "serial", label: "Serial / IMEI", required: true, col: 6 },
          { name: "issueType", label: t("mer.support.issueType"), type: "select", col: 6,
            options: Object.entries(ISSUE_TYPE).map(([k, v]) => ({ value: k, label: t(v.labelKey) })) },
          { name: "issue", label: t("mer.support.reportedIssue"), required: true },
          { name: "centerId", label: t("mer.support.serviceCenter"), type: "select",
            options: [{ value: "", label: t("mer.support.unassigned") },
              ...centers.map(c => ({ value: c.id, label: c.name }))] },
        ]}
        onSubmit={async v => {
          await createClaim(orgId, {
            serial: String(v.serial), issue: String(v.issue),
            issueType: String(v.issueType) as WarrantyClaim["issueType"],
            centerId: String(v.centerId) || undefined,
          });
          notifySuccess(t("mer.support.warrantyClaimCreated"));
          void load();
        }} />
      <CrudFormModal isOpen={!!diagnosing} title={t("mer.support.diagnoseClaim")}
        submitLabel={t("mer.support.saveDiagnosis")} onClose={() => setDiagnosing(null)}
        initialValues={{ diagnosis: "", estimatedCost: "" }}
        fields={[
          { name: "diagnosis", label: t("mer.support.diagnosis"), type: "textarea", required: true },
          { name: "estimatedCost", label: t("mer.support.estimatedCost"),
            type: "number", min: 0 },
        ]}
        onSubmit={async v => {
          if (!diagnosing) return;
          await diagnoseClaim(orgId, diagnosing.id, {
            diagnosis: String(v.diagnosis),
            estimatedCost: v.estimatedCost ? Number(v.estimatedCost) : undefined,
          });
          notifySuccess(t("mer.support.diagnosisSaved"));
          void load();
        }} />
      <CrudFormModal isOpen={!!completing} title={t("mer.support.completeRepair")}
        submitLabel={t("mer.support.complete")} onClose={() => setCompleting(null)}
        initialValues={{ actualCost: "" }}
        fields={[
          { name: "actualCost", label: t("mer.support.actualCost"),
            type: "number", required: true, min: 0,
            helpText: completing?.inWarranty
              ? t("mer.support.inWarrantyCoveredAmountIsCalculatedBy")
              : t("mer.support.outOfWarrantyCustomerPaysInFull") },
        ]}
        onSubmit={async v => {
          if (!completing) return;
          await completeClaim(orgId, completing.id, Number(v.actualCost));
          notifySuccess(t("mer.support.repairCompleted"));
          void load();
        }} />
      <CrudFormModal isOpen={!!rejecting} title={t("mer.support.rejectClaim")}
        submitLabel={t("mer.support.reject")} onClose={() => setRejecting(null)}
        initialValues={{ reason: "" }}
        fields={[
          { name: "reason", label: t("mer.support.rejectionReason"), type: "textarea", required: true },
        ]}
        onSubmit={async v => {
          if (!rejecting) return;
          await rejectClaim(orgId, rejecting.id, String(v.reason));
          notifySuccess(t("mer.support.claimRejected"));
          void load();
        }} />
      <CrudFormModal isOpen={!!exchanging} title={t("mer.support.approveExchange")}
        submitLabel={t("mer.support.exchange")} onClose={() => setExchanging(null)}
        initialValues={{ replacementSerial: "" }}
        fields={[
          { name: "replacementSerial", label: t("mer.support.replacementSerial"), required: true,
            helpText: t("mer.support.theOldUnitRetiresTheReplacementInherits") },
        ]}
        onSubmit={async v => {
          if (!exchanging) return;
          await approveExchange(orgId, exchanging.id, String(v.replacementSerial));
          notifySuccess(t("mer.support.deviceExchanged"));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${t("mer.support.claim")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            ["Serial / IMEI", serialOf(selected.serialId)],
            [t("mer.support.serviceCenter"), centerName(selected.centerId)],
            [t("mer.support.reportedIssue"), selected.issue],
            [t("mer.support.issueType"),
              (ISSUE_TYPE[selected.issueType] ? t(ISSUE_TYPE[selected.issueType].labelKey) : selected.issueType)],
            [t("mer.support.diagnosis2"), selected.diagnosis ?? "—"],
            [t("mer.support.estimatedCost2"), fmtVnd(selected.estimatedCost)],
            [t("mer.support.actualCost2"),
              selected.actualCost === undefined ? "—" : fmtVnd(selected.actualCost)],
            [t("mer.support.coveredAmount"), fmtVnd(selected.coveredAmount)],
            [t("mer.support.customerCharge"), fmtVnd(selected.customerCharge)],
            [t("mer.support.status"), <StatusPill key="s" status={selected.status} map={CLAIM_STATUS} />],
            [t("mer.support.reported"), fmtTime(selected.reportedAt)],
            [t("mer.support.completed"), fmtTime(selected.completedAt)],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Tickets ─────────────────────────────────────────────────────────────────
const TicketsView = () => {
  const { t } = useTranslation();
  const data = useSupport();
  const { orgId, tickets, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [alerts, setAlerts] = useState<SlaAlert[]>([]);
  const [summary, setSummary] = useState<SurveySummary | null>(null);
  const filtered = tickets.filter(t => (!status || t.status === status) &&
    matchesSearch(search, t.number, t.subject));

  useEffect(() => {
    slaAlerts(orgId, 4).then(r => setAlerts(r.alerts)).catch(() => setAlerts([]));
    surveySummary(orgId).then(setSummary).catch(() => setSummary(null));
  }, [orgId, tickets]);

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      {alerts.length > 0 && (
        <Alert color="warning">
          {t("mer.support.ticketsArePastTheirSlaDeadlineAre", { v0: alerts.filter(a => a.overdue).length, v1: alerts.length })}
        </Alert>
      )}
      {summary && summary.total > 0 && (
        <Alert color="info">
          {t("mer.support.satisfactionSurveysSubmitted", { v0: summary.submitted, v1: summary.total, v2: summary.averageScore !== null ? t("mer.support.averageScore5", { v0: summary.averageScore }) : "" })}
        </Alert>
      )}
      <CrudDataTable
        title={t("mer.support.supportTickets")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.support.searchTicketNumberOrSubject")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.support.newTicket")}
        emptyTitle={t("mer.support.noSupportTicketsYet")}
        onRowClick={setSelected} rowKey={t => t.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.support.filterByStatus")}>
            <option value="">{t("mer.support.allStatuses")}</option>
            {Object.entries(TICKET_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{t(v.labelKey)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: t("mer.support.ticketNo"), render: t => <span className="fw-medium">{t.number}</span> },
          { key: "subject", header: t("mer.support.subject"), render: t => t.subject },
          { key: "priority", header: t("mer.support.priority"),
            render: tRow => <Badge color={PRIORITY[tRow.priority].color}>
              {t(PRIORITY[tRow.priority].labelKey)}</Badge> },
          { key: "sla", header: t("mer.support.slaDeadline"),
            render: t => (
              <span className={t.slaDueAt < Date.now() && t.status !== "resolved" && t.status !== "closed" ? "text-danger fw-medium" : ""}>
                {fmtTime(t.slaDueAt)}
              </span>
            ) },
          { key: "created", header: t("mer.support.created"), render: t => fmtTime(t.createdAt) },
          { key: "status", header: t("mer.support.status"), render: t => <StatusPill status={t.status} map={TICKET_STATUS} /> },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.support.newSupportTicket")}
        submitLabel={t("mer.support.createTicket")} onClose={() => setCreateOpen(false)}
        initialValues={{ conversationCode: "", subject: "", priority: "normal", customerCode: "" }}
        fields={[
          { name: "conversationCode", label: t("mer.support.customerConversationCode"),
            required: true, col: 6 },
          { name: "customerCode", label: t("mer.support.customerCode"), col: 6 },
          { name: "subject", label: t("mer.support.subject2"), required: true },
          { name: "priority", label: t("mer.support.priority2"), type: "select", col: 6,
            options: Object.entries(PRIORITY).map(([k, v]) => ({ value: k, label: t(v.labelKey) })) },
        ]}
        onSubmit={async v => {
          await createTicketFromConversation(orgId, {
            conversationId: String(v.conversationCode),
            subject: String(v.subject),
            priority: String(v.priority) as SupportTicket["priority"],
            customerId: String(v.customerCode) || undefined,
          });
          notifySuccess(t("mer.support.supportTicketCreated"));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${t("mer.support.ticket")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [t("mer.support.subject3"), selected.subject],
            [t("mer.support.priority"), t(PRIORITY[selected.priority].labelKey)],
            [t("mer.support.slaDeadline"), fmtTime(selected.slaDueAt)],
            [t("mer.support.status"), <StatusPill key="s" status={selected.status} map={TICKET_STATUS} />],
            [t("mer.support.created"), fmtTime(selected.createdAt)],
          ]} />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Serials + lookup ────────────────────────────────────────────────────────
const SerialsView = () => {
  const { t } = useTranslation();
  const data = useSupport();
  const { orgId, serials, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<SerialRecord | null>(null);
  const [extending, setExtending] = useState<SerialRecord | null>(null);
  const [lookupSerial, setLookupSerial] = useState("");
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookupResults, setLookupResults] = useState<WarrantyLookup[]>([]);
  const filtered = serials.filter(s => (!status || s.status === status) &&
    matchesSearch(search, s.serial, s.sku, s.category));

  const doLookup = async () => {
    try {
      const r = await lookupWarranty(orgId, {
        serial: lookupSerial.trim().replace(/\s+/g, " ") || undefined,
        phone: lookupPhone.trim().replace(/\s+/g, " ") || undefined,
      });
      setLookupResults(r.results);
      if (r.results.length === 0)
        notifySuccess(t("mer.support.noMatchingWarrantyRecord"));
    } catch (e) {
      notifyError(e, t("mer.support.couldNotLookUpWarranty"));
    }
  };

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{t("mer.support.warrantyLookup")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: "min(240px, 100%)" }}>
            <ValidatedInput label="Serial / IMEI" value={lookupSerial} onChange={setLookupSerial} />
          </div>
          <div style={{ minWidth: 220 }}>
            <ValidatedInput label={t("mer.support.orCustomerPhone")}
              type="tel" value={lookupPhone} sanitize={sanitizePhone}
              onChange={setLookupPhone}
              validate={v => (!v || PHONE_RE.test(v) ? null
                : t("mer.support.phoneNumberFormatIsInvalid"))} />
          </div>
          <Button color="primary" className="mb-3"
            disabled={!lookupSerial.trim() && !PHONE_RE.test(lookupPhone.trim())}
            onClick={() => void doLookup()}>
            {t("mer.support.lookUp")}
          </Button>
        </div>
        {lookupResults.map(r => (
          <div key={r.serial.id} className="border rounded p-3 mb-2">
            <div className="d-flex gap-2 align-items-center flex-wrap">
              <span className="fw-medium">{r.serial.serial}</span>
              <span>{r.serial.sku}</span>
              <StatusPill status={r.coverage} map={SERIAL_STATUS} />
              <span className="text-muted fs-13">
                {t("mer.support.expires")} {fmtTime(r.serial.warrantyExpiresAt)} ·{" "}
                {r.claims.length} {t("mer.support.claims")}
              </span>
            </div>
          </div>
        ))}
      </CardBody></Card>
      <CrudDataTable
        title={t("mer.support.soldSerials")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.support.searchSerialOrSku")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.support.registerSerial")}
        emptyTitle={t("mer.support.noSerialsYet")}
        onRowClick={setSelected} rowKey={s => s.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.support.filterByStatus")}>
            <option value="">{t("mer.support.allStatuses")}</option>
            {["active", "exchanged", "retired"].map(k => (
              <option key={k} value={k}>
                {t(SERIAL_STATUS[k as keyof typeof SERIAL_STATUS].labelKey)}
              </option>))}
          </Input>
        }
        columns={[
          { key: "serial", header: "Serial / IMEI", render: s => <span className="fw-medium">{s.serial}</span> },
          { key: "sku", header: "SKU", render: s => s.sku },
          { key: "sold", header: t("mer.support.sold"), render: s => fmtTime(s.soldAt) },
          { key: "expires", header: t("mer.support.warrantyExpires"), render: s => fmtTime(s.warrantyExpiresAt) },
          { key: "status", header: t("mer.support.status"), render: s => <StatusPill status={s.status} map={SERIAL_STATUS} /> },
          { key: "actions", header: "", render: s => (
            <CrudRowActions actions={[
              { label: t("mer.support.sellExtendedWarranty"),
                icon: "ri-shield-star-line", hidden: s.status !== "active",
                onClick: () => setExtending(s) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.support.registerSerial")}
        submitLabel={t("mer.support.register")} onClose={() => setCreateOpen(false)}
        initialValues={{ serial: "", sku: "", category: "", warrantyMonths: "12", customerCode: "" }}
        fields={[
          { name: "serial", label: "Serial / IMEI", required: true, col: 6 },
          { name: "sku", label: "SKU", required: true, col: 6, pattern: CODE_RE,
            patternMessage: t("mer.support.skuMayContainLettersDigitsDotsAnd") },
          { name: "category", label: t("mer.support.productCategory"), col: 6 },
          { name: "warrantyMonths", label: t("mer.support.warrantyMonths"),
            type: "number", min: 0, max: 120, col: 6 },
          { name: "customerCode", label: t("mer.support.customerCode"), col: 6 },
        ]}
        onSubmit={async v => {
          await registerSerial(orgId, {
            serial: String(v.serial), sku: String(v.sku),
            category: String(v.category) || undefined,
            warrantyMonths: Number(v.warrantyMonths),
            customerId: String(v.customerCode) || undefined,
          });
          notifySuccess(t("mer.support.serialRegistered"));
          void load();
        }} />
      <CrudFormModal isOpen={!!extending}
        title={t("mer.support.sellExtendedWarranty")}
        submitLabel={t("mer.support.sellPack")} onClose={() => setExtending(null)}
        initialValues={{ extraMonths: "12", fee: "" }}
        fields={[
          { name: "extraMonths", label: t("mer.support.extraMonths"),
            type: "number", required: true, min: 1, max: 60, col: 6 },
          { name: "fee", label: t("mer.support.packFee"),
            type: "number", required: true, min: 0, col: 6 },
        ]}
        onSubmit={async v => {
          if (!extending) return;
          await sellExtendedWarranty(orgId, extending.id, {
            extraMonths: Number(v.extraMonths), fee: Number(v.fee),
          });
          notifySuccess(t("mer.support.extendedWarrantySold"));
          void load();
        }} />
      <DetailModal isOpen={!!selected} title={selected?.serial ?? ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            ["SKU", selected.sku],
            [t("mer.support.category"), selected.category ?? "—"],
            [t("mer.support.sold"), fmtTime(selected.soldAt)],
            [t("mer.support.warrantyTerm"),
              `${selected.warrantyMonths} ${t("mer.support.months")}`],
            [t("mer.support.warrantyExpires"), fmtTime(selected.warrantyExpiresAt)],
            [t("mer.support.status"), <StatusPill key="s" status={selected.status} map={SERIAL_STATUS} />],
          ]} />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Centers ─────────────────────────────────────────────────────────────────
const CentersView = () => {
  const { t } = useTranslation();
  const data = useSupport();
  const { orgId, centers, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const filtered = centers.filter(c => matchesSearch(search, c.name, c.address));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.support.serviceCenters")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.support.searchCenterOrAddress")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.support.addCenter")}
        emptyTitle={t("mer.support.noServiceCentersYet")}
        rowKey={c => c.id}
        columns={[
          { key: "name", header: t("mer.support.center"), render: c => <span className="fw-medium">{c.name}</span> },
          { key: "address", header: t("mer.support.address"), render: c => c.address ?? "—" },
          { key: "active", header: t("mer.support.status"),
            render: c => c.active
              ? <Badge color="success">{t("mer.support.active")}</Badge>
              : <Badge color="secondary">{t("mer.support.inactive")}</Badge> },
          { key: "created", header: t("mer.support.created"), render: c => fmtTime(c.createdAt) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.support.addServiceCenter")}
        submitLabel={t("mer.support.addCenter")} onClose={() => setCreateOpen(false)}
        initialValues={{ name: "", address: "" }}
        fields={[
          { name: "name", label: t("mer.support.centerName"), required: true },
          { name: "address", label: t("mer.support.address") },
        ]}
        onSubmit={async v => {
          await createCenter(orgId, {
            name: String(v.name), address: String(v.address) || undefined,
          });
          notifySuccess(t("mer.support.serviceCenterAdded"));
          void load();
        }} />
    </React.Fragment>
  );
};

// ── Packs ───────────────────────────────────────────────────────────────────
const PacksView = () => {
  const { t } = useTranslation();
  const data = useSupport();
  const { packs, loading, error, serialOf } = data;
  const [search, setSearch] = useState("");
  const filtered = packs.filter(p => matchesSearch(search, serialOf(p.serialId)));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.support.extendedWarrantyPacksSold")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.support.searchSerial")}
        emptyTitle={t("mer.support.noExtendedWarrantyPacksSoldYet")}
        emptyHint={t("mer.support.sellPacksFromTheSerialImeiScreen")}
        rowKey={p => p.id}
        columns={[
          { key: "serial", header: "Serial / IMEI", render: p => <span className="fw-medium">{serialOf(p.serialId)}</span> },
          { key: "months", header: t("mer.support.extraMonths2"), render: p => p.extraMonths },
          { key: "fee", header: t("mer.support.packFee2"), render: p => fmtVnd(p.fee) },
          { key: "sold", header: t("mer.support.sold2"), render: p => fmtTime(p.soldAt) },
        ]}
      />
    </React.Fragment>
  );
};

// ── Policy ──────────────────────────────────────────────────────────────────
const PolicyView = () => {
  const { t } = useTranslation();
  const data = useSupport();
  const { orgId, error } = data;
  const [policy, setPolicy] = useState<WarrantyPolicy | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const loadPolicy = useCallback(async () => {
    try { setPolicy(await getPolicy(orgId)); }
    catch (e) { notifyError(e, t("mer.support.couldNotLoadWarrantyPolicy")); }
  }, [orgId]);
  useEffect(() => { void loadPolicy(); }, [loadPolicy]);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{t("mer.support.warrantyExchangePolicy")}</h5>
        <DetailRows rows={[
          [t("mer.support.defaultExchangeWindow"),
            policy ? `${policy.exchangeWindowDays} ${t("mer.support.days")}` : "—"],
          ...Object.entries(policy?.categoryExchangeWindows ?? {}).map(([category, days]) => [
            `${t("mer.support.exchangeWindow")} ${category}`,
            `${days} ${t("mer.support.days")}`,
          ] as [string, React.ReactNode]),
          [t("mer.support.updated"), fmtTime(policy?.updatedAt)],
        ]} />
        <Button color="primary" className="mt-3" onClick={() => setEditOpen(true)}>
          {t("mer.support.adjustPolicy")}
        </Button>
      </CardBody></Card>
      <CrudFormModal isOpen={editOpen}
        title={t("mer.support.adjustExchangePolicy")}
        submitLabel={t("mer.support.savePolicy")}
        onClose={() => setEditOpen(false)}
        initialValues={{
          exchangeWindowDays: String(policy?.exchangeWindowDays ?? 30),
          category: "", categoryDays: "",
        }}
        fields={[
          { name: "exchangeWindowDays", label: t("mer.support.defaultExchangeWindowDays"),
            type: "number", required: true, min: 0, max: 365, col: 6 },
          { name: "category", label: t("mer.support.categoryOverride"), col: 6 },
          { name: "categoryDays", label: t("mer.support.categoryExchangeWindowDays"),
            type: "number", min: 0, max: 365, col: 6,
            validate: (v, values) => values.category && !v
              ? t("mer.support.enterDaysForTheChosenCategory") : null },
        ]}
        onSubmit={async v => {
          const windows = { ...(policy?.categoryExchangeWindows ?? {}) };
          if (v.category && v.categoryDays)
            windows[String(v.category)] = Number(v.categoryDays);
          await updatePolicy(orgId, {
            exchangeWindowDays: Number(v.exchangeWindowDays),
            categoryExchangeWindows: windows,
          });
          notifySuccess(t("mer.support.warrantyPolicySaved"));
          void loadPolicy();
        }} />
    </React.Fragment>
  );
};

const SupportSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={t("mer.support.supportWarranty")}
        pageTitle={t("mer.support.operations")} />
      {section === "claims" && <ClaimsView />}
      {(section === "tickets" || section === "sla-alerts" || section === "surveys") && <TicketsView />}
      {(section === "serials" || section === "lookup") && <SerialsView />}
      {section === "centers" && <CentersView />}
      {section === "packs" && <PacksView />}
      {section === "policy" && <PolicyView />}
    </div></div>
  );
};

export default SupportSection;
