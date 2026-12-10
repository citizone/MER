"use client";

// marketing-automation admin (Velzon views): KPI dashboard + chart from
// real campaign data, campaign CRUD with lifecycle actions, automation
// journeys / outbound messages / personal offers, vouchers, flash
// sales, abandoned carts and the promotion evaluator. Message sending
// is a provider seam — queued messages are shown honestly as awaiting
// a messaging provider, never as sent.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Button, Card, CardBody, Col, FormGroup, Input, Label,
  Nav, NavItem, NavLink, Row, Spinner, Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, errText, fmtNum, fmtTime, fmtVnd, useOrgId } from "@/components/mer/shared";
import {
  CrudDataTable, CrudRowActions, StatusBadge, type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal, type CrudField, type CrudFormValues } from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import {
  BarChartCard, DetailModal, FieldList, KpiRow, lastDaysSeries,
  matches, newestFirst, pageSlice, t,
} from "./ModuleKit";
import {
  activateCampaign, confirmReservation, createCampaign, createFlashItem,
  createJourney, createPersonalOffer, createVoucher, disableVoucher,
  dispatchMessage, endCampaign, evaluatePromotions, getCampaignBudgetLog,
  listCampaigns, listCarts, listFlashItems, listJourneys,
  listOutboundMessages, listPersonalOffers, listRedemptions, listVouchers,
  marketingOrgId, pauseCampaign, recordCartActivity, redeemVoucher,
  releaseReservation, reserveFlashItem, runCartReminders, runDueJourneys,
  updateCampaign,
  type CampaignStatus, type CartSession, type FlashReservation,
  type FlashSaleItem, type Journey, type JourneyTrigger,
  type MessageChannel, type OutboundMessage, type PersonalOffer,
  type PromoCampaign, type PromotionEvaluation, type PromotionUsage,
  type Voucher, type VoucherRedemption,
} from "@/lib/mer/marketing";

const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; color: CrudBadgeColor }> = {
  draft: { label: t("Nháp", "Draft"), color: "secondary" },
  active: { label: t("Đang chạy", "Active"), color: "success" },
  paused: { label: t("Tạm dừng", "Paused"), color: "warning" },
  ended: { label: t("Đã kết thúc", "Ended"), color: "dark" },
};
const TRIGGER_LABEL: Record<JourneyTrigger, string> = {
  "cart-abandoned": t("Bỏ quên giỏ hàng", "Cart abandoned"),
  "first-purchase": t("Mua hàng lần đầu", "First purchase"),
  "inactive-30d": t("Không hoạt động 30 ngày", "Inactive 30 days"),
  birthday: t("Sinh nhật", "Birthday"),
  "order-delivered": t("Đơn đã giao", "Order delivered"),
};
const CHANNEL_LABEL: Record<MessageChannel, string> = {
  sms: "SMS", email: "Email", zalo: "Zalo", push: t("Thông báo đẩy", "Push"),
};
const dateInput = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const num = (v: string | boolean | undefined) => Number(v ?? 0) || 0;
const optNum = (v: string | boolean | undefined) =>
  v === undefined || v === "" ? undefined : Number(v);

function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try { setData(await loader()); setError(null); }
    catch (e) { setError(errText(e, t("Không tải được dữ liệu.", "Could not load data."))); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, loading, reload };
}

function CampaignsView() {
  const orgId = useOrgId(marketingOrgId);
  const [tab, setTab] = useState<"campaigns" | "journeys" | "messages" | "offers">("campaigns");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PromoCampaign | null>(null);
  const [detail, setDetail] = useState<PromoCampaign | null>(null);
  const [budgetLog, setBudgetLog] = useState<PromotionUsage[]>([]);
  const [ending, setEnding] = useState<PromoCampaign | null>(null);

  const { data, error, loading, reload } = useLoad(async () => {
    const [campaigns, journeys, messages, offers] = await Promise.all([
      listCampaigns(orgId, {}, 1, 100), listJourneys(orgId),
      listOutboundMessages(orgId), listPersonalOffers(orgId),
    ]);
    return { campaigns: campaigns.items, journeys, messages, offers };
  }, [orgId]);
  const campaigns = useMemo(() => newestFirst(data?.campaigns ?? [], c => c.createdAt), [data]);
  const journeys = useMemo(() => newestFirst(data?.journeys ?? [], j => j.createdAt), [data]);
  const messages = useMemo(() => newestFirst(data?.messages ?? [], m => m.createdAt), [data]);
  const offers = useMemo(() => newestFirst(data?.offers ?? [], o => o.createdAt), [data]);
  const filtered = campaigns.filter(c =>
    (!statusFilter || c.status === statusFilter) && matches(search, c.name, c.channels.join(" ")));
  const series = lastDaysSeries(campaigns, c => c.createdAt);
  const awaiting = messages.filter(m => m.status === "awaiting-messaging-provider").length;

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); notifySuccess(ok); await reload(); } catch (e) { notifyError(e); }
  };
  const openDetail = async (c: PromoCampaign) => {
    setDetail(c); setBudgetLog([]);
    try { setBudgetLog((await getCampaignBudgetLog(orgId, c.id, 1, 20)).items); } catch { /* log optional */ }
  };

  const campaignFields: CrudField[] = [
    { name: "name", label: t("Tên chiến dịch", "Campaign name"), required: true, col: 8 },
    { name: "type", label: t("Loại", "Type"), type: "select", col: 4, options: [
      { value: "promotion", label: t("Khuyến mãi", "Promotion") },
      { value: "flash-sale", label: "Flash sale" }] },
    { name: "channels", label: t("Kênh áp dụng (cách nhau dấu phẩy)", "Channels (comma separated)"), col: 6, placeholder: "pos, online" },
    { name: "priority", label: t("Ưu tiên", "Priority"), type: "number", min: 0, col: 3 },
    { name: "budgetCap", label: t("Ngân sách tối đa (₫)", "Budget cap (VND)"), type: "number", min: 0, col: 3 },
    { name: "startsAt", label: t("Ngày bắt đầu", "Start date"), type: "date", required: true, col: 6 },
    { name: "endsAt", label: t("Ngày kết thúc", "End date"), type: "date", required: true, col: 6,
      validate: (v, values) => v && String(values.startsAt) && v < String(values.startsAt)
        ? t("Ngày kết thúc phải sau ngày bắt đầu.", "End date must be after start date.") : null },
    { name: "ruleKind", label: t("Hình thức giảm", "Discount kind"), type: "select", col: 4, options: [
      { value: "percent", label: t("Giảm theo %", "Percent off") },
      { value: "fixed", label: t("Giảm tiền cố định", "Fixed amount") }] },
    { name: "ruleValue", label: t("Mức giảm (% hoặc ₫)", "Discount (% or VND)"), type: "number", required: true, min: 1, col: 4,
      validate: (v, values) => values.ruleKind === "percent" && Number(v) > 100
        ? t("Mức giảm theo % không vượt quá 100.", "Percent off cannot exceed 100.") : null },
    { name: "minSubtotal", label: t("Đơn tối thiểu (₫)", "Minimum subtotal (VND)"), type: "number", min: 0, col: 4 },
    { name: "stackable", label: t("Cộng dồn với khuyến mãi khác", "Stackable with other promotions"), type: "checkbox", col: 12 },
  ];
  const submitCampaign = async (v: CrudFormValues) => {
    const body = {
      name: String(v.name), type: v.type as PromoCampaign["type"],
      channels: String(v.channels ?? "").split(",").map(s => s.trim()).filter(Boolean),
      startsAt: new Date(String(v.startsAt)).getTime(),
      endsAt: new Date(String(v.endsAt)).getTime(),
      priority: num(v.priority), budgetCap: optNum(v.budgetCap),
      stackable: v.stackable === true,
      rules: [{
        kind: v.ruleKind as "percent" | "fixed",
        percentOff: v.ruleKind === "percent" ? num(v.ruleValue) : undefined,
        fixedOff: v.ruleKind === "fixed" ? num(v.ruleValue) : undefined,
        minSubtotal: optNum(v.minSubtotal),
      }],
    };
    if (editing) await updateCampaign(orgId, editing.id, body);
    else await createCampaign(orgId, body);
    notifySuccess(t("Đã lưu chiến dịch.", "Campaign saved."));
    await reload();
  };

  return (
    <React.Fragment>
      <KpiRow kpis={[
        { label: t("Chiến dịch đang chạy", "Active campaigns"), value: fmtNum(campaigns.filter(c => c.status === "active").length), icon: "ri-megaphone-line", color: "primary", hint: `${fmtNum(campaigns.length)} ${t("chiến dịch", "campaigns")}` },
        { label: t("Ngân sách đã dùng", "Budget spent"), value: fmtVnd(campaigns.reduce((s, c) => s + c.budgetSpent, 0)), icon: "ri-wallet-3-line", color: "success" },
        { label: t("Hành trình tự động", "Automation journeys"), value: fmtNum(journeys.filter(j => j.status === "active").length), icon: "ri-route-line", color: "info", hint: `${fmtNum(offers.length)} ${t("ưu đãi cá nhân hoá", "personal offers")}` },
        { label: t("Tin chờ nhà cung cấp", "Messages awaiting provider"), value: fmtNum(awaiting), icon: "ri-send-plane-line", color: "warning", hint: t("Chưa kết nối nhà cung cấp gửi tin", "Messaging provider not connected") },
      ]} />
      <ErrorNotice error={error} />
      <BarChartCard title={t("Chiến dịch tạo mới 14 ngày", "Campaigns created, last 14 days")}
        labels={series.labels} values={series.values} seriesName={t("Chiến dịch", "Campaigns")} />
      <Card><CardBody>
        <Nav pills className="mb-3">
          {([["campaigns", t("Chiến dịch", "Campaigns")], ["journeys", t("Hành trình tự động", "Journeys")],
             ["messages", t("Tin nhắn gửi đi", "Outbound messages")], ["offers", t("Ưu đãi cá nhân hoá", "Personal offers")]] as const).map(([key, label]) => (
            <NavItem key={key}>
              <NavLink href="#" className={tab === key ? "active" : ""}
                onClick={e => { e.preventDefault(); setTab(key); setPage(1); setSearch(""); }}>{label}</NavLink>
            </NavItem>
          ))}
        </Nav>
        {tab === "campaigns" && (
          <CrudDataTable title={t("Danh sách chiến dịch", "Campaigns")} loading={loading}
            rows={pageSlice(filtered, page)} total={filtered.length} page={page} pageSize={10}
            onPageChange={setPage} searchValue={search}
            onSearchChange={v => { setSearch(v); setPage(1); }}
            searchPlaceholder={t("Tìm theo tên, kênh…", "Search name, channel…")}
            onAdd={() => { setEditing(null); setFormOpen(true); }}
            addLabel={t("Thêm chiến dịch", "Add campaign")}
            toolbar={<Input type="select" style={{ width: 180 }} value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">{t("Mọi trạng thái", "All statuses")}</option>
              {Object.entries(CAMPAIGN_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Input>}
            rowKey={c => c.id} onRowClick={c => void openDetail(c)}
            emptyTitle={t("Chưa có chiến dịch nào", "No campaigns yet")}
            columns={[
              { key: "name", header: t("Chiến dịch", "Campaign"), render: c => (
                <div><div className="fw-medium">{c.name}</div>
                <div className="text-muted fs-12">{c.channels.join(", ") || "—"}</div></div>) },
              { key: "period", header: t("Thời gian", "Period"), render: c =>
                `${new Date(c.startsAt).toLocaleDateString("vi-VN")} – ${new Date(c.endsAt).toLocaleDateString("vi-VN")}` },
              { key: "budget", header: t("Ngân sách đã dùng", "Budget spent"), render: c =>
                `${fmtVnd(c.budgetSpent)}${c.budgetCap ? ` / ${fmtVnd(c.budgetCap)}` : ""}` },
              { key: "status", header: t("Trạng thái", "Status"), render: c =>
                <StatusBadge color={CAMPAIGN_STATUS[c.status].color}>{CAMPAIGN_STATUS[c.status].label}</StatusBadge> },
              { key: "actions", header: "", render: c => <CrudRowActions actions={[
                { label: t("Xem chi tiết", "View details"), icon: "ri-eye-line", onClick: () => void openDetail(c) },
                { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-line", onClick: () => { setEditing(c); setFormOpen(true); } },
                { label: t("Kích hoạt", "Activate"), icon: "ri-play-line", hidden: c.status === "active" || c.status === "ended",
                  onClick: () => void act(() => activateCampaign(orgId, c.id), t("Đã kích hoạt chiến dịch.", "Campaign activated.")) },
                { label: t("Tạm dừng", "Pause"), icon: "ri-pause-line", hidden: c.status !== "active",
                  onClick: () => void act(() => pauseCampaign(orgId, c.id), t("Đã tạm dừng chiến dịch.", "Campaign paused.")) },
                { label: t("Kết thúc", "End"), icon: "ri-stop-line", color: "danger", hidden: c.status === "ended",
                  onClick: () => setEnding(c) },
              ]} /> },
            ]} />
        )}
        {tab === "journeys" && <JourneysTab orgId={orgId} journeys={journeys} loading={loading} reload={reload} />}
        {tab === "messages" && <MessagesTab orgId={orgId} messages={messages} loading={loading} reload={reload} />}
        {tab === "offers" && <OffersTab orgId={orgId} offers={offers} loading={loading} reload={reload} />}
      </CardBody></Card>

      <CrudFormModal isOpen={formOpen} size="lg"
        title={editing ? t("Chỉnh sửa chiến dịch", "Edit campaign") : t("Thêm chiến dịch", "Add campaign")}
        fields={campaignFields}
        initialValues={editing ? {
          name: editing.name, type: editing.type, channels: editing.channels.join(", "),
          priority: String(editing.priority), budgetCap: editing.budgetCap ? String(editing.budgetCap) : "",
          startsAt: dateInput(editing.startsAt), endsAt: dateInput(editing.endsAt),
          ruleKind: editing.rules[0]?.kind === "fixed" ? "fixed" : "percent",
          ruleValue: String(editing.rules[0]?.percentOff ?? editing.rules[0]?.fixedOff ?? ""),
          minSubtotal: editing.rules[0]?.minSubtotal ? String(editing.rules[0].minSubtotal) : "",
          stackable: editing.stackable,
        } : { type: "promotion", ruleKind: "percent", priority: "0",
              startsAt: dateInput(Date.now()), endsAt: dateInput(Date.now() + 30 * 86400000) }}
        onClose={() => setFormOpen(false)} onSubmit={submitCampaign} />
      <DeleteConfirmModal isOpen={!!ending} title={t("Kết thúc chiến dịch?", "End campaign?")}
        confirmLabel={t("Kết thúc", "End")}
        message={ending ? t(`Chiến dịch “${ending.name}” sẽ ngừng áp dụng.`, `Campaign “${ending.name}” will stop applying.`) : ""}
        onClose={() => setEnding(null)}
        onConfirm={async () => { if (ending) { await endCampaign(orgId, ending.id); notifySuccess(t("Đã kết thúc chiến dịch.", "Campaign ended.")); await reload(); } }} />
      <DetailModal isOpen={!!detail} title={detail?.name ?? ""} onClose={() => setDetail(null)}>
        {detail && <React.Fragment>
          <FieldList fields={[
            { label: t("Trạng thái", "Status"), value: <StatusBadge color={CAMPAIGN_STATUS[detail.status].color}>{CAMPAIGN_STATUS[detail.status].label}</StatusBadge> },
            { label: t("Kênh áp dụng", "Channels"), value: detail.channels.join(", ") || "—" },
            { label: t("Thời gian", "Period"), value: `${fmtTime(detail.startsAt)} – ${fmtTime(detail.endsAt)}` },
            { label: t("Ngân sách", "Budget"), value: `${fmtVnd(detail.budgetSpent)}${detail.budgetCap ? ` / ${fmtVnd(detail.budgetCap)}` : ""}` },
            { label: t("Ưu tiên", "Priority"), value: fmtNum(detail.priority) },
            { label: t("Cộng dồn", "Stackable"), value: detail.stackable ? t("Có", "Yes") : t("Không", "No") },
          ]} />
          <h6>{t("Lịch sử dùng ngân sách", "Budget usage history")}</h6>
          {budgetLog.length === 0
            ? <p className="text-muted">{t("Chưa có lượt dùng ngân sách nào.", "No budget usage yet.")}</p>
            : <Table size="sm"><thead><tr><th>{t("Đơn hàng", "Order")}</th><th>{t("Số tiền", "Amount")}</th><th>{t("Thời gian", "Time")}</th></tr></thead>
              <tbody>{newestFirst(budgetLog, u => u.recordedAt).map(u => (
                <tr key={u.id}><td>{u.orderReference}</td><td>{fmtVnd(u.amount)}</td><td>{fmtTime(u.recordedAt)}</td></tr>))}
              </tbody></Table>}
        </React.Fragment>}
      </DetailModal>
    </React.Fragment>
  );
}

function JourneysTab({ orgId, journeys, loading, reload }: {
  orgId: string; journeys: Journey[]; loading: boolean; reload: () => Promise<void>;
}) {
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false); const [detail, setDetail] = useState<Journey | null>(null);
  const rows = journeys.filter(j => matches(search, j.name, TRIGGER_LABEL[j.trigger]));
  return <React.Fragment>
    <div className="d-flex justify-content-end mb-2">
      <Button color="light" size="sm" onClick={async () => {
        try { const r = await runDueJourneys(orgId);
          notifySuccess(t(`Đã xử lý ${r.processed} bước đến hạn, ${r.queued} tin chờ nhà cung cấp.`,
            `Processed ${r.processed} due steps, ${r.queued} messages awaiting provider.`));
          await reload();
        } catch (e) { notifyError(e); }
      }}><i className="ri-play-line me-1"></i>{t("Chạy bước đến hạn", "Run due steps")}</Button>
    </div>
    <CrudDataTable loading={loading} rows={pageSlice(rows, page)} total={rows.length}
      page={page} pageSize={10} onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("Thêm hành trình", "Add journey")}
      rowKey={j => j.id} onRowClick={setDetail}
      emptyTitle={t("Chưa có hành trình tự động nào", "No journeys yet")}
      columns={[
        { key: "name", header: t("Hành trình", "Journey"), render: j => <span className="fw-medium">{j.name}</span> },
        { key: "trigger", header: t("Sự kiện kích hoạt", "Trigger"), render: j => TRIGGER_LABEL[j.trigger] },
        { key: "steps", header: t("Số bước gửi", "Steps"), render: j => fmtNum(j.steps.length) },
        { key: "status", header: t("Trạng thái", "Status"), render: j =>
          <StatusBadge color={j.status === "active" ? "success" : "warning"}>
            {j.status === "active" ? t("Đang chạy", "Active") : t("Tạm dừng", "Paused")}</StatusBadge> },
        { key: "created", header: t("Ngày tạo", "Created"), render: j => fmtTime(j.createdAt) },
      ]} />
    <CrudFormModal isOpen={open} title={t("Thêm hành trình tự động", "Add journey")}
      fields={[
        { name: "name", label: t("Tên hành trình", "Journey name"), required: true },
        { name: "trigger", label: t("Sự kiện kích hoạt", "Trigger"), type: "select",
          options: Object.entries(TRIGGER_LABEL).map(([value, label]) => ({ value, label })) },
        { name: "channel", label: t("Kênh gửi", "Channel"), type: "select",
          options: Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label })) },
        { name: "delayHours", label: t("Gửi sau (giờ)", "Send after (hours)"), type: "number", required: true, min: 0, max: 2160 },
        { name: "template", label: t("Nội dung tin", "Message content"), type: "textarea", required: true },
      ]}
      initialValues={{ trigger: "cart-abandoned", channel: "email", delayHours: "24" }}
      onClose={() => setOpen(false)}
      onSubmit={async v => {
        await createJourney(orgId, { name: String(v.name), trigger: v.trigger as JourneyTrigger,
          steps: [{ delayHours: num(v.delayHours), channel: v.channel as MessageChannel, template: String(v.template) }] });
        notifySuccess(t("Đã tạo hành trình.", "Journey created.")); await reload();
      }} />
    <DetailModal isOpen={!!detail} title={detail?.name ?? ""} onClose={() => setDetail(null)}>
      {detail && <React.Fragment>
        <FieldList fields={[
          { label: t("Sự kiện kích hoạt", "Trigger"), value: TRIGGER_LABEL[detail.trigger] },
          { label: t("Ngày tạo", "Created"), value: fmtTime(detail.createdAt) },
        ]} />
        <Table size="sm"><thead><tr><th>{t("Gửi sau", "Delay")}</th><th>{t("Kênh", "Channel")}</th><th>{t("Nội dung", "Content")}</th></tr></thead>
          <tbody>{detail.steps.map((s, i) => (
            <tr key={i}><td>{s.delayHours}h</td><td>{CHANNEL_LABEL[s.channel]}</td><td>{s.template}</td></tr>))}
          </tbody></Table>
        <Alert color="warning" className="mb-0">{t(
          "Tin gửi đi đang chờ kết nối nhà cung cấp gửi tin; hệ thống chưa gửi thật.",
          "Outbound messages await a messaging provider connection; nothing is sent yet.")}</Alert>
      </React.Fragment>}
    </DetailModal>
  </React.Fragment>;
}

function MessagesTab({ orgId, messages, loading, reload }: {
  orgId: string; messages: OutboundMessage[]; loading: boolean; reload: () => Promise<void>;
}) {
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const rows = messages.filter(m => matches(search, m.content, CHANNEL_LABEL[m.channel]));
  const badge = (m: OutboundMessage) => {
    if (m.status === "awaiting-messaging-provider")
      return <StatusBadge color="warning">{t("Chờ nhà cung cấp gửi tin", "Awaiting provider")}</StatusBadge>;
    if (m.status === "sent") return <StatusBadge color="success">{t("Đã gửi", "Sent")}</StatusBadge>;
    if (m.status === "skipped-no-consent") return <StatusBadge color="secondary">{t("Khách chưa đồng ý nhận tin", "No consent")}</StatusBadge>;
    if (m.status === "duplicate") return <StatusBadge color="info">{t("Trùng lặp, đã bỏ qua", "Duplicate skipped")}</StatusBadge>;
    return <StatusBadge color="danger">{t("Gửi thất bại", "Failed")}</StatusBadge>;
  };
  return <React.Fragment>
    <Alert color="warning">{t(
      "Nhà cung cấp gửi tin chưa được kết nối: tin hợp lệ được xếp hàng chờ, chưa gửi tới khách hàng.",
      "Messaging provider not connected: valid messages queue up and are not sent to customers yet.")}</Alert>
    <CrudDataTable loading={loading} rows={pageSlice(rows, page)} total={rows.length}
      page={page} pageSize={10} onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("Soạn tin gửi đi", "Compose message")}
      rowKey={m => m.id} emptyTitle={t("Chưa có tin gửi đi nào", "No outbound messages yet")}
      columns={[
        { key: "channel", header: t("Kênh", "Channel"), render: m => CHANNEL_LABEL[m.channel] },
        { key: "content", header: t("Nội dung", "Content"), render: m => m.content },
        { key: "status", header: t("Trạng thái", "Status"), render: badge },
        { key: "created", header: t("Thời gian", "Time"), render: m => fmtTime(m.createdAt) },
      ]} />
    <CrudFormModal isOpen={open} title={t("Soạn tin gửi đi", "Compose message")}
      fields={[
        { name: "customerId", label: t("Mã khách hàng", "Customer code"), required: true,
          pattern: /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
          patternMessage: t("Mã khách hàng chỉ gồm chữ, số, gạch ngang.", "Customer code: letters, digits, dashes only.") },
        { name: "channel", label: t("Kênh gửi", "Channel"), type: "select",
          options: Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label })) },
        { name: "content", label: t("Nội dung", "Content"), type: "textarea", required: true },
        { name: "consent", label: t("Khách đã đồng ý nhận tin qua kênh này", "Customer consented to this channel"), type: "checkbox" },
      ]}
      initialValues={{ channel: "email" }} onClose={() => setOpen(false)}
      onSubmit={async v => {
        const channel = v.channel as MessageChannel;
        await dispatchMessage(orgId, { customerId: String(v.customerId), channels: [channel],
          content: String(v.content), dedupeKey: `manual-${Date.now()}`,
          consents: { [channel]: v.consent === true } });
        notifySuccess(t("Đã xếp hàng tin nhắn.", "Message queued.")); await reload();
      }} />
  </React.Fragment>;
}

function OffersTab({ orgId, offers, loading, reload }: {
  orgId: string; offers: PersonalOffer[]; loading: boolean; reload: () => Promise<void>;
}) {
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const rows = offers.filter(o => matches(search, o.voucherCode));
  return <React.Fragment>
    <CrudDataTable loading={loading} rows={pageSlice(rows, page)} total={rows.length}
      page={page} pageSize={10} onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("Tạo ưu đãi cá nhân hoá", "Create personal offer")}
      rowKey={o => o.id} emptyTitle={t("Chưa có ưu đãi cá nhân hoá nào", "No personal offers yet")}
      columns={[
        { key: "code", header: t("Mã ưu đãi", "Offer code"), render: o => <span className="fw-medium">{o.voucherCode}</span> },
        { key: "baseline", header: t("Doanh thu nền", "Baseline revenue"), render: o => fmtVnd(o.baselineRevenue) },
        { key: "attributed", header: t("Doanh thu ghi nhận", "Attributed revenue"), render: o => fmtVnd(o.attributedRevenue) },
        { key: "net", header: t("Tăng thêm ròng", "Net incremental"), render: o => fmtVnd(o.netIncremental) },
        { key: "created", header: t("Ngày tạo", "Created"), render: o => fmtTime(o.createdAt) },
      ]} />
    <CrudFormModal isOpen={open} title={t("Tạo ưu đãi cá nhân hoá", "Create personal offer")}
      fields={[
        { name: "customerId", label: t("Mã khách hàng", "Customer code"), required: true,
          pattern: /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
          patternMessage: t("Mã khách hàng chỉ gồm chữ, số, gạch ngang.", "Customer code: letters, digits, dashes only.") },
        { name: "percentOff", label: t("Giảm (%)", "Percent off"), type: "number", required: true, min: 1, max: 90, col: 6 },
        { name: "validDays", label: t("Hiệu lực (ngày)", "Valid days"), type: "number", min: 1, max: 365, col: 6 },
        { name: "maxDiscount", label: t("Giảm tối đa (₫)", "Max discount (VND)"), type: "number", min: 0, col: 6 },
        { name: "baselineRevenue", label: t("Doanh thu nền (₫)", "Baseline revenue (VND)"), type: "number", min: 0, col: 6 },
      ]}
      initialValues={{ percentOff: "10", validDays: "14" }} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await createPersonalOffer(orgId, { customerId: String(v.customerId),
          percentOff: num(v.percentOff), validDays: optNum(v.validDays),
          maxDiscount: optNum(v.maxDiscount), baselineRevenue: optNum(v.baselineRevenue) });
        notifySuccess(t("Đã tạo ưu đãi cá nhân hoá.", "Personal offer created.")); await reload();
      }} />
  </React.Fragment>;
}

function VouchersView() {
  const orgId = useOrgId(marketingOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false); const [redeemOpen, setRedeemOpen] = useState(false);
  const [detail, setDetail] = useState<Voucher | null>(null);
  const [disabling, setDisabling] = useState<Voucher | null>(null);
  const { data, error, loading, reload } = useLoad(async () => {
    const [vouchers, campaigns, redemptions] = await Promise.all([
      listVouchers(orgId, {}, 1, 100), listCampaigns(orgId, {}, 1, 100),
      listRedemptions(orgId, {}, 1, 100),
    ]);
    return { vouchers: vouchers.items, campaigns: campaigns.items, redemptions: redemptions.items };
  }, [orgId]);
  const vouchers = newestFirst(data?.vouchers ?? [], v => v.createdAt);
  const campaignName = (id?: string) => data?.campaigns.find(c => c.id === id)?.name ?? "—";
  const rows = vouchers.filter(v => matches(search, v.code, campaignName(v.campaignId)));
  const series = lastDaysSeries(vouchers, v => v.createdAt);
  const discountLabel = (v: Voucher) =>
    v.discountKind === "percent" ? `${v.percentOff ?? 0}%` : fmtVnd(v.fixedOff);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Voucher đang hoạt động", "Active vouchers"), value: fmtNum(vouchers.filter(v => v.status === "active").length), icon: "ri-coupon-3-line", color: "primary", hint: `${fmtNum(vouchers.length)} ${t("voucher", "vouchers")}` },
      { label: t("Lượt đã dùng", "Times used"), value: fmtNum(vouchers.reduce((s, v) => s + v.usedCount, 0)), icon: "ri-check-double-line", color: "success" },
      { label: t("Lượt đổi ghi nhận", "Redemptions recorded"), value: fmtNum(data?.redemptions.length ?? 0), icon: "ri-exchange-line", color: "info" },
      { label: t("Tổng giảm đã đổi", "Total discount redeemed"), value: fmtVnd((data?.redemptions ?? []).reduce((s, r) => s + r.discount, 0)), icon: "ri-price-tag-3-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Voucher tạo mới 14 ngày", "Vouchers created, last 14 days")}
      labels={series.labels} values={series.values} seriesName="Voucher" />
    <div className="d-flex justify-content-end mb-2">
      <Button color="light" size="sm" onClick={() => setRedeemOpen(true)}>
        <i className="ri-coupon-line me-1"></i>{t("Đổi voucher cho đơn", "Redeem voucher")}</Button>
    </div>
    <CrudDataTable title={t("Danh sách voucher", "Vouchers")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo mã, chiến dịch…", "Search code, campaign…")}
      onAdd={() => setOpen(true)} addLabel={t("Thêm voucher", "Add voucher")}
      rowKey={v => v.id} onRowClick={setDetail}
      emptyTitle={t("Chưa có voucher nào", "No vouchers yet")}
      columns={[
        { key: "code", header: t("Mã voucher", "Code"), render: v => <span className="fw-medium">{v.code}</span> },
        { key: "discount", header: t("Mức giảm", "Discount"), render: discountLabel },
        { key: "campaign", header: t("Chiến dịch", "Campaign"), render: v => campaignName(v.campaignId) },
        { key: "used", header: t("Đã dùng / giới hạn", "Used / limit"), render: v => `${fmtNum(v.usedCount)} / ${fmtNum(v.maxUses)}` },
        { key: "expiry", header: t("Hết hạn", "Expires"), render: v => v.endsAt ? fmtTime(v.endsAt) : "—" },
        { key: "status", header: t("Trạng thái", "Status"), render: v =>
          <StatusBadge color={v.status === "active" ? "success" : "secondary"}>
            {v.status === "active" ? t("Đang hoạt động", "Active") : t("Đã vô hiệu hoá", "Disabled")}</StatusBadge> },
        { key: "actions", header: "", render: v => <CrudRowActions actions={[
          { label: t("Xem chi tiết", "View details"), icon: "ri-eye-line", onClick: () => setDetail(v) },
          { label: t("Vô hiệu hoá", "Disable"), icon: "ri-forbid-line", color: "danger",
            hidden: v.status !== "active", onClick: () => setDisabling(v) },
        ]} /> },
      ]} />
    <CrudFormModal isOpen={open} title={t("Thêm voucher", "Add voucher")}
      fields={[
        { name: "code", label: t("Mã voucher", "Voucher code"), required: true, col: 6,
          pattern: /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
          patternMessage: t("Mã chỉ gồm chữ, số, gạch ngang.", "Code: letters, digits, dashes only.") },
        { name: "discountKind", label: t("Hình thức giảm", "Discount kind"), type: "select", col: 6, options: [
          { value: "percent", label: t("Giảm theo %", "Percent off") },
          { value: "fixed", label: t("Giảm tiền cố định", "Fixed amount") }] },
        { name: "value", label: t("Mức giảm (% hoặc ₫)", "Discount (% or VND)"), type: "number", required: true, min: 1, col: 6,
          validate: (v, values) => values.discountKind === "percent" && Number(v) > 100
            ? t("Mức giảm theo % không vượt quá 100.", "Percent off cannot exceed 100.") : null },
        { name: "maxUses", label: t("Tổng lượt dùng tối đa", "Max total uses"), type: "number", required: true, min: 1, col: 6 },
        { name: "perCustomerLimit", label: t("Giới hạn mỗi khách", "Per-customer limit"), type: "number", min: 1, col: 6 },
        { name: "minSubtotal", label: t("Đơn tối thiểu (₫)", "Minimum subtotal (VND)"), type: "number", min: 0, col: 6 },
        { name: "endsAt", label: t("Ngày hết hạn", "Expiry date"), type: "date", col: 6 },
      ]}
      initialValues={{ discountKind: "percent", maxUses: "100", perCustomerLimit: "1" }}
      onClose={() => setOpen(false)}
      onSubmit={async v => {
        await createVoucher(orgId, { code: String(v.code).toUpperCase(),
          discountKind: v.discountKind as Voucher["discountKind"],
          percentOff: v.discountKind === "percent" ? num(v.value) : undefined,
          fixedOff: v.discountKind === "fixed" ? num(v.value) : undefined,
          maxUses: num(v.maxUses), perCustomerLimit: optNum(v.perCustomerLimit),
          minSubtotal: optNum(v.minSubtotal),
          endsAt: v.endsAt ? new Date(String(v.endsAt)).getTime() : undefined });
        notifySuccess(t("Đã tạo voucher.", "Voucher created.")); await reload();
      }} />
    <CrudFormModal isOpen={redeemOpen} title={t("Đổi voucher cho đơn", "Redeem voucher")}
      fields={[
        { name: "code", label: t("Mã voucher", "Voucher code"), required: true },
        { name: "orderReference", label: t("Mã đơn hàng", "Order reference"), required: true },
        { name: "discount", label: t("Số tiền giảm (₫)", "Discount amount (VND)"), type: "number", required: true, min: 1 },
      ]}
      initialValues={{}} onClose={() => setRedeemOpen(false)}
      onSubmit={async v => {
        await redeemVoucher(orgId, { code: String(v.code).toUpperCase(),
          orderReference: String(v.orderReference), discount: num(v.discount) });
        notifySuccess(t("Đã đổi voucher.", "Voucher redeemed.")); await reload();
      }} />
    <DeleteConfirmModal isOpen={!!disabling} title={t("Vô hiệu hoá voucher?", "Disable voucher?")}
      confirmLabel={t("Vô hiệu hoá", "Disable")}
      message={disabling ? t(`Voucher “${disabling.code}” sẽ không dùng được nữa.`, `Voucher “${disabling.code}” will no longer be usable.`) : ""}
      onClose={() => setDisabling(null)}
      onConfirm={async () => { if (disabling) { await disableVoucher(orgId, disabling.id); notifySuccess(t("Đã vô hiệu hoá voucher.", "Voucher disabled.")); await reload(); } }} />
    <DetailModal isOpen={!!detail} title={detail?.code ?? ""} onClose={() => setDetail(null)}>
      {detail && <FieldList fields={[
        { label: t("Mức giảm", "Discount"), value: discountLabel(detail) },
        { label: t("Chiến dịch", "Campaign"), value: campaignName(detail.campaignId) },
        { label: t("Đã dùng / giới hạn", "Used / limit"), value: `${fmtNum(detail.usedCount)} / ${fmtNum(detail.maxUses)}` },
        { label: t("Giới hạn mỗi khách", "Per-customer limit"), value: fmtNum(detail.perCustomerLimit) },
        { label: t("Đơn tối thiểu", "Minimum subtotal"), value: detail.minSubtotal ? fmtVnd(detail.minSubtotal) : "—" },
        { label: t("Hết hạn", "Expires"), value: detail.endsAt ? fmtTime(detail.endsAt) : "—" },
      ]} />}
    </DetailModal>
  </React.Fragment>;
}

function RedemptionsView() {
  const orgId = useOrgId(marketingOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(async () => {
    const [redemptions, vouchers] = await Promise.all([
      listRedemptions(orgId, {}, 1, 100), listVouchers(orgId, {}, 1, 100)]);
    return { redemptions: redemptions.items, vouchers: vouchers.items };
  }, [orgId]);
  const rowsAll = newestFirst(data?.redemptions ?? [], r => r.redeemedAt);
  const codeOf = (r: VoucherRedemption) => data?.vouchers.find(v => v.id === r.voucherId)?.code ?? "—";
  const rows = rowsAll.filter(r => matches(search, codeOf(r), r.orderReference));
  const series = lastDaysSeries(rowsAll, r => r.redeemedAt);
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Lượt đổi voucher", "Redemptions"), value: fmtNum(rowsAll.length), icon: "ri-exchange-line", color: "primary" },
      { label: t("Tổng giảm giá", "Total discount"), value: fmtVnd(rowsAll.reduce((s, r) => s + r.discount, 0)), icon: "ri-price-tag-3-line", color: "success" },
      { label: t("Giảm trung bình", "Average discount"), value: fmtVnd(rowsAll.length ? Math.round(rowsAll.reduce((s, r) => s + r.discount, 0) / rowsAll.length) : 0), icon: "ri-percent-line", color: "info" },
      { label: t("Voucher đã được đổi", "Vouchers redeemed"), value: fmtNum(new Set(rowsAll.map(r => r.voucherId)).size), icon: "ri-coupon-3-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Lượt đổi voucher 14 ngày", "Redemptions, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Lượt đổi", "Redemptions")} />
    <CrudDataTable title={t("Nhật ký đổi voucher", "Redemption log")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo mã voucher, đơn hàng…", "Search voucher code, order…")}
      rowKey={r => r.id} emptyTitle={t("Chưa có lượt đổi voucher nào", "No redemptions yet")}
      columns={[
        { key: "code", header: t("Mã voucher", "Voucher code"), render: r => <span className="fw-medium">{codeOf(r)}</span> },
        { key: "order", header: t("Đơn hàng", "Order"), render: r => r.orderReference },
        { key: "discount", header: t("Số tiền giảm", "Discount"), render: r => fmtVnd(r.discount) },
        { key: "at", header: t("Thời gian", "Time"), render: r => fmtTime(r.redeemedAt) },
      ]} />
  </React.Fragment>;
}

function FlashSalesView() {
  const orgId = useOrgId(marketingOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [reserving, setReserving] = useState<FlashSaleItem | null>(null);
  const [reservations, setReservations] = useState<FlashReservation[]>([]);
  const { data, error, loading, reload } = useLoad(async () => {
    const [items, campaigns] = await Promise.all([
      listFlashItems(orgId, "", 1, 100), listCampaigns(orgId, {}, 1, 100)]);
    return { items: items.items, campaigns: campaigns.items };
  }, [orgId]);
  const items = newestFirst(data?.items ?? [], i => i.createdAt);
  const campaignName = (id: string) => data?.campaigns.find(c => c.id === id)?.name ?? "—";
  const rows = items.filter(i => matches(search, i.sku, campaignName(i.campaignId)));
  const top = [...items].sort((a, b) => b.sold - a.sold).slice(0, 8);
  const reservationAct = async (r: FlashReservation, kind: "confirm" | "release") => {
    try {
      const next = kind === "confirm"
        ? await confirmReservation(orgId, r.id) : await releaseReservation(orgId, r.id);
      setReservations(prev => prev.map(x => x.id === next.id ? next : x));
      notifySuccess(kind === "confirm" ? t("Đã xác nhận giữ hàng.", "Reservation confirmed.")
        : t("Đã thả hàng giữ.", "Reservation released."));
      await reload();
    } catch (e) { notifyError(e); }
  };
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Sản phẩm flash sale", "Flash sale items"), value: fmtNum(items.length), icon: "ri-flashlight-line", color: "primary" },
      { label: t("Tổng suất", "Total quota"), value: fmtNum(items.reduce((s, i) => s + i.quota, 0)), icon: "ri-stack-line", color: "info" },
      { label: t("Đã bán", "Sold"), value: fmtNum(items.reduce((s, i) => s + i.sold, 0)), icon: "ri-shopping-cart-line", color: "success" },
      { label: t("Đang giữ chỗ", "Reserved"), value: fmtNum(items.reduce((s, i) => s + i.reserved, 0)), icon: "ri-bookmark-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Đã bán theo sản phẩm", "Sold by item")}
      labels={top.map(i => i.sku)} values={top.map(i => i.sold)} seriesName={t("Đã bán", "Sold")} />
    <CrudDataTable title={t("Sản phẩm flash sale", "Flash sale items")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo mã sản phẩm, chiến dịch…", "Search SKU, campaign…")}
      onAdd={() => setOpen(true)} addLabel={t("Thêm sản phẩm flash sale", "Add flash sale item")}
      rowKey={i => i.id} emptyTitle={t("Chưa có sản phẩm flash sale nào", "No flash sale items yet")}
      columns={[
        { key: "sku", header: t("Mã sản phẩm", "SKU"), render: i => <span className="fw-medium">{i.sku}</span> },
        { key: "campaign", header: t("Chiến dịch", "Campaign"), render: i => campaignName(i.campaignId) },
        { key: "price", header: t("Giá flash sale", "Flash price"), render: i => fmtVnd(i.campaignPrice) },
        { key: "quota", header: t("Suất / đã bán / đang giữ", "Quota / sold / reserved"),
          render: i => `${fmtNum(i.quota)} / ${fmtNum(i.sold)} / ${fmtNum(i.reserved)}` },
        { key: "left", header: t("Còn lại", "Remaining"), render: i =>
          fmtNum(Math.max(0, i.quota - i.sold - i.reserved)) },
        { key: "actions", header: "", render: i => <CrudRowActions actions={[
          { label: t("Giữ hàng cho đơn", "Reserve for order"), icon: "ri-bookmark-line",
            onClick: () => setReserving(i) },
        ]} /> },
      ]} />
    {reservations.length > 0 && (
      <Card><CardBody>
        <h5 className="card-title">{t("Giữ hàng trong phiên làm việc này", "Reservations from this session")}</h5>
        <Table size="sm"><thead><tr>
          <th>{t("Đơn hàng", "Order")}</th><th>{t("Số lượng", "Quantity")}</th>
          <th>{t("Trạng thái", "Status")}</th><th></th></tr></thead>
          <tbody>{reservations.map(r => (
            <tr key={r.id}><td>{r.orderReference}</td><td>{fmtNum(r.quantity)}</td>
              <td><StatusBadge color={r.status === "confirmed" ? "success" : r.status === "released" ? "secondary" : "warning"}>
                {r.status === "confirmed" ? t("Đã xác nhận", "Confirmed")
                  : r.status === "released" ? t("Đã thả", "Released") : t("Đang giữ", "Reserved")}</StatusBadge></td>
              <td>{r.status === "reserved" && <React.Fragment>
                <Button size="sm" color="success" className="me-1" onClick={() => void reservationAct(r, "confirm")}>{t("Xác nhận", "Confirm")}</Button>
                <Button size="sm" color="light" onClick={() => void reservationAct(r, "release")}>{t("Thả hàng", "Release")}</Button>
              </React.Fragment>}</td></tr>))}
          </tbody></Table>
      </CardBody></Card>
    )}
    <CrudFormModal isOpen={open} title={t("Thêm sản phẩm flash sale", "Add flash sale item")}
      fields={[
        { name: "campaignId", label: t("Chiến dịch", "Campaign"), type: "select", required: true,
          options: (data?.campaigns ?? []).map(c => ({ value: c.id, label: c.name })) },
        { name: "sku", label: t("Mã sản phẩm", "SKU"), required: true },
        { name: "campaignPrice", label: t("Giá flash sale (₫)", "Flash price (VND)"), type: "number", required: true, min: 1, col: 6 },
        { name: "quota", label: t("Số suất", "Quota"), type: "number", required: true, min: 1, col: 6 },
      ]}
      initialValues={{ campaignId: data?.campaigns[0]?.id ?? "" }}
      onClose={() => setOpen(false)}
      onSubmit={async v => {
        await createFlashItem(orgId, String(v.campaignId),
          { sku: String(v.sku), campaignPrice: num(v.campaignPrice), quota: num(v.quota) });
        notifySuccess(t("Đã thêm sản phẩm flash sale.", "Flash sale item added.")); await reload();
      }} />
    <CrudFormModal isOpen={!!reserving}
      title={reserving ? t(`Giữ hàng ${reserving.sku}`, `Reserve ${reserving.sku}`) : ""}
      fields={[
        { name: "quantity", label: t("Số lượng", "Quantity"), type: "number", required: true, min: 1 },
        { name: "orderReference", label: t("Mã đơn hàng", "Order reference"), required: true },
      ]}
      initialValues={{ quantity: "1" }} onClose={() => setReserving(null)}
      onSubmit={async v => {
        if (!reserving) return;
        const r = await reserveFlashItem(orgId, reserving.id,
          { quantity: num(v.quantity), orderReference: String(v.orderReference) });
        setReservations(prev => [r, ...prev]);
        notifySuccess(t("Đã giữ hàng cho đơn.", "Reserved for order.")); await reload();
      }} />
  </React.Fragment>;
}

function EvaluateView() {
  const orgId = useOrgId(marketingOrgId);
  const [sku, setSku] = useState(""); const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState(""); const [channel, setChannel] = useState("pos");
  const [voucherCode, setVoucherCode] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PromotionEvaluation | null>(null);
  const [busy, setBusy] = useState(false);
  const { data } = useLoad(async () => {
    const [campaigns, vouchers] = await Promise.all([
      listCampaigns(orgId, {}, 1, 100), listVouchers(orgId, {}, 1, 100)]);
    return { campaigns: campaigns.items, vouchers: vouchers.items };
  }, [orgId]);
  const numeric = (setter: (v: string) => void, field: string) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      if (v !== "" && !/^\d+$/.test(v)) {
        setErrors(prev => ({ ...prev, [field]: t("Chỉ nhập số nguyên.", "Whole numbers only.") }));
        return;
      }
      setErrors(prev => ({ ...prev, [field]: "" })); setter(v);
    };
  const run = async () => {
    const next: Record<string, string> = {};
    if (!sku.trim()) next.sku = t("Vui lòng nhập mã sản phẩm.", "Enter a SKU.");
    if (!quantity || Number(quantity) < 1) next.quantity = t("Số lượng từ 1 trở lên.", "Quantity at least 1.");
    if (!unitPrice || Number(unitPrice) < 1) next.unitPrice = t("Đơn giá từ 1 ₫ trở lên.", "Unit price at least 1 VND.");
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      setResult(await evaluatePromotions(orgId, {
        lines: [{ sku: sku.trim(), quantity: Number(quantity), unitPrice: Number(unitPrice) }],
        channel, voucherCode: voucherCode.trim() || undefined,
      }));
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Chiến dịch đang chạy", "Active campaigns"), value: fmtNum((data?.campaigns ?? []).filter(c => c.status === "active").length), icon: "ri-megaphone-line", color: "primary" },
      { label: t("Voucher đang hoạt động", "Active vouchers"), value: fmtNum((data?.vouchers ?? []).filter(v => v.status === "active").length), icon: "ri-coupon-3-line", color: "success" },
      { label: t("Tổng chiến dịch", "Total campaigns"), value: fmtNum(data?.campaigns.length ?? 0), icon: "ri-stack-line", color: "info" },
      { label: t("Tổng voucher", "Total vouchers"), value: fmtNum(data?.vouchers.length ?? 0), icon: "ri-price-tag-3-line", color: "warning" },
    ]} />
    <Row>
      <Col xl={5}><Card><CardBody>
        <h5 className="card-title">{t("Thử tính khuyến mãi cho giỏ hàng", "Try a basket")}</h5>
        <FormGroup className="mb-3"><Label>{t("Mã sản phẩm", "SKU")} *</Label>
          <Input value={sku} invalid={!!errors.sku} onChange={e => setSku(e.target.value)} />
          {errors.sku && <div className="invalid-feedback d-block">{errors.sku}</div>}</FormGroup>
        <Row>
          <Col md={6}><FormGroup className="mb-3"><Label>{t("Số lượng", "Quantity")} *</Label>
            <Input value={quantity} invalid={!!errors.quantity} onChange={numeric(setQuantity, "quantity")} />
            {errors.quantity && <div className="invalid-feedback d-block">{errors.quantity}</div>}</FormGroup></Col>
          <Col md={6}><FormGroup className="mb-3"><Label>{t("Đơn giá (₫)", "Unit price (VND)")} *</Label>
            <Input value={unitPrice} invalid={!!errors.unitPrice} onChange={numeric(setUnitPrice, "unitPrice")} />
            {errors.unitPrice && <div className="invalid-feedback d-block">{errors.unitPrice}</div>}</FormGroup></Col>
        </Row>
        <FormGroup className="mb-3"><Label>{t("Kênh bán", "Channel")}</Label>
          <Input type="select" value={channel} onChange={e => setChannel(e.target.value)}>
            <option value="pos">{t("Tại quầy", "Point of sale")}</option>
            <option value="online">Online</option>
          </Input></FormGroup>
        <FormGroup className="mb-3"><Label>{t("Mã voucher (nếu có)", "Voucher code (optional)")}</Label>
          <Input value={voucherCode} onChange={e => setVoucherCode(e.target.value.toUpperCase())} /></FormGroup>
        <Button color="primary" disabled={busy} onClick={() => void run()}>
          {busy ? <Spinner size="sm" /> : t("Tính khuyến mãi", "Evaluate")}</Button>
      </CardBody></Card></Col>
      <Col xl={7}><Card><CardBody>
        <h5 className="card-title">{t("Kết quả", "Result")}</h5>
        {!result
          ? <p className="text-muted">{t("Nhập giỏ hàng và bấm Tính khuyến mãi để xem mức giảm áp dụng thật.",
              "Enter a basket and evaluate to see the real discounts applied.")}</p>
          : <React.Fragment>
              <FieldList fields={[
                { label: t("Tạm tính", "Subtotal"), value: fmtVnd(result.subtotal) },
                { label: t("Tổng giảm", "Total discount"), value: fmtVnd(result.totalDiscount) },
                { label: t("Khách phải trả", "Payable"), value: fmtVnd(result.payable) },
              ]} />
              {result.discounts.length === 0
                ? <Alert color="info">{t("Không có khuyến mãi nào áp dụng cho giỏ này.", "No promotion applies to this basket.")}</Alert>
                : <Table size="sm"><thead><tr><th>{t("Chiến dịch", "Campaign")}</th><th>{t("Số tiền giảm", "Discount")}</th></tr></thead>
                  <tbody>{result.discounts.map((d, i) => (
                    <tr key={i}><td>{d.campaignName}{d.voucherCode ? ` (${d.voucherCode})` : ""}</td><td>{fmtVnd(d.amount)}</td></tr>))}
                  </tbody></Table>}
              {result.gifts.length > 0 && <p className="mb-0">{t("Quà tặng", "Gifts")}: {
                result.gifts.map(g => `${g.sku} ×${g.quantity}`).join(", ")}</p>}
            </React.Fragment>}
      </CardBody></Card></Col>
    </Row>
  </React.Fragment>;
}

function CartsView() {
  const orgId = useOrgId(marketingOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false); const [detail, setDetail] = useState<CartSession | null>(null);
  const { data, error, loading, reload } = useLoad(
    async () => (await listCarts(orgId, {}, 1, 100)).items, [orgId]);
  const carts = newestFirst(data ?? [], c => c.lastActivityAt);
  const rows = carts.filter(c => matches(search, c.channel,
    c.lines.map(l => l.sku).join(" ")));
  const series = lastDaysSeries(carts, c => c.createdAt);
  const statusBadge = (c: CartSession) =>
    c.status === "open" ? <StatusBadge color="warning">{t("Đang mở", "Open")}</StatusBadge>
    : c.status === "converted" ? <StatusBadge color="success">{t("Đã thành đơn", "Converted")}</StatusBadge>
    : <StatusBadge color="secondary">{t("Đã hết hạn", "Expired")}</StatusBadge>;
  return <React.Fragment>
    <KpiRow kpis={[
      { label: t("Giỏ đang mở", "Open carts"), value: fmtNum(carts.filter(c => c.status === "open").length), icon: "ri-shopping-cart-line", color: "warning" },
      { label: t("Giỏ đã thành đơn", "Converted carts"), value: fmtNum(carts.filter(c => c.status === "converted").length), icon: "ri-check-double-line", color: "success" },
      { label: t("Giá trị giỏ đang mở", "Open cart value"), value: fmtVnd(carts.filter(c => c.status === "open").reduce((s, c) => s + c.total, 0)), icon: "ri-wallet-3-line", color: "primary" },
      { label: t("Lượt nhắc đã gửi", "Reminders queued"), value: fmtNum(carts.reduce((s, c) => s + c.reminderCount, 0)), icon: "ri-notification-line", color: "info" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Giỏ hàng mới 14 ngày", "New carts, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Giỏ hàng", "Carts")} />
    <div className="d-flex justify-content-end mb-2">
      <Button color="light" size="sm" onClick={async () => {
        try { const r = await runCartReminders(orgId, {});
          notifySuccess(t(`Đã xếp hàng nhắc cho ${r.length} giỏ hàng.`, `Queued reminders for ${r.length} carts.`));
          await reload();
        } catch (e) { notifyError(e); }
      }}><i className="ri-notification-line me-1"></i>{t("Chạy nhắc giỏ bỏ quên", "Run cart reminders")}</Button>
    </div>
    <CrudDataTable title={t("Giỏ hàng bỏ quên", "Abandoned carts")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo kênh, mã sản phẩm…", "Search channel, SKU…")}
      onAdd={() => setOpen(true)} addLabel={t("Ghi nhận giỏ hàng", "Record cart")}
      rowKey={c => c.id} onRowClick={setDetail}
      emptyTitle={t("Chưa có giỏ hàng nào", "No carts yet")}
      columns={[
        { key: "channel", header: t("Kênh", "Channel"), render: c => c.channel },
        { key: "lines", header: t("Sản phẩm", "Items"), render: c =>
          c.lines.map(l => `${l.sku} ×${l.quantity}`).join(", ") || "—" },
        { key: "total", header: t("Giá trị giỏ", "Cart value"), render: c => fmtVnd(c.total) },
        { key: "reminders", header: t("Lượt nhắc", "Reminders"), render: c => fmtNum(c.reminderCount) },
        { key: "status", header: t("Trạng thái", "Status"), render: statusBadge },
        { key: "at", header: t("Hoạt động gần nhất", "Last activity"), render: c => fmtTime(c.lastActivityAt) },
      ]} />
    <CrudFormModal isOpen={open} title={t("Ghi nhận giỏ hàng", "Record cart")}
      fields={[
        { name: "channel", label: t("Kênh bán", "Channel"), type: "select", options: [
          { value: "online", label: "Online" }, { value: "pos", label: t("Tại quầy", "Point of sale") }] },
        { name: "sku", label: t("Mã sản phẩm", "SKU"), required: true },
        { name: "quantity", label: t("Số lượng", "Quantity"), type: "number", required: true, min: 1, col: 6 },
        { name: "unitPrice", label: t("Đơn giá (₫)", "Unit price (VND)"), type: "number", required: true, min: 1, col: 6 },
      ]}
      initialValues={{ channel: "online", quantity: "1" }} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await recordCartActivity(orgId, { channel: String(v.channel),
          lines: [{ sku: String(v.sku), quantity: num(v.quantity), unitPrice: num(v.unitPrice) }] });
        notifySuccess(t("Đã ghi nhận giỏ hàng.", "Cart recorded.")); await reload();
      }} />
    <DetailModal isOpen={!!detail} title={t("Chi tiết giỏ hàng", "Cart details")} onClose={() => setDetail(null)}>
      {detail && <React.Fragment>
        <FieldList fields={[
          { label: t("Kênh", "Channel"), value: detail.channel },
          { label: t("Trạng thái", "Status"), value: statusBadge(detail) },
          { label: t("Giá trị giỏ", "Cart value"), value: fmtVnd(detail.total) },
          { label: t("Lượt nhắc", "Reminders"), value: fmtNum(detail.reminderCount) },
          { label: t("Hoạt động gần nhất", "Last activity"), value: fmtTime(detail.lastActivityAt) },
        ]} />
        <Table size="sm"><thead><tr><th>{t("Mã sản phẩm", "SKU")}</th><th>{t("Số lượng", "Quantity")}</th><th>{t("Đơn giá", "Unit price")}</th></tr></thead>
          <tbody>{detail.lines.map((l, i) => (
            <tr key={i}><td>{l.sku}</td><td>{fmtNum(l.quantity)}</td><td>{fmtVnd(l.unitPrice)}</td></tr>))}
          </tbody></Table>
      </React.Fragment>}
    </DetailModal>
  </React.Fragment>;
}

const MarketingSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    campaigns: t("Chiến dịch & tự động hoá", "Campaigns & automation"),
    vouchers: t("Voucher / mã giảm giá", "Vouchers"),
    evaluate: t("Đánh giá khuyến mãi", "Promotion evaluation"),
    "flash-sales": "Flash sale",
    carts: t("Giỏ hàng bỏ quên", "Abandoned carts"),
    redemptions: t("Nhật ký đổi voucher", "Redemption log"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[section] ?? t("Marketing tự động", "Marketing automation")}
          pageTitle={t("Tăng trưởng · Marketing", "Growth · Marketing")} />
        <CrudToastContainer />
        {section === "campaigns" && <CampaignsView />}
        {section === "vouchers" && <VouchersView />}
        {section === "evaluate" && <EvaluateView />}
        {section === "flash-sales" && <FlashSalesView />}
        {section === "carts" && <CartsView />}
        {section === "redemptions" && <RedemptionsView />}
      </div>
    </div>
  );
};

export default MarketingSection;
