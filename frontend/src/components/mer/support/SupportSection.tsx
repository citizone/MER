"use client";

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
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, L, PHONE_RE,
  StatusPill, ValidatedInput, countBy, matchQuery, newestFirst, sanitizePhone,
  sumBy, useLang, type ConfirmState, type Lang,
} from "../documents/bizKit";

// Support & warranty: claim workflow (report → diagnose → repair →
// complete / reject / exchange), serial registry + warranty lookup by
// serial or phone, extended-warranty packs, service centers, exchange
// policy, support tickets with SLA alerts and satisfaction summary.
// Claim/ticket numbers and serials are business codes; internal ids
// are never shown. Ticket status transitions have no backend endpoint
// yet, so tickets are create/list only (no invented client transitions).

const CLAIM_STATUS = {
  reported: { vi: "Đã tiếp nhận", en: "Reported", color: "warning" as const },
  diagnosed: { vi: "Đã chẩn đoán", en: "Diagnosed", color: "info" as const },
  "in-repair": { vi: "Đang sửa chữa", en: "In repair", color: "primary" as const },
  done: { vi: "Đã hoàn thành", en: "Done", color: "success" as const },
  rejected: { vi: "Đã từ chối bảo hành", en: "Rejected", color: "danger" as const },
};
const ISSUE_TYPE: Record<string, { vi: string; en: string }> = {
  "manufacturer-defect": { vi: "Lỗi nhà sản xuất", en: "Manufacturer defect" },
  accidental: { vi: "Hư hỏng do người dùng", en: "Accidental damage" },
  wear: { vi: "Hao mòn", en: "Wear" },
  other: { vi: "Khác", en: "Other" },
};
const SERIAL_STATUS = {
  active: { vi: "Đang bảo hành", en: "Active", color: "success" as const },
  exchanged: { vi: "Đã đổi máy", en: "Exchanged", color: "info" as const },
  retired: { vi: "Đã ngừng", en: "Retired", color: "secondary" as const },
  "in-warranty": { vi: "Còn bảo hành", en: "In warranty", color: "success" as const },
  expired: { vi: "Hết bảo hành", en: "Expired", color: "danger" as const },
};
const TICKET_STATUS = {
  open: { vi: "Đang mở", en: "Open", color: "warning" as const },
  "in-progress": { vi: "Đang xử lý", en: "In progress", color: "info" as const },
  resolved: { vi: "Đã giải quyết", en: "Resolved", color: "success" as const },
  closed: { vi: "Đã đóng", en: "Closed", color: "secondary" as const },
};
const PRIORITY: Record<string, { vi: string; en: string; color: "secondary" | "info" | "warning" | "danger" }> = {
  low: { vi: "Thấp", en: "Low", color: "secondary" },
  normal: { vi: "Thường", en: "Normal", color: "info" },
  high: { vi: "Cao", en: "High", color: "warning" },
  urgent: { vi: "Khẩn cấp", en: "Urgent", color: "danger" },
};

function useSupport(lang: Lang) {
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
      setError(errText(e, L(lang, "Không tải được dữ liệu bảo hành.", "Could not load warranty data.")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  const serialOf = useCallback(
    (id: string) => serials.find(s => s.id === id)?.serial ?? "—", [serials]);
  const centerName = useCallback(
    (id?: string) => centers.find(c => c.id === id)?.name ?? "—", [centers]);
  return { orgId, claims, serials, tickets, centers, packs, loading, error, load, serialOf, centerName };
}
type SupportData = ReturnType<typeof useSupport>;

function Dashboard({ lang, data }: { lang: Lang; data: SupportData }) {
  const byStatus = countBy(data.claims, c => c.status);
  return (
    <KpiDashboard
      kpis={[
        { label: L(lang, "Yêu cầu bảo hành", "Warranty claims"), value: data.claims.length, icon: "ri-shield-check-line", color: "primary" },
        { label: L(lang, "Đang xử lý", "In progress"),
          value: data.claims.filter(c => c.status !== "done" && c.status !== "rejected").length,
          icon: "ri-tools-line", color: "warning" },
        { label: L(lang, "Chi phí bảo hành chi trả", "Warranty cost covered"),
          value: fmtVnd(sumBy(data.claims, c => c.coveredAmount)), icon: "ri-money-dollar-circle-line", color: "success" },
        { label: L(lang, "Phiếu hỗ trợ đang mở", "Open support tickets"),
          value: data.tickets.filter(t => t.status === "open" || t.status === "in-progress").length,
          icon: "ri-customer-service-line", color: "info" },
      ]}
      chartTitle={L(lang, "Yêu cầu bảo hành theo trạng thái", "Claims by status")}
      chart={Object.entries(CLAIM_STATUS).map(([k, v]) => ({
        label: L(lang, v.vi, v.en), value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Claims ──────────────────────────────────────────────────────────────────
const ClaimsView = () => {
  const lang = useLang();
  const data = useSupport(lang);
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
    matchQuery(search, c.number, c.issue, serialOf(c.serialId)));

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Yêu cầu bảo hành", "Warranty claims")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm số phiếu, serial, lỗi…", "Search claim number, serial, issue…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Tiếp nhận bảo hành", "New claim")}
        emptyTitle={L(lang, "Chưa có yêu cầu bảo hành nào", "No warranty claims yet")}
        onRowClick={setSelected} rowKey={c => c.id}
        toolbar={
          <Input type="select" style={{ width: 200 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {Object.entries(CLAIM_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: L(lang, "Số phiếu", "Claim no."), render: c => <span className="fw-medium">{c.number}</span> },
          { key: "serial", header: "Serial / IMEI", render: c => serialOf(c.serialId) },
          { key: "issue", header: L(lang, "Lỗi khách báo", "Reported issue"), render: c => c.issue },
          { key: "warranty", header: L(lang, "Bảo hành", "Coverage"),
            render: c => c.inWarranty
              ? <Badge color="success">{L(lang, "Còn bảo hành", "In warranty")}</Badge>
              : <Badge color="danger">{L(lang, "Hết bảo hành", "Expired")}</Badge> },
          { key: "reported", header: L(lang, "Tiếp nhận", "Reported"), render: c => fmtTime(c.reportedAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: c => <StatusPill status={c.status} map={CLAIM_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: c => (
            <CrudRowActions actions={[
              { label: L(lang, "Chẩn đoán", "Diagnose"), icon: "ri-stethoscope-line",
                hidden: c.status !== "reported", onClick: () => setDiagnosing(c) },
              { label: L(lang, "Bắt đầu sửa chữa", "Start repair"), icon: "ri-tools-line",
                hidden: c.status !== "diagnosed",
                onClick: async () => {
                  try {
                    await startRepair(orgId, c.id);
                    notifySuccess(L(lang, "Đã bắt đầu sửa chữa.", "Repair started."));
                    void load();
                  } catch (e) { notifyError(e); }
                } },
              { label: L(lang, "Hoàn thành & tính chi phí", "Complete & cost"), icon: "ri-checkbox-circle-line",
                hidden: c.status !== "in-repair" && c.status !== "diagnosed",
                onClick: () => setCompleting(c) },
              { label: L(lang, "Duyệt đổi máy mới", "Approve exchange"), icon: "ri-refresh-line",
                hidden: c.status === "done" || c.status === "rejected",
                onClick: () => setExchanging(c) },
              { label: L(lang, "Từ chối bảo hành", "Reject claim"), icon: "ri-close-line", color: "danger",
                hidden: c.status === "done" || c.status === "rejected",
                onClick: () => setRejecting(c) },
              { label: L(lang, "Gửi khảo sát hài lòng", "Send satisfaction survey"), icon: "ri-star-line",
                hidden: c.status !== "done",
                onClick: async () => {
                  try {
                    await createClaimSurvey(orgId, c.id);
                    notifySuccess(L(lang, "Đã tạo khảo sát hài lòng cho khách.", "Satisfaction survey created."));
                  } catch (e) { notifyError(e); }
                } },
              { label: L(lang, "Gợi ý trả lời khách", "Reply suggestions"), icon: "ri-chat-quote-line",
                onClick: async () => {
                  try {
                    const r = await replySuggestions(orgId, c.issue);
                    setSuggestions(r.suggestions);
                    if (r.suggestions.length === 0)
                      notifySuccess(L(lang, "Chưa có trường hợp tương tự đã xử lý.", "No similar resolved case yet."));
                  } catch (e) { notifyError(e); }
                } },
            ]} />
          ) },
        ]}
      />
      {suggestions.length > 0 && (
        <Card><CardBody>
          <h5 className="card-title mb-3">{L(lang, "Gợi ý trả lời từ trường hợp tương tự", "Reply suggestions from similar cases")}</h5>
          {suggestions.map((s, i) => (
            <div key={i} className="border rounded p-2 mb-2">
              <div className="fw-medium">{s.number} · {s.issue}</div>
              <div className="text-muted fs-13">{s.suggestedReply}</div>
            </div>
          ))}
        </CardBody></Card>
      )}
      <CrudFormModal isOpen={createOpen} title={L(lang, "Tiếp nhận bảo hành", "New warranty claim")}
        submitLabel={L(lang, "Tiếp nhận", "Create claim")} onClose={() => setCreateOpen(false)}
        initialValues={{ serial: "", issue: "", issueType: "manufacturer-defect", centerId: "" }}
        fields={[
          { name: "serial", label: "Serial / IMEI", required: true, col: 6 },
          { name: "issueType", label: L(lang, "Loại lỗi", "Issue type"), type: "select", col: 6,
            options: Object.entries(ISSUE_TYPE).map(([k, v]) => ({ value: k, label: L(lang, v.vi, v.en) })) },
          { name: "issue", label: L(lang, "Lỗi khách báo", "Reported issue"), required: true },
          { name: "centerId", label: L(lang, "Trung tâm bảo hành", "Service center"), type: "select",
            options: [{ value: "", label: L(lang, "— Chưa phân công —", "— Unassigned —") },
              ...centers.map(c => ({ value: c.id, label: c.name }))] },
        ]}
        onSubmit={async v => {
          await createClaim(orgId, {
            serial: String(v.serial), issue: String(v.issue),
            issueType: String(v.issueType) as WarrantyClaim["issueType"],
            centerId: String(v.centerId) || undefined,
          });
          notifySuccess(L(lang, "Đã tiếp nhận yêu cầu bảo hành.", "Warranty claim created."));
          void load();
        }} />
      <CrudFormModal isOpen={!!diagnosing} title={L(lang, "Chẩn đoán lỗi", "Diagnose claim")}
        submitLabel={L(lang, "Lưu chẩn đoán", "Save diagnosis")} onClose={() => setDiagnosing(null)}
        initialValues={{ diagnosis: "", estimatedCost: "" }}
        fields={[
          { name: "diagnosis", label: L(lang, "Kết quả chẩn đoán", "Diagnosis"), type: "textarea", required: true },
          { name: "estimatedCost", label: L(lang, "Chi phí dự kiến (₫)", "Estimated cost (₫)"),
            type: "number", min: 0 },
        ]}
        onSubmit={async v => {
          if (!diagnosing) return;
          await diagnoseClaim(orgId, diagnosing.id, {
            diagnosis: String(v.diagnosis),
            estimatedCost: v.estimatedCost ? Number(v.estimatedCost) : undefined,
          });
          notifySuccess(L(lang, "Đã lưu chẩn đoán.", "Diagnosis saved."));
          void load();
        }} />
      <CrudFormModal isOpen={!!completing} title={L(lang, "Hoàn thành sửa chữa", "Complete repair")}
        submitLabel={L(lang, "Hoàn thành", "Complete")} onClose={() => setCompleting(null)}
        initialValues={{ actualCost: "" }}
        fields={[
          { name: "actualCost", label: L(lang, "Chi phí thực tế (₫)", "Actual cost (₫)"),
            type: "number", required: true, min: 0,
            helpText: completing?.inWarranty
              ? L(lang, "Còn bảo hành: hệ thống tính phần được chi trả.", "In warranty: covered amount is calculated by the system.")
              : L(lang, "Hết bảo hành: khách thanh toán toàn bộ.", "Out of warranty: customer pays in full.") },
        ]}
        onSubmit={async v => {
          if (!completing) return;
          await completeClaim(orgId, completing.id, Number(v.actualCost));
          notifySuccess(L(lang, "Đã hoàn thành sửa chữa.", "Repair completed."));
          void load();
        }} />
      <CrudFormModal isOpen={!!rejecting} title={L(lang, "Từ chối bảo hành", "Reject claim")}
        submitLabel={L(lang, "Từ chối", "Reject")} onClose={() => setRejecting(null)}
        initialValues={{ reason: "" }}
        fields={[
          { name: "reason", label: L(lang, "Lý do từ chối", "Rejection reason"), type: "textarea", required: true },
        ]}
        onSubmit={async v => {
          if (!rejecting) return;
          await rejectClaim(orgId, rejecting.id, String(v.reason));
          notifySuccess(L(lang, "Đã từ chối yêu cầu bảo hành.", "Claim rejected."));
          void load();
        }} />
      <CrudFormModal isOpen={!!exchanging} title={L(lang, "Duyệt đổi máy mới", "Approve exchange")}
        submitLabel={L(lang, "Đổi máy", "Exchange")} onClose={() => setExchanging(null)}
        initialValues={{ replacementSerial: "" }}
        fields={[
          { name: "replacementSerial", label: L(lang, "Serial máy thay thế", "Replacement serial"), required: true,
            helpText: L(lang, "Máy cũ sẽ ngừng bảo hành, máy mới kế thừa thời gian còn lại.",
              "The old unit retires; the replacement inherits the remaining warranty.") },
        ]}
        onSubmit={async v => {
          if (!exchanging) return;
          await approveExchange(orgId, exchanging.id, String(v.replacementSerial));
          notifySuccess(L(lang, "Đã đổi máy mới cho khách.", "Device exchanged."));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${L(lang, "Phiếu bảo hành", "Claim")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            ["Serial / IMEI", serialOf(selected.serialId)],
            [L(lang, "Trung tâm bảo hành", "Service center"), centerName(selected.centerId)],
            [L(lang, "Lỗi khách báo", "Reported issue"), selected.issue],
            [L(lang, "Loại lỗi", "Issue type"),
              L(lang, ISSUE_TYPE[selected.issueType]?.vi ?? selected.issueType,
                ISSUE_TYPE[selected.issueType]?.en ?? selected.issueType)],
            [L(lang, "Chẩn đoán", "Diagnosis"), selected.diagnosis ?? "—"],
            [L(lang, "Chi phí dự kiến", "Estimated cost"), fmtVnd(selected.estimatedCost)],
            [L(lang, "Chi phí thực tế", "Actual cost"),
              selected.actualCost === undefined ? "—" : fmtVnd(selected.actualCost)],
            [L(lang, "Bảo hành chi trả", "Covered amount"), fmtVnd(selected.coveredAmount)],
            [L(lang, "Khách thanh toán", "Customer charge"), fmtVnd(selected.customerCharge)],
            [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={CLAIM_STATUS} lang={lang} />],
            [L(lang, "Tiếp nhận", "Reported"), fmtTime(selected.reportedAt)],
            [L(lang, "Hoàn thành", "Completed"), fmtTime(selected.completedAt)],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Tickets ─────────────────────────────────────────────────────────────────
const TicketsView = () => {
  const lang = useLang();
  const data = useSupport(lang);
  const { orgId, tickets, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [alerts, setAlerts] = useState<SlaAlert[]>([]);
  const [summary, setSummary] = useState<SurveySummary | null>(null);
  const filtered = tickets.filter(t => (!status || t.status === status) &&
    matchQuery(search, t.number, t.subject));

  useEffect(() => {
    slaAlerts(orgId, 4).then(r => setAlerts(r.alerts)).catch(() => setAlerts([]));
    surveySummary(orgId).then(setSummary).catch(() => setSummary(null));
  }, [orgId, tickets]);

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      {alerts.length > 0 && (
        <Alert color="warning">
          {L(lang,
            `${alerts.filter(a => a.overdue).length} phiếu đã quá hạn cam kết xử lý, ${alerts.length} phiếu sắp/quá hạn trong 4 giờ tới.`,
            `${alerts.filter(a => a.overdue).length} tickets are past their SLA deadline; ${alerts.length} are due within 4 hours.`)}
        </Alert>
      )}
      {summary && summary.total > 0 && (
        <Alert color="info">
          {L(lang,
            `Khảo sát hài lòng: ${summary.submitted}/${summary.total} khách đã phản hồi${summary.averageScore !== null ? `, điểm trung bình ${summary.averageScore}/5` : ""}.`,
            `Satisfaction surveys: ${summary.submitted}/${summary.total} submitted${summary.averageScore !== null ? `, average ${summary.averageScore}/5` : ""}.`)}
        </Alert>
      )}
      <CrudDataTable
        title={L(lang, "Phiếu hỗ trợ", "Support tickets")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm số phiếu, nội dung…", "Search ticket number or subject…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Tạo phiếu hỗ trợ", "New ticket")}
        emptyTitle={L(lang, "Chưa có phiếu hỗ trợ nào", "No support tickets yet")}
        onRowClick={setSelected} rowKey={t => t.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {Object.entries(TICKET_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: L(lang, "Số phiếu", "Ticket no."), render: t => <span className="fw-medium">{t.number}</span> },
          { key: "subject", header: L(lang, "Nội dung hỗ trợ", "Subject"), render: t => t.subject },
          { key: "priority", header: L(lang, "Ưu tiên", "Priority"),
            render: t => <Badge color={PRIORITY[t.priority].color}>
              {L(lang, PRIORITY[t.priority].vi, PRIORITY[t.priority].en)}</Badge> },
          { key: "sla", header: L(lang, "Hạn cam kết xử lý", "SLA deadline"),
            render: t => (
              <span className={t.slaDueAt < Date.now() && t.status !== "resolved" && t.status !== "closed" ? "text-danger fw-medium" : ""}>
                {fmtTime(t.slaDueAt)}
              </span>
            ) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: t => fmtTime(t.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: t => <StatusPill status={t.status} map={TICKET_STATUS} lang={lang} /> },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Tạo phiếu hỗ trợ", "New support ticket")}
        submitLabel={L(lang, "Tạo phiếu", "Create ticket")} onClose={() => setCreateOpen(false)}
        initialValues={{ conversationCode: "", subject: "", priority: "normal", customerCode: "" }}
        fields={[
          { name: "conversationCode", label: L(lang, "Mã hội thoại khách hàng", "Customer conversation code"),
            required: true, col: 6 },
          { name: "customerCode", label: L(lang, "Mã khách hàng", "Customer code"), col: 6 },
          { name: "subject", label: L(lang, "Nội dung cần hỗ trợ", "Subject"), required: true },
          { name: "priority", label: L(lang, "Mức ưu tiên", "Priority"), type: "select", col: 6,
            options: Object.entries(PRIORITY).map(([k, v]) => ({ value: k, label: L(lang, v.vi, v.en) })) },
        ]}
        onSubmit={async v => {
          await createTicketFromConversation(orgId, {
            conversationId: String(v.conversationCode),
            subject: String(v.subject),
            priority: String(v.priority) as SupportTicket["priority"],
            customerId: String(v.customerCode) || undefined,
          });
          notifySuccess(L(lang, "Đã tạo phiếu hỗ trợ.", "Support ticket created."));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${L(lang, "Phiếu hỗ trợ", "Ticket")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [L(lang, "Nội dung", "Subject"), selected.subject],
            [L(lang, "Ưu tiên", "Priority"), L(lang, PRIORITY[selected.priority].vi, PRIORITY[selected.priority].en)],
            [L(lang, "Hạn cam kết xử lý", "SLA deadline"), fmtTime(selected.slaDueAt)],
            [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={TICKET_STATUS} lang={lang} />],
            [L(lang, "Tạo lúc", "Created"), fmtTime(selected.createdAt)],
          ]} />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Serials + lookup ────────────────────────────────────────────────────────
const SerialsView = () => {
  const lang = useLang();
  const data = useSupport(lang);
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
    matchQuery(search, s.serial, s.sku, s.category));

  const doLookup = async () => {
    try {
      const r = await lookupWarranty(orgId, {
        serial: lookupSerial.trim() || undefined,
        phone: lookupPhone.trim() || undefined,
      });
      setLookupResults(r.results);
      if (r.results.length === 0)
        notifySuccess(L(lang, "Không tìm thấy sản phẩm bảo hành phù hợp.", "No matching warranty record."));
    } catch (e) {
      notifyError(e, L(lang, "Không tra cứu được bảo hành.", "Could not look up warranty."));
    }
  };

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{L(lang, "Tra cứu bảo hành", "Warranty lookup")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: 240 }}>
            <ValidatedInput label="Serial / IMEI" value={lookupSerial} onChange={setLookupSerial} />
          </div>
          <div style={{ minWidth: 220 }}>
            <ValidatedInput label={L(lang, "Hoặc số điện thoại khách", "Or customer phone")}
              type="tel" value={lookupPhone} sanitize={sanitizePhone}
              onChange={setLookupPhone}
              validate={v => (!v || PHONE_RE.test(v) ? null
                : L(lang, "Số điện thoại chưa đúng định dạng.", "Phone number format is invalid."))} />
          </div>
          <Button color="primary" className="mb-3"
            disabled={!lookupSerial.trim() && !PHONE_RE.test(lookupPhone.trim())}
            onClick={() => void doLookup()}>
            {L(lang, "Tra cứu", "Look up")}
          </Button>
        </div>
        {lookupResults.map(r => (
          <div key={r.serial.id} className="border rounded p-3 mb-2">
            <div className="d-flex gap-2 align-items-center flex-wrap">
              <span className="fw-medium">{r.serial.serial}</span>
              <span>{r.serial.sku}</span>
              <StatusPill status={r.coverage} map={SERIAL_STATUS} lang={lang} />
              <span className="text-muted fs-13">
                {L(lang, "Hết bảo hành", "Expires")} {fmtTime(r.serial.warrantyExpiresAt)} ·{" "}
                {r.claims.length} {L(lang, "lượt bảo hành", "claims")}
              </span>
            </div>
          </div>
        ))}
      </CardBody></Card>
      <CrudDataTable
        title={L(lang, "Serial / IMEI đã bán", "Sold serials")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm serial, SKU…", "Search serial or SKU…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Đăng ký serial", "Register serial")}
        emptyTitle={L(lang, "Chưa có serial nào", "No serials yet")}
        onRowClick={setSelected} rowKey={s => s.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {["active", "exchanged", "retired"].map(k => (
              <option key={k} value={k}>
                {L(lang, SERIAL_STATUS[k as keyof typeof SERIAL_STATUS].vi,
                  SERIAL_STATUS[k as keyof typeof SERIAL_STATUS].en)}
              </option>))}
          </Input>
        }
        columns={[
          { key: "serial", header: "Serial / IMEI", render: s => <span className="fw-medium">{s.serial}</span> },
          { key: "sku", header: "SKU", render: s => s.sku },
          { key: "sold", header: L(lang, "Ngày bán", "Sold"), render: s => fmtTime(s.soldAt) },
          { key: "expires", header: L(lang, "Hết bảo hành", "Warranty expires"), render: s => fmtTime(s.warrantyExpiresAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: s => <StatusPill status={s.status} map={SERIAL_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: s => (
            <CrudRowActions actions={[
              { label: L(lang, "Bán gói bảo hành mở rộng", "Sell extended warranty"),
                icon: "ri-shield-star-line", hidden: s.status !== "active",
                onClick: () => setExtending(s) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Đăng ký serial", "Register serial")}
        submitLabel={L(lang, "Đăng ký", "Register")} onClose={() => setCreateOpen(false)}
        initialValues={{ serial: "", sku: "", category: "", warrantyMonths: "12", customerCode: "" }}
        fields={[
          { name: "serial", label: "Serial / IMEI", required: true, col: 6 },
          { name: "sku", label: "SKU", required: true, col: 6, pattern: CODE_RE,
            patternMessage: L(lang, "SKU chỉ gồm chữ, số, dấu chấm/gạch.", "SKU may contain letters, digits, dots and dashes.") },
          { name: "category", label: L(lang, "Danh mục sản phẩm", "Product category"), col: 6 },
          { name: "warrantyMonths", label: L(lang, "Thời hạn bảo hành (tháng)", "Warranty (months)"),
            type: "number", min: 0, max: 120, col: 6 },
          { name: "customerCode", label: L(lang, "Mã khách hàng", "Customer code"), col: 6 },
        ]}
        onSubmit={async v => {
          await registerSerial(orgId, {
            serial: String(v.serial), sku: String(v.sku),
            category: String(v.category) || undefined,
            warrantyMonths: Number(v.warrantyMonths),
            customerId: String(v.customerCode) || undefined,
          });
          notifySuccess(L(lang, "Đã đăng ký serial.", "Serial registered."));
          void load();
        }} />
      <CrudFormModal isOpen={!!extending}
        title={L(lang, "Bán gói bảo hành mở rộng", "Sell extended warranty")}
        submitLabel={L(lang, "Bán gói", "Sell pack")} onClose={() => setExtending(null)}
        initialValues={{ extraMonths: "12", fee: "" }}
        fields={[
          { name: "extraMonths", label: L(lang, "Số tháng bảo hành thêm", "Extra months"),
            type: "number", required: true, min: 1, max: 60, col: 6 },
          { name: "fee", label: L(lang, "Phí gói (₫)", "Pack fee (₫)"),
            type: "number", required: true, min: 0, col: 6 },
        ]}
        onSubmit={async v => {
          if (!extending) return;
          await sellExtendedWarranty(orgId, extending.id, {
            extraMonths: Number(v.extraMonths), fee: Number(v.fee),
          });
          notifySuccess(L(lang, "Đã bán gói bảo hành mở rộng.", "Extended warranty sold."));
          void load();
        }} />
      <DetailModal isOpen={!!selected} title={selected?.serial ?? ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            ["SKU", selected.sku],
            [L(lang, "Danh mục", "Category"), selected.category ?? "—"],
            [L(lang, "Ngày bán", "Sold"), fmtTime(selected.soldAt)],
            [L(lang, "Thời hạn bảo hành", "Warranty term"),
              `${selected.warrantyMonths} ${L(lang, "tháng", "months")}`],
            [L(lang, "Hết bảo hành", "Warranty expires"), fmtTime(selected.warrantyExpiresAt)],
            [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={SERIAL_STATUS} lang={lang} />],
          ]} />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Centers ─────────────────────────────────────────────────────────────────
const CentersView = () => {
  const lang = useLang();
  const data = useSupport(lang);
  const { orgId, centers, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const filtered = centers.filter(c => matchQuery(search, c.name, c.address));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Trung tâm bảo hành", "Service centers")} loading={loading}
        rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm trung tâm, địa chỉ…", "Search center or address…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm trung tâm", "Add center")}
        emptyTitle={L(lang, "Chưa có trung tâm bảo hành nào", "No service centers yet")}
        rowKey={c => c.id}
        columns={[
          { key: "name", header: L(lang, "Tên trung tâm", "Center"), render: c => <span className="fw-medium">{c.name}</span> },
          { key: "address", header: L(lang, "Địa chỉ", "Address"), render: c => c.address ?? "—" },
          { key: "active", header: L(lang, "Trạng thái", "Status"),
            render: c => c.active
              ? <Badge color="success">{L(lang, "Đang hoạt động", "Active")}</Badge>
              : <Badge color="secondary">{L(lang, "Ngừng hoạt động", "Inactive")}</Badge> },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: c => fmtTime(c.createdAt) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm trung tâm bảo hành", "Add service center")}
        submitLabel={L(lang, "Thêm trung tâm", "Add center")} onClose={() => setCreateOpen(false)}
        initialValues={{ name: "", address: "" }}
        fields={[
          { name: "name", label: L(lang, "Tên trung tâm", "Center name"), required: true },
          { name: "address", label: L(lang, "Địa chỉ", "Address") },
        ]}
        onSubmit={async v => {
          await createCenter(orgId, {
            name: String(v.name), address: String(v.address) || undefined,
          });
          notifySuccess(L(lang, "Đã thêm trung tâm bảo hành.", "Service center added."));
          void load();
        }} />
    </React.Fragment>
  );
};

// ── Packs ───────────────────────────────────────────────────────────────────
const PacksView = () => {
  const lang = useLang();
  const data = useSupport(lang);
  const { packs, loading, error, serialOf } = data;
  const [search, setSearch] = useState("");
  const filtered = packs.filter(p => matchQuery(search, serialOf(p.serialId)));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Gói bảo hành mở rộng đã bán", "Extended warranty packs sold")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm serial…", "Search serial…")}
        emptyTitle={L(lang, "Chưa bán gói bảo hành mở rộng nào", "No extended warranty packs sold yet")}
        emptyHint={L(lang, "Bán gói từ màn hình Serial / IMEI.", "Sell packs from the Serial / IMEI screen.")}
        rowKey={p => p.id}
        columns={[
          { key: "serial", header: "Serial / IMEI", render: p => <span className="fw-medium">{serialOf(p.serialId)}</span> },
          { key: "months", header: L(lang, "Tháng bảo hành thêm", "Extra months"), render: p => p.extraMonths },
          { key: "fee", header: L(lang, "Phí gói", "Pack fee"), render: p => fmtVnd(p.fee) },
          { key: "sold", header: L(lang, "Ngày bán gói", "Sold"), render: p => fmtTime(p.soldAt) },
        ]}
      />
    </React.Fragment>
  );
};

// ── Policy ──────────────────────────────────────────────────────────────────
const PolicyView = () => {
  const lang = useLang();
  const data = useSupport(lang);
  const { orgId, error } = data;
  const [policy, setPolicy] = useState<WarrantyPolicy | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const loadPolicy = useCallback(async () => {
    try { setPolicy(await getPolicy(orgId)); }
    catch (e) { notifyError(e, L(lang, "Không tải được chính sách bảo hành.", "Could not load warranty policy.")); }
  }, [orgId, lang]);
  useEffect(() => { void loadPolicy(); }, [loadPolicy]);
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{L(lang, "Chính sách bảo hành & đổi máy", "Warranty & exchange policy")}</h5>
        <DetailRows rows={[
          [L(lang, "Thời hạn đổi máy mặc định", "Default exchange window"),
            policy ? `${policy.exchangeWindowDays} ${L(lang, "ngày", "days")}` : "—"],
          ...Object.entries(policy?.categoryExchangeWindows ?? {}).map(([category, days]) => [
            `${L(lang, "Đổi máy danh mục", "Exchange window —")} ${category}`,
            `${days} ${L(lang, "ngày", "days")}`,
          ] as [string, React.ReactNode]),
          [L(lang, "Cập nhật lúc", "Updated"), fmtTime(policy?.updatedAt)],
        ]} />
        <Button color="primary" className="mt-3" onClick={() => setEditOpen(true)}>
          {L(lang, "Điều chỉnh chính sách", "Adjust policy")}
        </Button>
      </CardBody></Card>
      <CrudFormModal isOpen={editOpen}
        title={L(lang, "Điều chỉnh chính sách đổi máy", "Adjust exchange policy")}
        submitLabel={L(lang, "Lưu chính sách", "Save policy")}
        onClose={() => setEditOpen(false)}
        initialValues={{
          exchangeWindowDays: String(policy?.exchangeWindowDays ?? 30),
          category: "", categoryDays: "",
        }}
        fields={[
          { name: "exchangeWindowDays", label: L(lang, "Thời hạn đổi máy mặc định (ngày)", "Default exchange window (days)"),
            type: "number", required: true, min: 0, max: 365, col: 6 },
          { name: "category", label: L(lang, "Danh mục áp dụng riêng", "Category override"), col: 6 },
          { name: "categoryDays", label: L(lang, "Thời hạn đổi máy cho danh mục (ngày)", "Category exchange window (days)"),
            type: "number", min: 0, max: 365, col: 6,
            validate: (v, values) => values.category && !v
              ? L(lang, "Nhập số ngày cho danh mục đã chọn.", "Enter days for the chosen category.") : null },
        ]}
        onSubmit={async v => {
          const windows = { ...(policy?.categoryExchangeWindows ?? {}) };
          if (v.category && v.categoryDays)
            windows[String(v.category)] = Number(v.categoryDays);
          await updatePolicy(orgId, {
            exchangeWindowDays: Number(v.exchangeWindowDays),
            categoryExchangeWindows: windows,
          });
          notifySuccess(L(lang, "Đã lưu chính sách bảo hành.", "Warranty policy saved."));
          void loadPolicy();
        }} />
    </React.Fragment>
  );
};

const SupportSection = ({ section }: { section: string }) => {
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={L(lang, "Hỗ trợ & bảo hành", "Support & warranty")}
        pageTitle={L(lang, "Vận hành", "Operations")} />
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
