"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, Input, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  assetsOrgId, checkDue, completeTicket, createAsset, createJournalProposal,
  createSchedule, createTicket, getDepreciation, idleAssets,
  lifecycleCost, listAssets, listJournalProposals, listSchedules, listTickets,
  lookupAssetByQr, maintenanceReminders, retireAsset, startTicket, updateAsset,
  type Asset, type DepreciationJournalProposal, type DepreciationSnapshot,
  type IdleAsset, type LifecycleCost, type MaintenanceReminder,
  type MaintenanceSchedule, type MaintenanceTicket,
} from "@/lib/mer/assets";
import {
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, L, StatusPill,
  ValidatedInput, countBy, matchQuery, newestFirst, sumBy, useLang,
  type ConfirmState, type Lang,
} from "../documents/bizKit";

// Assets & maintenance: asset register CRUD with depreciation + lifecycle
// cost detail, maintenance ticket workflow, recurring schedules with due
// check, reminders, idle-asset alerts and depreciation journal proposals
// (proposals only — posting stays with accounting). Asset/ticket codes
// are the business identifiers shown.

const ASSET_STATUS = {
  active: { vi: "Đang sử dụng", en: "In use", color: "success" as const },
  retired: { vi: "Đã thanh lý/ngừng dùng", en: "Retired", color: "secondary" as const },
};
const TICKET_STATUS = {
  reported: { vi: "Đã báo hỏng", en: "Reported", color: "warning" as const },
  "in-progress": { vi: "Đang sửa chữa", en: "In repair", color: "info" as const },
  done: { vi: "Đã hoàn thành", en: "Done", color: "success" as const },
  cancelled: { vi: "Đã huỷ", en: "Cancelled", color: "danger" as const },
  proposed: { vi: "Đề xuất chờ ghi sổ", en: "Proposed", color: "info" as const },
  overdue: { vi: "Quá hạn bảo trì", en: "Overdue", color: "danger" as const },
  "due-soon": { vi: "Sắp đến hạn", en: "Due soon", color: "warning" as const },
};

function useAssets(lang: Lang) {
  const orgId = assetsOrgId();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [a, t, s] = await Promise.all([
        listAssets(orgId, {}, 1, 100), listTickets(orgId, {}, 1, 100),
        listSchedules(orgId, {}, 1, 100),
      ]);
      setAssets(newestFirst(a.items));
      setTickets(newestFirst(t.items));
      setSchedules(newestFirst(s.items));
    } catch (e) {
      setError(errText(e, L(lang, "Không tải được danh sách tài sản.", "Could not load assets.")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  const assetName = useCallback(
    (id: string) => {
      const a = assets.find(x => x.id === id);
      return a ? `${a.code} · ${a.name}` : "—";
    }, [assets]);
  return { orgId, assets, tickets, schedules, loading, error, load, assetName };
}
type AssetsData = ReturnType<typeof useAssets>;

function Dashboard({ lang, data }: { lang: Lang; data: AssetsData }) {
  const byStatus = countBy(data.tickets, t => t.status);
  return (
    <KpiDashboard
      kpis={[
        { label: L(lang, "Tài sản đang sử dụng", "Assets in use"),
          value: data.assets.filter(a => a.status === "active").length, icon: "ri-archive-line", color: "primary" },
        { label: L(lang, "Nguyên giá", "Original cost"),
          value: fmtVnd(sumBy(data.assets, a => a.purchasePrice)), icon: "ri-money-dollar-circle-line", color: "info" },
        { label: L(lang, "Phiếu bảo trì đang mở", "Open maintenance tickets"),
          value: data.tickets.filter(t => t.status === "reported" || t.status === "in-progress").length,
          icon: "ri-tools-line", color: "warning" },
        { label: L(lang, "Chi phí bảo trì đã chi", "Maintenance cost spent"),
          value: fmtVnd(sumBy(data.tickets.filter(t => t.status === "done"), t => t.cost)),
          icon: "ri-wallet-line", color: "success" },
      ]}
      chartTitle={L(lang, "Phiếu bảo trì theo trạng thái", "Maintenance tickets by status")}
      chart={["reported", "in-progress", "done", "cancelled"].map(k => ({
        label: L(lang, TICKET_STATUS[k as keyof typeof TICKET_STATUS].vi,
          TICKET_STATUS[k as keyof typeof TICKET_STATUS].en),
        value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

const assetOptions = (assets: Asset[]) =>
  assets.filter(a => a.status === "active")
    .map(a => ({ value: a.id, label: `${a.code} · ${a.name}` }));

// ── Assets ──────────────────────────────────────────────────────────────────
const AssetsView = () => {
  const lang = useLang();
  const data = useAssets(lang);
  const { orgId, assets, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [selected, setSelected] = useState<Asset | null>(null);
  const [depreciation, setDepreciation] = useState<DepreciationSnapshot | null>(null);
  const [lifecycle, setLifecycle] = useState<LifecycleCost | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [qrPayload, setQrPayload] = useState("");
  const [proposals, setProposals] = useState<DepreciationJournalProposal[]>([]);
  const [idle, setIdle] = useState<IdleAsset[]>([]);
  const filtered = assets.filter(a => (!status || a.status === status) &&
    matchQuery(search, a.code, a.name, a.category, a.location));

  const loadExtras = useCallback(async () => {
    try {
      const [p, i] = await Promise.all([
        listJournalProposals(orgId), idleAssets(orgId),
      ]);
      setProposals(newestFirst(p)); setIdle(i);
    } catch { setProposals([]); setIdle([]); }
  }, [orgId]);
  useEffect(() => { void loadExtras(); }, [loadExtras]);

  const openDetail = async (a: Asset) => {
    setSelected(a); setDepreciation(null); setLifecycle(null);
    try {
      const [d, lc] = await Promise.all([
        getDepreciation(orgId, a.id), lifecycleCost(orgId, a.id),
      ]);
      setDepreciation(d); setLifecycle(lc);
    } catch (e) { notifyError(e, L(lang, "Không tải được chi tiết tài sản.", "Could not load asset detail.")); }
  };

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{L(lang, "Tra cứu tài sản bằng mã QR", "Look up asset by QR code")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: 320 }}>
            <ValidatedInput label={L(lang, "Nội dung mã QR trên tem tài sản", "QR content from the asset label")}
              value={qrPayload} onChange={setQrPayload} />
          </div>
          <Button color="primary" className="mb-3" disabled={!qrPayload.trim()}
            onClick={async () => {
              try { void openDetail(await lookupAssetByQr(orgId, qrPayload.trim())); }
              catch (e) { notifyError(e, L(lang, "Mã QR không hợp lệ hoặc không tìm thấy tài sản.", "Invalid QR code or asset not found.")); }
            }}>
            {L(lang, "Tra cứu", "Look up")}
          </Button>
        </div>
      </CardBody></Card>
      <CrudDataTable
        title={L(lang, "Tài sản cố định", "Fixed assets")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm mã, tên, loại, vị trí…", "Search code, name, category, location…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm tài sản", "Add asset")}
        emptyTitle={L(lang, "Chưa có tài sản nào", "No assets yet")}
        onRowClick={a => void openDetail(a)} rowKey={a => a.id}
        toolbar={
          <Input type="select" style={{ width: 210 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            <option value="active">{L(lang, "Đang sử dụng", "In use")}</option>
            <option value="retired">{L(lang, "Đã ngừng dùng", "Retired")}</option>
          </Input>
        }
        columns={[
          { key: "code", header: L(lang, "Mã tài sản", "Asset code"), render: a => <span className="fw-medium">{a.code}</span> },
          { key: "name", header: L(lang, "Tên tài sản", "Asset"), render: a => a.name },
          { key: "category", header: L(lang, "Loại", "Category"), render: a => a.category },
          { key: "location", header: L(lang, "Vị trí", "Location"), render: a => a.location ?? "—" },
          { key: "price", header: L(lang, "Nguyên giá", "Original cost"), render: a => fmtVnd(a.purchasePrice) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: a => <StatusPill status={a.status} map={ASSET_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: a => (
            <CrudRowActions actions={[
              { label: L(lang, "Xem khấu hao & chi phí", "Depreciation & cost"), icon: "ri-eye-fill",
                onClick: () => void openDetail(a) },
              { label: L(lang, "Sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(a) },
              { label: L(lang, "Đề xuất bút toán khấu hao", "Propose depreciation journal"),
                icon: "ri-file-list-line", hidden: a.status !== "active",
                onClick: async () => {
                  try {
                    const period = new Date().toISOString().slice(0, 7);
                    await createJournalProposal(orgId, a.id, period);
                    notifySuccess(L(lang, "Đã tạo đề xuất bút toán khấu hao cho kế toán ghi sổ.",
                      "Depreciation journal proposed for accounting."));
                    void loadExtras();
                  } catch (e) { notifyError(e); }
                } },
              { label: L(lang, "Ngừng sử dụng / thanh lý", "Retire asset"), icon: "ri-forbid-line",
                color: "danger", hidden: a.status !== "active",
                onClick: () => setConfirm({
                  title: L(lang, "Ngừng sử dụng tài sản?", "Retire this asset?"),
                  message: `${a.code} · ${a.name}`,
                  confirmLabel: L(lang, "Ngừng sử dụng", "Retire"), color: "danger",
                  onConfirm: async () => {
                    await retireAsset(orgId, a.id);
                    notifySuccess(L(lang, "Đã ngừng sử dụng tài sản.", "Asset retired."));
                    void load();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      {idle.length > 0 && (
        <CrudDataTable
          title={L(lang, "Tài sản lâu không sử dụng", "Idle assets")}
          rows={idle} rowKey={i => i.code}
          emptyTitle={L(lang, "Không có tài sản nhàn rỗi", "No idle assets")}
          columns={[
            { key: "code", header: L(lang, "Mã tài sản", "Asset code"), render: i => <span className="fw-medium">{i.code}</span> },
            { key: "name", header: L(lang, "Tên tài sản", "Asset"), render: i => i.name },
            { key: "location", header: L(lang, "Vị trí", "Location"), render: i => i.location ?? "—" },
            { key: "idle", header: L(lang, "Ngày không hoạt động", "Idle days"), render: i => i.idleForDays },
            { key: "book", header: L(lang, "Giá trị còn lại", "Book value"), render: i => fmtVnd(i.bookValue) },
          ]}
        />
      )}
      {proposals.length > 0 && (
        <CrudDataTable
          title={L(lang, "Đề xuất bút toán khấu hao", "Depreciation journal proposals")}
          rows={proposals} rowKey={p => p.id}
          emptyTitle={L(lang, "Chưa có đề xuất nào", "No proposals yet")}
          columns={[
            { key: "asset", header: L(lang, "Mã tài sản", "Asset code"), render: p => <span className="fw-medium">{p.assetCode}</span> },
            { key: "period", header: L(lang, "Kỳ khấu hao", "Period"), render: p => p.period },
            { key: "amount", header: L(lang, "Số tiền khấu hao", "Depreciation amount"), render: p => fmtVnd(p.amount) },
            { key: "status", header: L(lang, "Trạng thái", "Status"), render: p => <StatusPill status={p.status} map={TICKET_STATUS} lang={lang} /> },
            { key: "created", header: L(lang, "Tạo lúc", "Created"), render: p => fmtTime(p.createdAt) },
          ]}
        />
      )}
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm tài sản", "Add asset")}
        submitLabel={L(lang, "Thêm tài sản", "Add asset")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", category: "", purchasedAt: "",
          purchasePrice: "", depreciationMonths: "36", location: "" }}
        fields={[
          { name: "code", label: L(lang, "Mã tài sản", "Asset code"), required: true, col: 4, pattern: CODE_RE,
            patternMessage: L(lang, "Mã chỉ gồm chữ, số, dấu chấm/gạch.", "Code may contain letters, digits, dots and dashes.") },
          { name: "name", label: L(lang, "Tên tài sản", "Asset name"), required: true, col: 8 },
          { name: "category", label: L(lang, "Loại tài sản", "Category"), required: true, col: 6 },
          { name: "location", label: L(lang, "Vị trí sử dụng", "Location"), col: 6 },
          { name: "purchasedAt", label: L(lang, "Ngày mua / đưa vào sử dụng", "Purchase / in-use date"),
            type: "date", required: true, col: 4 },
          { name: "purchasePrice", label: L(lang, "Nguyên giá (₫)", "Original cost (₫)"),
            type: "number", required: true, min: 0, col: 4 },
          { name: "depreciationMonths", label: L(lang, "Thời gian khấu hao (tháng)", "Depreciation life (months)"),
            type: "number", required: true, min: 1, max: 600, col: 4 },
        ]}
        onSubmit={async v => {
          await createAsset(orgId, {
            code: String(v.code), name: String(v.name), category: String(v.category),
            purchasedAt: new Date(String(v.purchasedAt)).getTime(),
            purchasePrice: Number(v.purchasePrice),
            depreciationMonths: Number(v.depreciationMonths),
            location: String(v.location) || undefined,
          });
          notifySuccess(L(lang, "Đã thêm tài sản.", "Asset added.")); void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={L(lang, "Sửa tài sản", "Edit asset")}
        submitLabel={L(lang, "Lưu thay đổi", "Save changes")} onClose={() => setEditing(null)}
        initialValues={{ name: editing?.name ?? "", category: editing?.category ?? "",
          location: editing?.location ?? "" }}
        fields={[
          { name: "name", label: L(lang, "Tên tài sản", "Asset name"), required: true },
          { name: "category", label: L(lang, "Loại tài sản", "Category"), required: true, col: 6 },
          { name: "location", label: L(lang, "Vị trí sử dụng", "Location"), col: 6 },
        ]}
        onSubmit={async v => {
          if (!editing) return;
          await updateAsset(orgId, editing.id, {
            name: String(v.name), category: String(v.category),
            location: String(v.location) || undefined,
          });
          notifySuccess(L(lang, "Đã cập nhật tài sản.", "Asset updated.")); void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${selected.code} · ${selected.name}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [L(lang, "Loại tài sản", "Category"), selected.category],
            [L(lang, "Vị trí", "Location"), selected.location ?? "—"],
            [L(lang, "Ngày đưa vào sử dụng", "In use since"), fmtTime(selected.purchasedAt)],
            [L(lang, "Nguyên giá", "Original cost"), fmtVnd(selected.purchasePrice)],
            [L(lang, "Thời gian khấu hao", "Depreciation life"),
              `${selected.depreciationMonths} ${L(lang, "tháng", "months")}`],
            ...(depreciation ? [
              [L(lang, "Khấu hao mỗi tháng", "Monthly depreciation"), fmtVnd(depreciation.monthlyAmount)],
              [L(lang, "Hao mòn lũy kế", "Accumulated depreciation"), fmtVnd(depreciation.accumulated)],
              [L(lang, "Giá trị còn lại", "Book value"), fmtVnd(depreciation.bookValue)],
            ] as [string, React.ReactNode][] : []),
            ...(lifecycle ? [
              [L(lang, "Chi phí bảo trì tích lũy", "Lifetime maintenance cost"), fmtVnd(lifecycle.maintenanceCost)],
              [L(lang, "Tổng chi phí sở hữu", "Total cost of ownership"), fmtVnd(lifecycle.totalCostOfOwnership)],
              [L(lang, "Chi phí bình quân/tháng", "Cost per month"), fmtVnd(lifecycle.costPerMonth)],
            ] as [string, React.ReactNode][] : []),
            [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={ASSET_STATUS} lang={lang} />],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Maintenance tickets ─────────────────────────────────────────────────────
const MaintenanceView = () => {
  const lang = useLang();
  const data = useAssets(lang);
  const { orgId, assets, tickets, loading, error, load, assetName } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<MaintenanceTicket | null>(null);
  const [completing, setCompleting] = useState<MaintenanceTicket | null>(null);
  const filtered = tickets.filter(t => (!status || t.status === status) &&
    matchQuery(search, t.number, t.title, assetName(t.assetId)));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Phiếu bảo trì / sửa chữa", "Maintenance tickets")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm số phiếu, nội dung, tài sản…", "Search ticket, title, asset…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Báo hỏng / tạo phiếu", "Report issue")}
        emptyTitle={L(lang, "Chưa có phiếu bảo trì nào", "No maintenance tickets yet")}
        onRowClick={setSelected} rowKey={t => t.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {Object.entries(TICKET_STATUS).slice(0, 4).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: L(lang, "Số phiếu", "Ticket no."), render: t => <span className="fw-medium">{t.number}</span> },
          { key: "asset", header: L(lang, "Tài sản", "Asset"), render: t => assetName(t.assetId) },
          { key: "title", header: L(lang, "Nội dung", "Issue"), render: t => t.title },
          { key: "cost", header: L(lang, "Chi phí sửa", "Repair cost"), render: t => (t.cost ? fmtVnd(t.cost) : "—") },
          { key: "reported", header: L(lang, "Báo lúc", "Reported"), render: t => fmtTime(t.reportedAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: t => <StatusPill status={t.status} map={TICKET_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: t => (
            <CrudRowActions actions={[
              { label: L(lang, "Bắt đầu sửa chữa", "Start repair"), icon: "ri-tools-line",
                hidden: t.status !== "reported",
                onClick: async () => {
                  try {
                    await startTicket(orgId, t.id);
                    notifySuccess(L(lang, "Đã bắt đầu sửa chữa.", "Repair started."));
                    void load();
                  } catch (e) { notifyError(e); }
                } },
              { label: L(lang, "Hoàn thành & ghi chi phí", "Complete & record cost"),
                icon: "ri-checkbox-circle-line",
                hidden: t.status !== "in-progress" && t.status !== "reported",
                onClick: () => setCompleting(t) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Báo hỏng / tạo phiếu bảo trì", "Report maintenance issue")}
        submitLabel={L(lang, "Tạo phiếu", "Create ticket")} onClose={() => setCreateOpen(false)}
        initialValues={{ assetId: assetOptions(assets)[0]?.value ?? "", title: "",
          description: "", assigneeCode: "" }}
        fields={[
          { name: "assetId", label: L(lang, "Tài sản", "Asset"), type: "select", required: true,
            options: assetOptions(assets),
            validate: v => (v ? null : L(lang, "Hãy thêm tài sản trước.", "Add an asset first.")) },
          { name: "title", label: L(lang, "Nội dung hỏng hóc / bảo trì", "Issue / maintenance title"), required: true },
          { name: "description", label: L(lang, "Mô tả chi tiết", "Description"), type: "textarea" },
          { name: "assigneeCode", label: L(lang, "Mã nhân viên phụ trách", "Assignee staff code") },
        ]}
        onSubmit={async v => {
          await createTicket(orgId, {
            assetId: String(v.assetId), title: String(v.title),
            description: String(v.description) || undefined,
            assigneeId: String(v.assigneeCode) || undefined,
          });
          notifySuccess(L(lang, "Đã tạo phiếu bảo trì.", "Maintenance ticket created."));
          void load();
        }} />
      <CrudFormModal isOpen={!!completing}
        title={L(lang, "Hoàn thành sửa chữa", "Complete repair")}
        submitLabel={L(lang, "Hoàn thành", "Complete")} onClose={() => setCompleting(null)}
        initialValues={{ cost: "" }}
        fields={[
          { name: "cost", label: L(lang, "Chi phí sửa chữa (₫)", "Repair cost (₫)"),
            type: "number", required: true, min: 0 },
        ]}
        onSubmit={async v => {
          if (!completing) return;
          await completeTicket(orgId, completing.id, Number(v.cost));
          notifySuccess(L(lang, "Đã hoàn thành sửa chữa.", "Repair completed."));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${L(lang, "Phiếu", "Ticket")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [L(lang, "Tài sản", "Asset"), assetName(selected.assetId)],
            [L(lang, "Nội dung", "Issue"), selected.title],
            [L(lang, "Mô tả", "Description"), selected.description ?? "—"],
            [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={TICKET_STATUS} lang={lang} />],
            [L(lang, "Chi phí sửa", "Repair cost"), selected.cost ? fmtVnd(selected.cost) : "—"],
            [L(lang, "Báo lúc", "Reported"), fmtTime(selected.reportedAt)],
            [L(lang, "Hoàn thành lúc", "Completed"), fmtTime(selected.completedAt)],
          ]} />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Schedules + reminders ───────────────────────────────────────────────────
const SchedulesView = () => {
  const lang = useLang();
  const data = useAssets(lang);
  const { orgId, assets, schedules, loading, error, load, assetName } = data;
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [reminders, setReminders] = useState<MaintenanceReminder[]>([]);
  const loadReminders = useCallback(async () => {
    try { setReminders(await maintenanceReminders(orgId, 30)); }
    catch { setReminders([]); }
  }, [orgId]);
  useEffect(() => { void loadReminders(); }, [loadReminders]);
  const filtered = schedules.filter(s => matchQuery(search, assetName(s.assetId)));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      {reminders.length > 0 && (
        <CrudDataTable
          title={L(lang, "Nhắc bảo trì sắp đến hạn / quá hạn", "Maintenance reminders")}
          rows={reminders} rowKey={r => `${r.assetCode}-${r.reason}`}
          emptyTitle={L(lang, "Không có nhắc bảo trì", "No reminders")}
          columns={[
            { key: "asset", header: L(lang, "Tài sản", "Asset"),
              render: r => <span className="fw-medium">{r.assetCode} · {r.assetName}</span> },
            { key: "reason", header: L(lang, "Lý do nhắc", "Reason"),
              render: r => r.reason === "usage"
                ? L(lang, "Theo mức sử dụng", "Usage-based")
                : L(lang, "Theo lịch", "Schedule-based") },
            { key: "due", header: L(lang, "Hạn bảo trì", "Due"), render: r => fmtTime(r.dueAt) },
            { key: "severity", header: L(lang, "Mức độ", "Severity"),
              render: r => <StatusPill status={r.severity} map={TICKET_STATUS} lang={lang} /> },
          ]}
        />
      )}
      <CrudDataTable
        title={L(lang, "Lịch bảo trì định kỳ", "Maintenance schedules")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm tài sản…", "Search asset…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm lịch bảo trì", "Add schedule")}
        emptyTitle={L(lang, "Chưa có lịch bảo trì nào", "No maintenance schedules yet")}
        rowKey={s => s.id}
        toolbar={
          <Button color="light" onClick={async () => {
            try {
              const due = await checkDue(orgId);
              notifySuccess(L(lang,
                `Đã kiểm tra lịch đến hạn: ${due.length} lịch cần bảo trì.`,
                `Due check complete: ${due.length} schedules due.`));
              void load(); void loadReminders();
            } catch (e) { notifyError(e); }
          }}>
            {L(lang, "Kiểm tra đến hạn", "Check due")}
          </Button>
        }
        columns={[
          { key: "asset", header: L(lang, "Tài sản", "Asset"), render: s => assetName(s.assetId) },
          { key: "interval", header: L(lang, "Chu kỳ", "Interval"),
            render: s => `${s.intervalMonths} ${L(lang, "tháng/lần", "months")}` },
          { key: "next", header: L(lang, "Hạn bảo trì tiếp theo", "Next due"), render: s => fmtTime(s.nextDueAt) },
          { key: "last", header: L(lang, "Lần bảo trì gần nhất", "Last done"), render: s => fmtTime(s.lastDoneAt) },
          { key: "state", header: L(lang, "Tình trạng", "State"),
            render: s => s.nextDueAt < Date.now()
              ? <Badge color="danger">{L(lang, "Quá hạn", "Overdue")}</Badge>
              : <Badge color="success">{L(lang, "Trong hạn", "On schedule")}</Badge> },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm lịch bảo trì", "Add maintenance schedule")}
        submitLabel={L(lang, "Thêm lịch", "Add schedule")} onClose={() => setCreateOpen(false)}
        initialValues={{ assetId: assetOptions(assets)[0]?.value ?? "",
          intervalMonths: "6", firstDueAt: "" }}
        fields={[
          { name: "assetId", label: L(lang, "Tài sản", "Asset"), type: "select", required: true,
            options: assetOptions(assets),
            validate: v => (v ? null : L(lang, "Hãy thêm tài sản trước.", "Add an asset first.")) },
          { name: "intervalMonths", label: L(lang, "Chu kỳ bảo trì (tháng)", "Interval (months)"),
            type: "number", required: true, min: 1, max: 120, col: 6 },
          { name: "firstDueAt", label: L(lang, "Hạn bảo trì đầu tiên", "First due date"),
            type: "date", col: 6 },
        ]}
        onSubmit={async v => {
          await createSchedule(orgId, {
            assetId: String(v.assetId),
            intervalMonths: Number(v.intervalMonths),
            firstDueAt: v.firstDueAt ? new Date(String(v.firstDueAt)).getTime() : undefined,
          });
          notifySuccess(L(lang, "Đã thêm lịch bảo trì.", "Schedule added."));
          void load(); void loadReminders();
        }} />
    </React.Fragment>
  );
};

const AssetsSection = ({ section }: { section: string }) => {
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={L(lang, "Tài sản & bảo trì", "Assets & maintenance")}
        pageTitle={L(lang, "Vận hành", "Operations")} />
      {(section === "assets" || section === "lookup" || section === "idle" ||
        section === "depreciation-journal-proposals") && <AssetsView />}
      {section === "maintenance" && <MaintenanceView />}
      {(section === "schedules" || section === "reminders") && <SchedulesView />}
    </div></div>
  );
};

export default AssetsSection;
