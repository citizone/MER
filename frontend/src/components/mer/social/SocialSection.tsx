"use client";

// social-live-commerce admin (Velzon views): unified inbox with a chat
// detail, channel connections, livestream sessions with comment rules,
// chatbot flows, care campaigns, assignment stats and draft orders.
// Channel providers are a seam: a channel that is not connected is
// shown as such and no message is claimed to be delivered externally.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, CardBody, Col, Input, Row, Spinner, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { ErrorNotice, errText, fmtNum, fmtTime, fmtVnd, useOrgId } from "@/components/mer/shared";
import {
  CrudDataTable, CrudRowActions, StatusBadge, type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal, type CrudFormValues } from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import {
  BarChartCard, DetailModal, FieldList, KpiRow, lastDaysSeries,
  matches, newestFirst, pageSlice, t,
} from "@/components/mer/marketing/ModuleKit";
import {
  assignConversation, confirmDraftOrder, createCareCampaign,
  createChannel, createChatbotFlow, createDraftOrder, createLiveSession,
  addCommentRule, deleteChannel, deleteChatbotFlow, deleteLiveSession,
  evaluateChatbotFlow, getAssignmentStats, getConversation,
  listCareCampaigns, listCareLogs, listChannels, listChatbotFlows,
  listCommentRules, listConversations, listDraftOrders, listLiveSessions,
  postMessage, requestTicket, resolveConversation, socialOrgId,
  updateChannel, updateChatbotFlow, updateLiveSession,
  type CareCampaign, type ChannelConnection, type ChatbotFlow,
  type CommentRule, type Conversation, type ConversationDetail,
  type DraftOrder, type LiveSession, type SocialChannelType,
} from "@/lib/mer/social";
import { listChannels as listOmniChannels } from "@/lib/mer/omnichannel";

const CHANNEL_TYPE_LABEL: Record<SocialChannelType, string> = {
  facebook: "Facebook", zalo: "Zalo", instagram: "Instagram",
  tiktok: "TikTok", shopee: "Shopee", lazada: "Lazada",
  livechat: "Live chat", other: t("Kênh khác", "Other"),
};
const num = (v: string | boolean | undefined) => Number(v ?? 0) || 0;
const optNum = (v: string | boolean | undefined) =>
  v === undefined || v === "" ? undefined : Number(v);
const PHONE_PATTERN = /^0\d{9}$/;
const PHONE_MESSAGE = t("Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.",
  "Phone number: 10 digits starting with 0.");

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

const channelStatusBadge = (c: ChannelConnection) =>
  c.status === "active"
    ? <StatusBadge color="success">{t("Đã kết nối", "Connected")}</StatusBadge>
    : c.status === "error"
      ? <StatusBadge color="danger">{t("Lỗi kết nối", "Connection error")}</StatusBadge>
      : <StatusBadge color="warning">{t("Chưa kết nối nhà cung cấp", "Provider not connected")}</StatusBadge>;

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={title} pageTitle={t("Bán hàng · Mạng xã hội & livestream", "Sales · Social & livestream")} />
      <CrudToastContainer />
      {children}
    </div></div>
  );
}

// ── Conversations ───────────────────────────────────────────────────────────
function ConversationsSection() {
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [reply, setReply] = useState(""); const [replyError, setReplyError] = useState("");
  const [busy, setBusy] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(async () => {
    const [conversations, channels] = await Promise.all([
      listConversations(orgId, {}, 1, 100), listChannels(orgId)]);
    return { conversations: conversations.items, channels };
  }, [orgId]);
  const conversations = newestFirst(data?.conversations ?? [], c => c.lastMessageAt);
  const channelName = (c: Conversation) =>
    data?.channels.find(ch => ch.id === c.channelId)?.name ?? CHANNEL_TYPE_LABEL[c.channelType];
  const rows = conversations.filter(c =>
    (!statusFilter || c.status === statusFilter) &&
    matches(search, c.customerName, c.phone, channelName(c), c.labels.join(" ")));
  const series = lastDaysSeries(conversations, c => c.createdAt);
  const statusBadge = (c: Conversation) => {
    const map: Record<Conversation["status"], [string, CrudBadgeColor]> = {
      open: [t("Đang mở", "Open"), "primary"],
      pending: [t("Chờ xử lý", "Pending"), "warning"],
      resolved: [t("Đã xử lý", "Resolved"), "success"],
      blocked: [t("Đã chặn", "Blocked"), "danger"],
      "manual-review": [t("Cần kiểm tra thủ công", "Manual review"), "info"],
    };
    const [label, color] = map[c.status];
    return <StatusBadge color={color}>{label}</StatusBadge>;
  };
  const openDetail = async (c: Conversation) => {
    try { setDetail(await getConversation(orgId, c.id)); setReply(""); setReplyError(""); }
    catch (e) { notifyError(e); }
  };
  const sendReply = async () => {
    if (!detail) return;
    if (!reply.trim()) { setReplyError(t("Vui lòng nhập nội dung trả lời.", "Enter a reply.")); return; }
    setBusy(true);
    try {
      await postMessage(orgId, detail.conversation.id, reply.trim());
      setDetail(await getConversation(orgId, detail.conversation.id));
      setReply(""); notifySuccess(t("Đã ghi nhận tin trả lời.", "Reply recorded."));
      await reload();
    } catch (e) { notifyError(e); } finally { setBusy(false); }
  };

  return <Shell title={t("Hội thoại khách hàng", "Customer conversations")}>
    <KpiRow kpis={[
      { label: t("Hội thoại đang mở", "Open conversations"), value: fmtNum(conversations.filter(c => c.status === "open").length), icon: "ri-chat-3-line", color: "primary", hint: `${fmtNum(conversations.length)} ${t("hội thoại", "conversations")}` },
      { label: t("Tin chưa đọc", "Unread messages"), value: fmtNum(conversations.reduce((s, c) => s + c.unreadCount, 0)), icon: "ri-mail-unread-line", color: "warning" },
      { label: t("Đã xử lý", "Resolved"), value: fmtNum(conversations.filter(c => c.status === "resolved").length), icon: "ri-check-double-line", color: "success" },
      { label: t("Kênh đã kết nối", "Connected channels"), value: fmtNum((data?.channels ?? []).filter(c => c.status === "active").length), icon: "ri-link", color: "info", hint: `${fmtNum(data?.channels.length ?? 0)} ${t("kênh", "channels")}` },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Hội thoại mới 14 ngày", "New conversations, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Hội thoại", "Conversations")} />
    <CrudDataTable title={t("Hộp thư hợp nhất", "Unified inbox")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo khách hàng, số điện thoại, kênh…", "Search customer, phone, channel…")}
      toolbar={<Input type="select" style={{ width: 200 }} value={statusFilter}
        onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
        <option value="">{t("Mọi trạng thái", "All statuses")}</option>
        <option value="open">{t("Đang mở", "Open")}</option>
        <option value="pending">{t("Chờ xử lý", "Pending")}</option>
        <option value="resolved">{t("Đã xử lý", "Resolved")}</option>
        <option value="manual-review">{t("Cần kiểm tra thủ công", "Manual review")}</option>
      </Input>}
      rowKey={c => c.id} onRowClick={c => void openDetail(c)}
      emptyTitle={t("Chưa có hội thoại nào", "No conversations yet")}
      emptyHint={t("Hội thoại xuất hiện khi kênh bán được kết nối và khách nhắn tin.",
        "Conversations appear once a channel is connected and customers write in.")}
      columns={[
        { key: "customer", header: t("Khách hàng", "Customer"), render: c => (
          <div><div className="fw-medium">{c.customerName || t("Khách hàng", "Customer")}</div>
          <div className="text-muted fs-12">{c.phone || channelName(c)}</div></div>) },
        { key: "channel", header: t("Kênh", "Channel"), render: c => CHANNEL_TYPE_LABEL[c.channelType] },
        { key: "source", header: t("Nguồn", "Source"), render: c =>
          c.source === "livestream" ? "Livestream" : c.source === "comment" ? t("Bình luận", "Comment") : t("Tin nhắn", "Chat") },
        { key: "unread", header: t("Chưa đọc", "Unread"), render: c =>
          c.unreadCount > 0 ? <StatusBadge color="danger">{fmtNum(c.unreadCount)}</StatusBadge> : "—" },
        { key: "status", header: t("Trạng thái", "Status"), render: statusBadge },
        { key: "at", header: t("Tin gần nhất", "Last message"), render: c => fmtTime(c.lastMessageAt) },
      ]} />
    <DetailModal isOpen={!!detail}
      title={detail?.conversation.customerName || t("Chi tiết hội thoại", "Conversation details")}
      onClose={() => setDetail(null)}
      footer={detail && <React.Fragment>
        <Button color="light" onClick={() => setAssignOpen(true)}>{t("Phân công", "Assign")}</Button>
        <Button color="light" onClick={() => setDraftOpen(true)}>{t("Tạo đơn nháp", "Draft order")}</Button>
        <Button color="light" onClick={() => setTicketOpen(true)}>{t("Tạo phiếu hỗ trợ", "Support ticket")}</Button>
        {detail.conversation.status !== "resolved" && (
          <Button color="success" onClick={async () => {
            try { await resolveConversation(orgId, detail.conversation.id);
              notifySuccess(t("Đã đánh dấu hội thoại đã xử lý.", "Conversation resolved."));
              setDetail(null); await reload();
            } catch (e) { notifyError(e); }
          }}>{t("Đã xử lý xong", "Mark resolved")}</Button>)}
      </React.Fragment>}>
      {detail && <React.Fragment>
        <FieldList fields={[
          { label: t("Kênh", "Channel"), value: channelName(detail.conversation) },
          { label: t("Số điện thoại", "Phone"), value: detail.conversation.phone || "—" },
          { label: t("Trạng thái", "Status"), value: statusBadge(detail.conversation) },
          { label: t("Nhãn", "Labels"), value: detail.conversation.labels.join(", ") || "—" },
        ]} />
        <div className="border rounded p-3 mb-3" style={{ maxHeight: 320, overflowY: "auto" }}>
          {detail.messages.length === 0
            ? <p className="text-muted mb-0">{t("Chưa có tin nhắn nào.", "No messages yet.")}</p>
            : newestFirst(detail.messages, m => m.createdAt).slice().reverse().map(m => (
              <div key={m.id} className={`d-flex mb-2 ${m.direction === "outbound" ? "justify-content-end" : ""}`}>
                <div className={`rounded p-2 ${m.direction === "outbound" ? "bg-primary-subtle" : "bg-light"}`} style={{ maxWidth: "80%" }}>
                  <div>{m.hidden ? t("(Nội dung đã ẩn để bảo vệ thông tin khách hàng)", "(Hidden to protect customer information)") : m.text}</div>
                  <div className="text-muted fs-11">{fmtTime(m.createdAt)}</div>
                </div>
              </div>))}
        </div>
        <div className="d-flex gap-2">
          <Input value={reply} invalid={!!replyError}
            placeholder={t("Nhập tin trả lời khách hàng…", "Reply to the customer…")}
            onChange={e => { setReply(e.target.value); setReplyError(""); }} />
          <Button color="primary" disabled={busy} onClick={() => void sendReply()}>
            {busy ? <Spinner size="sm" /> : t("Gửi", "Send")}</Button>
        </div>
        {replyError && <div className="invalid-feedback d-block">{replyError}</div>}
      </React.Fragment>}
    </DetailModal>
    <CrudFormModal isOpen={assignOpen} title={t("Phân công hội thoại", "Assign conversation")}
      fields={[
        { name: "mode", label: t("Cách phân công", "Assignment mode"), type: "select", options: [
          { value: "manual", label: t("Chỉ định nhân viên", "Specific agent") },
          { value: "round-robin", label: t("Luân phiên", "Round robin") },
          { value: "team", label: t("Theo đội", "By team") },
          { value: "shift", label: t("Theo ca", "By shift") }] },
        { name: "assigneeId", label: t("Mã nhân viên phụ trách", "Agent code"),
          validate: (v, values) => values.mode === "manual" && !v
            ? t("Vui lòng nhập mã nhân viên phụ trách.", "Enter the agent code.") : null },
      ]}
      initialValues={{ mode: "manual" }} onClose={() => setAssignOpen(false)}
      onSubmit={async v => {
        if (!detail) return;
        await assignConversation(orgId, detail.conversation.id, {
          mode: v.mode as "manual" | "round-robin" | "team" | "shift",
          assigneeId: String(v.assigneeId ?? "") || undefined });
        notifySuccess(t("Đã phân công hội thoại.", "Conversation assigned.")); await reload();
      }} />
    <CrudFormModal isOpen={draftOpen} title={t("Tạo đơn nháp từ hội thoại", "Draft order from conversation")}
      fields={[
        { name: "sku", label: t("Mã sản phẩm", "SKU"), required: true },
        { name: "quantity", label: t("Số lượng", "Quantity"), type: "number", required: true, min: 1, col: 6 },
        { name: "unitPrice", label: t("Đơn giá (₫)", "Unit price (VND)"), type: "number", min: 0, col: 6 },
        { name: "phone", label: t("Số điện thoại khách", "Customer phone"), type: "tel",
          pattern: PHONE_PATTERN, patternMessage: PHONE_MESSAGE },
        { name: "address", label: t("Địa chỉ giao hàng", "Delivery address") },
      ]}
      initialValues={{ quantity: "1" }} onClose={() => setDraftOpen(false)}
      onSubmit={async v => {
        if (!detail) return;
        await createDraftOrder(orgId, detail.conversation.id, {
          lines: [{ sku: String(v.sku), quantity: num(v.quantity), unitPrice: optNum(v.unitPrice) }],
          phone: String(v.phone ?? "") || undefined,
          address: String(v.address ?? "") || undefined });
        notifySuccess(t("Đã tạo đơn nháp.", "Draft order created.")); await reload();
      }} />
    <CrudFormModal isOpen={ticketOpen} title={t("Tạo phiếu hỗ trợ", "Create support ticket")}
      fields={[
        { name: "subject", label: t("Nội dung cần hỗ trợ", "Subject"), required: true },
        { name: "priority", label: t("Mức ưu tiên", "Priority"), type: "select", options: [
          { value: "low", label: t("Thấp", "Low") }, { value: "normal", label: t("Thường", "Normal") },
          { value: "high", label: t("Cao", "High") }, { value: "urgent", label: t("Khẩn cấp", "Urgent") }] },
      ]}
      initialValues={{ priority: "normal" }} onClose={() => setTicketOpen(false)}
      onSubmit={async v => {
        if (!detail) return;
        await requestTicket(orgId, detail.conversation.id, {
          subject: String(v.subject),
          priority: v.priority as "low" | "normal" | "high" | "urgent" });
        notifySuccess(t("Đã tạo phiếu hỗ trợ.", "Support ticket created."));
      }} />
  </Shell>;
}

// ── Channels ────────────────────────────────────────────────────────────────
function ChannelsSection() {
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ChannelConnection | null>(null);
  const [deleting, setDeleting] = useState<ChannelConnection | null>(null);
  const { data, error, loading, reload } = useLoad(() => listChannels(orgId), [orgId]);
  const channels = newestFirst(data ?? [], c => c.createdAt);
  const rows = channels.filter(c => matches(search, c.name, CHANNEL_TYPE_LABEL[c.channelType]));
  const byType = useMemo(() => {
    const counts = new Map<string, number>();
    channels.forEach(c => counts.set(CHANNEL_TYPE_LABEL[c.channelType],
      (counts.get(CHANNEL_TYPE_LABEL[c.channelType]) ?? 0) + 1));
    return { labels: [...counts.keys()], values: [...counts.values()] };
  }, [channels]);
  return <Shell title={t("Kênh bán hàng", "Sales channels")}>
    <KpiRow kpis={[
      { label: t("Tổng kênh", "Total channels"), value: fmtNum(channels.length), icon: "ri-store-2-line", color: "primary" },
      { label: t("Đã kết nối", "Connected"), value: fmtNum(channels.filter(c => c.status === "active").length), icon: "ri-link", color: "success" },
      { label: t("Chưa kết nối", "Not connected"), value: fmtNum(channels.filter(c => c.status === "disconnected").length), icon: "ri-link-unlink", color: "warning" },
      { label: t("Lỗi kết nối", "Connection errors"), value: fmtNum(channels.filter(c => c.status === "error").length), icon: "ri-error-warning-line", color: "danger" },
    ]} />
    <ErrorNotice error={error} />
    {channels.length > 0 && channels.every(c => c.status !== "active") && (
      <Alert color="warning">{t(
        "Chưa có kênh nào kết nối với nhà cung cấp: tin nhắn khách hàng chưa được nhận/gửi qua các kênh này.",
        "No channel is connected to its provider yet: customer messages are not received or sent through them.")}</Alert>)}
    <BarChartCard title={t("Kênh theo nền tảng", "Channels by platform")}
      labels={byType.labels} values={byType.values} seriesName={t("Kênh", "Channels")} />
    <CrudDataTable title={t("Danh sách kênh", "Channels")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => { setEditing(null); setOpen(true); }} addLabel={t("Thêm kênh", "Add channel")}
      rowKey={c => c.id} emptyTitle={t("Chưa có kênh bán nào", "No channels yet")}
      columns={[
        { key: "name", header: t("Tên kênh", "Channel name"), render: c => <span className="fw-medium">{c.name}</span> },
        { key: "type", header: t("Nền tảng", "Platform"), render: c => CHANNEL_TYPE_LABEL[c.channelType] },
        { key: "status", header: t("Kết nối", "Connection"), render: channelStatusBadge },
        { key: "created", header: t("Ngày tạo", "Created"), render: c => fmtTime(c.createdAt) },
        { key: "actions", header: "", render: c => <CrudRowActions actions={[
          { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-line", onClick: () => { setEditing(c); setOpen(true); } },
          { label: t("Xoá kênh", "Delete channel"), icon: "ri-delete-bin-line", color: "danger", onClick: () => setDeleting(c) },
        ]} /> },
      ]} />
    <CrudFormModal isOpen={open}
      title={editing ? t("Chỉnh sửa kênh", "Edit channel") : t("Thêm kênh bán", "Add channel")}
      fields={editing ? [
        { name: "name", label: t("Tên kênh", "Channel name"), required: true },
        { name: "status", label: t("Trạng thái kết nối", "Connection status"), type: "select", options: [
          { value: "active", label: t("Đã kết nối", "Connected") },
          { value: "disconnected", label: t("Chưa kết nối", "Not connected") },
          { value: "error", label: t("Lỗi kết nối", "Connection error") }] },
      ] : [
        { name: "name", label: t("Tên kênh", "Channel name"), required: true },
        { name: "channelType", label: t("Nền tảng", "Platform"), type: "select",
          options: Object.entries(CHANNEL_TYPE_LABEL).map(([value, label]) => ({ value, label })) },
        { name: "externalId", label: t("Mã trang/kênh phía nhà cung cấp", "Provider page/channel code"), required: true },
      ]}
      initialValues={editing ? { name: editing.name, status: editing.status } : { channelType: "facebook" }}
      onClose={() => setOpen(false)}
      onSubmit={async (v: CrudFormValues) => {
        if (editing) await updateChannel(orgId, editing.id,
          { name: String(v.name), status: v.status as ChannelConnection["status"] });
        else await createChannel(orgId, { name: String(v.name),
          channelType: v.channelType as SocialChannelType, externalId: String(v.externalId) });
        notifySuccess(t("Đã lưu kênh bán.", "Channel saved.")); await reload();
      }} />
    <DeleteConfirmModal isOpen={!!deleting} title={t("Xoá kênh bán?", "Delete channel?")}
      message={deleting ? t(`Kênh “${deleting.name}” sẽ bị xoá.`, `Channel “${deleting.name}” will be deleted.`) : ""}
      onClose={() => setDeleting(null)}
      onConfirm={async () => { if (deleting) { await deleteChannel(orgId, deleting.id);
        notifySuccess(t("Đã xoá kênh bán.", "Channel deleted.")); await reload(); } }} />
  </Shell>;
}

function WebhooksSection() {
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(() => listChannels(orgId), [orgId]);
  const channels = newestFirst(data ?? [], c => c.createdAt);
  const rows = channels.filter(c => matches(search, c.name, CHANNEL_TYPE_LABEL[c.channelType]));
  return <Shell title={t("Nhận tin từ kênh bán", "Channel message intake")}>
    <KpiRow kpis={[
      { label: t("Kênh đang nhận tin", "Channels receiving"), value: fmtNum(channels.filter(c => c.status === "active").length), icon: "ri-inbox-line", color: "success" },
      { label: t("Kênh chưa kết nối", "Not connected"), value: fmtNum(channels.filter(c => c.status === "disconnected").length), icon: "ri-link-unlink", color: "warning" },
      { label: t("Kênh lỗi", "Channels in error"), value: fmtNum(channels.filter(c => c.status === "error").length), icon: "ri-error-warning-line", color: "danger" },
      { label: t("Tổng kênh", "Total channels"), value: fmtNum(channels.length), icon: "ri-store-2-line", color: "primary" },
    ]} />
    <ErrorNotice error={error} />
    <Alert color="info">{t(
      "Việc nhận tin nhắn/bình luận từ nền tảng được cấu hình khi kết nối nhà cung cấp cho từng kênh. Kênh chưa kết nối sẽ không nhận được tin mới.",
      "Receiving messages/comments is configured when each channel's provider is connected. Disconnected channels receive nothing new.")}</Alert>
    <CrudDataTable title={t("Trạng thái nhận tin theo kênh", "Intake status by channel")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      rowKey={c => c.id} emptyTitle={t("Chưa có kênh bán nào", "No channels yet")}
      columns={[
        { key: "name", header: t("Tên kênh", "Channel name"), render: c => <span className="fw-medium">{c.name}</span> },
        { key: "type", header: t("Nền tảng", "Platform"), render: c => CHANNEL_TYPE_LABEL[c.channelType] },
        { key: "status", header: t("Kết nối", "Connection"), render: channelStatusBadge },
        { key: "updated", header: t("Cập nhật gần nhất", "Last updated"), render: c => fmtTime(c.updatedAt) },
      ]} />
  </Shell>;
}

// ── Live sessions ───────────────────────────────────────────────────────────
function LiveSessionsSection() {
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LiveSession | null>(null);
  const [deleting, setDeleting] = useState<LiveSession | null>(null);
  const [detail, setDetail] = useState<LiveSession | null>(null);
  const [rules, setRules] = useState<CommentRule[]>([]);
  const [ruleOpen, setRuleOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(async () => {
    const [sessions, channels] = await Promise.all([listLiveSessions(orgId), listChannels(orgId)]);
    return { sessions, channels };
  }, [orgId]);
  const sessions = newestFirst(data?.sessions ?? [], s => s.scheduledAt);
  const channelName = (id: string) => data?.channels.find(c => c.id === id)?.name ?? "—";
  const rows = sessions.filter(s => matches(search, s.title, channelName(s.channelId)));
  const series = lastDaysSeries(sessions, s => s.createdAt);
  const statusBadge = (s: LiveSession) =>
    s.status === "live" ? <StatusBadge color="danger">{t("Đang phát trực tiếp", "Live now")}</StatusBadge>
    : s.status === "scheduled" ? <StatusBadge color="info">{t("Đã lên lịch", "Scheduled")}</StatusBadge>
    : <StatusBadge color="secondary">{t("Đã kết thúc", "Ended")}</StatusBadge>;
  const openDetail = async (s: LiveSession) => {
    setDetail(s); setRules([]);
    try { setRules(newestFirst(await listCommentRules(orgId, s.id), r => r.createdAt)); }
    catch (e) { notifyError(e); }
  };
  const setStatus = async (s: LiveSession, status: LiveSession["status"]) => {
    try { await updateLiveSession(orgId, s.id, { status });
      notifySuccess(t("Đã cập nhật phiên livestream.", "Live session updated.")); await reload();
    } catch (e) { notifyError(e); }
  };
  return <Shell title={t("Phiên livestream", "Livestream sessions")}>
    <KpiRow kpis={[
      { label: t("Đang phát trực tiếp", "Live now"), value: fmtNum(sessions.filter(s => s.status === "live").length), icon: "ri-live-line", color: "danger" },
      { label: t("Đã lên lịch", "Scheduled"), value: fmtNum(sessions.filter(s => s.status === "scheduled").length), icon: "ri-calendar-line", color: "info" },
      { label: t("Đã kết thúc", "Ended"), value: fmtNum(sessions.filter(s => s.status === "ended").length), icon: "ri-check-line", color: "secondary" },
      { label: t("Tổng phiên", "Total sessions"), value: fmtNum(sessions.length), icon: "ri-video-line", color: "primary" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Phiên livestream tạo mới 14 ngày", "Sessions created, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Phiên", "Sessions")} />
    <CrudDataTable title={t("Danh sách phiên livestream", "Live sessions")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo tiêu đề, kênh…", "Search title, channel…")}
      onAdd={() => { setEditing(null); setOpen(true); }} addLabel={t("Lên lịch livestream", "Schedule livestream")}
      rowKey={s => s.id} onRowClick={s => void openDetail(s)}
      emptyTitle={t("Chưa có phiên livestream nào", "No live sessions yet")}
      columns={[
        { key: "title", header: t("Tiêu đề", "Title"), render: s => <span className="fw-medium">{s.title}</span> },
        { key: "channel", header: t("Kênh", "Channel"), render: s => channelName(s.channelId) },
        { key: "at", header: t("Thời gian phát", "Scheduled at"), render: s => fmtTime(s.scheduledAt) },
        { key: "status", header: t("Trạng thái", "Status"), render: statusBadge },
        { key: "actions", header: "", render: s => <CrudRowActions actions={[
          { label: t("Xem quy tắc chốt đơn", "Comment rules"), icon: "ri-eye-line", onClick: () => void openDetail(s) },
          { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-line", onClick: () => { setEditing(s); setOpen(true); } },
          { label: t("Bắt đầu phát", "Go live"), icon: "ri-play-line", hidden: s.status !== "scheduled",
            onClick: () => void setStatus(s, "live") },
          { label: t("Kết thúc phiên", "End session"), icon: "ri-stop-line", hidden: s.status !== "live",
            onClick: () => void setStatus(s, "ended") },
          { label: t("Xoá phiên", "Delete session"), icon: "ri-delete-bin-line", color: "danger",
            onClick: () => setDeleting(s) },
        ]} /> },
      ]} />
    <CrudFormModal isOpen={open}
      title={editing ? t("Chỉnh sửa phiên livestream", "Edit live session") : t("Lên lịch livestream", "Schedule livestream")}
      fields={[
        { name: "title", label: t("Tiêu đề phiên", "Session title"), required: true },
        ...(editing ? [] : [{ name: "channelId", label: t("Kênh phát", "Channel"), type: "select" as const, required: true,
          options: (data?.channels ?? []).map(c => ({ value: c.id, label: c.name })) }]),
        { name: "scheduledAt", label: t("Ngày phát", "Date"), type: "date", required: true },
      ]}
      initialValues={editing
        ? { title: editing.title, scheduledAt: new Date(editing.scheduledAt).toISOString().slice(0, 10) }
        : { channelId: data?.channels[0]?.id ?? "", scheduledAt: new Date().toISOString().slice(0, 10) }}
      onClose={() => setOpen(false)}
      onSubmit={async v => {
        const at = new Date(String(v.scheduledAt)).getTime();
        if (editing) await updateLiveSession(orgId, editing.id, { title: String(v.title), scheduledAt: at });
        else await createLiveSession(orgId, { channelId: String(v.channelId), title: String(v.title), scheduledAt: at });
        notifySuccess(t("Đã lưu phiên livestream.", "Live session saved.")); await reload();
      }} />
    <DeleteConfirmModal isOpen={!!deleting} title={t("Xoá phiên livestream?", "Delete live session?")}
      message={deleting ? t(`Phiên “${deleting.title}” sẽ bị xoá.`, `Session “${deleting.title}” will be deleted.`) : ""}
      onClose={() => setDeleting(null)}
      onConfirm={async () => { if (deleting) { await deleteLiveSession(orgId, deleting.id);
        notifySuccess(t("Đã xoá phiên livestream.", "Live session deleted.")); await reload(); } }} />
    <DetailModal isOpen={!!detail} title={detail?.title ?? ""} onClose={() => setDetail(null)}
      footer={detail && <Button color="primary" onClick={() => setRuleOpen(true)}>
        {t("Thêm quy tắc chốt đơn", "Add comment rule")}</Button>}>
      {detail && <React.Fragment>
        <FieldList fields={[
          { label: t("Kênh", "Channel"), value: channelName(detail.channelId) },
          { label: t("Thời gian phát", "Scheduled at"), value: fmtTime(detail.scheduledAt) },
          { label: t("Trạng thái", "Status"), value: statusBadge(detail) },
        ]} />
        <h6>{t("Quy tắc chốt đơn từ bình luận", "Comment-to-order rules")}</h6>
        {rules.length === 0
          ? <p className="text-muted">{t("Chưa có quy tắc nào. Thêm cú pháp bình luận để khách chốt đơn nhanh.",
              "No rules yet. Add a comment syntax so viewers can order quickly.")}</p>
          : <Table size="sm"><thead><tr>
              <th>{t("Cú pháp bình luận", "Comment syntax")}</th>
              <th>{t("Mã sản phẩm", "SKU")}</th><th>{t("Số lượng", "Quantity")}</th></tr></thead>
            <tbody>{rules.map(r => (
              <tr key={r.id}><td className="fw-medium">{r.pattern}</td><td>{r.sku}</td><td>{fmtNum(r.quantity)}</td></tr>))}
            </tbody></Table>}
      </React.Fragment>}
    </DetailModal>
    <CrudFormModal isOpen={ruleOpen} title={t("Thêm quy tắc chốt đơn", "Add comment rule")}
      fields={[
        { name: "pattern", label: t("Cú pháp bình luận (ví dụ: CHOT1)", "Comment syntax (e.g. CHOT1)"), required: true },
        { name: "sku", label: t("Mã sản phẩm", "SKU"), required: true },
        { name: "quantity", label: t("Số lượng mỗi lượt chốt", "Quantity per comment"), type: "number", min: 1 },
      ]}
      initialValues={{ quantity: "1" }} onClose={() => setRuleOpen(false)}
      onSubmit={async v => {
        if (!detail) return;
        await addCommentRule(orgId, detail.id, { pattern: String(v.pattern),
          sku: String(v.sku), quantity: num(v.quantity) || 1 });
        notifySuccess(t("Đã thêm quy tắc chốt đơn.", "Comment rule added."));
        await openDetail(detail);
      }} />
  </Shell>;
}

// ── Care campaigns ──────────────────────────────────────────────────────────
function CareCampaignsSection() {
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [logSearch, setLogSearch] = useState(""); const [logPage, setLogPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(async () => {
    const [campaigns, logs] = await Promise.all([listCareCampaigns(orgId), listCareLogs(orgId)]);
    return { campaigns, logs };
  }, [orgId]);
  const campaigns = newestFirst(data?.campaigns ?? [], c => c.createdAt);
  const logs = newestFirst(data?.logs ?? [], l => l.sentAt);
  const triggerLabel = (c: CareCampaign) => ({
    "order-created": t("Đơn mới tạo", "Order created"),
    shipping: t("Đang giao hàng", "Shipping"),
    delivered: t("Đã giao hàng", "Delivered"),
    failed: t("Giao thất bại", "Delivery failed"),
  }[c.triggerStatus]);
  const rows = campaigns.filter(c => matches(search, c.name, c.template));
  const logRows = logs.filter(l => matches(logSearch, l.text, l.orderId));
  const series = lastDaysSeries(logs, l => l.sentAt);
  return <Shell title={t("Chiến dịch chăm sóc khách hàng", "Customer care campaigns")}>
    <KpiRow kpis={[
      { label: t("Chiến dịch chăm sóc", "Care campaigns"), value: fmtNum(campaigns.length), icon: "ri-heart-line", color: "primary" },
      { label: t("Đang hoạt động", "Active"), value: fmtNum(campaigns.filter(c => c.active).length), icon: "ri-play-line", color: "success" },
      { label: t("Tin chăm sóc đã ghi nhận", "Care messages recorded"), value: fmtNum(logs.length), icon: "ri-send-plane-line", color: "info" },
      { label: t("Mẫu tin theo trạng thái đơn", "Order-status templates"), value: fmtNum(new Set(campaigns.map(c => c.triggerStatus)).size), icon: "ri-file-text-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Tin chăm sóc 14 ngày", "Care messages, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Tin nhắn", "Messages")} />
    <CrudDataTable title={t("Chiến dịch chăm sóc", "Care campaigns")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => setOpen(true)} addLabel={t("Thêm chiến dịch chăm sóc", "Add care campaign")}
      rowKey={c => c.id} emptyTitle={t("Chưa có chiến dịch chăm sóc nào", "No care campaigns yet")}
      columns={[
        { key: "name", header: t("Tên chiến dịch", "Campaign"), render: c => <span className="fw-medium">{c.name}</span> },
        { key: "trigger", header: t("Khi đơn hàng", "Order status"), render: triggerLabel },
        { key: "template", header: t("Mẫu tin", "Template"), render: c => c.template },
        { key: "status", header: t("Trạng thái", "Status"), render: c =>
          <StatusBadge color={c.active ? "success" : "secondary"}>
            {c.active ? t("Đang hoạt động", "Active") : t("Tạm dừng", "Paused")}</StatusBadge> },
        { key: "created", header: t("Ngày tạo", "Created"), render: c => fmtTime(c.createdAt) },
      ]} />
    <CrudDataTable title={t("Nhật ký tin chăm sóc", "Care message log")} loading={loading}
      rows={pageSlice(logRows, logPage)} total={logRows.length} page={logPage} pageSize={10}
      onPageChange={setLogPage} searchValue={logSearch}
      onSearchChange={v => { setLogSearch(v); setLogPage(1); }}
      searchPlaceholder={t("Tìm theo nội dung, mã đơn…", "Search content, order…")}
      rowKey={l => l.id} emptyTitle={t("Chưa có tin chăm sóc nào", "No care messages yet")}
      columns={[
        { key: "order", header: t("Đơn hàng", "Order"), render: l => l.orderId },
        { key: "text", header: t("Nội dung", "Content"), render: l => l.text },
        { key: "at", header: t("Thời gian", "Time"), render: l => fmtTime(l.sentAt) },
      ]} />
    <CrudFormModal isOpen={open} title={t("Thêm chiến dịch chăm sóc", "Add care campaign")}
      fields={[
        { name: "name", label: t("Tên chiến dịch", "Campaign name"), required: true },
        { name: "triggerStatus", label: t("Gửi khi đơn hàng", "Send when order is"), type: "select", options: [
          { value: "order-created", label: t("Mới tạo", "Created") },
          { value: "shipping", label: t("Đang giao", "Shipping") },
          { value: "delivered", label: t("Đã giao", "Delivered") },
          { value: "failed", label: t("Giao thất bại", "Delivery failed") }] },
        { name: "template", label: t("Mẫu tin nhắn", "Message template"), type: "textarea", required: true,
          helpText: t("Dùng {orderId} để chèn mã đơn hàng tự động.", "Use {orderId} to insert the order code.") },
      ]}
      initialValues={{ triggerStatus: "delivered" }} onClose={() => setOpen(false)}
      onSubmit={async v => {
        await createCareCampaign(orgId, { name: String(v.name),
          triggerStatus: v.triggerStatus as CareCampaign["triggerStatus"],
          template: String(v.template) });
        notifySuccess(t("Đã tạo chiến dịch chăm sóc.", "Care campaign created.")); await reload();
      }} />
  </Shell>;
}

// ── Chatbot flows ───────────────────────────────────────────────────────────
function ChatbotFlowsSection() {
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ChatbotFlow | null>(null);
  const [deleting, setDeleting] = useState<ChatbotFlow | null>(null);
  const [detail, setDetail] = useState<ChatbotFlow | null>(null);
  const [testText, setTestText] = useState(""); const [testResult, setTestResult] = useState("");
  const { data, error, loading, reload } = useLoad(async () => {
    const [flows, channels] = await Promise.all([listChatbotFlows(orgId), listChannels(orgId)]);
    return { flows, channels };
  }, [orgId]);
  const flows = newestFirst(data?.flows ?? [], f => f.createdAt);
  const channelName = (f: ChatbotFlow) =>
    data?.channels.find(c => c.id === f.channelId)?.name ?? t("Mọi kênh", "All channels");
  const rows = flows.filter(f => matches(search, f.name, channelName(f)));
  return <Shell title={t("Kịch bản chatbot", "Chatbot flows")}>
    <KpiRow kpis={[
      { label: t("Kịch bản chatbot", "Chatbot flows"), value: fmtNum(flows.length), icon: "ri-robot-line", color: "primary" },
      { label: t("Đang hoạt động", "Active"), value: fmtNum(flows.filter(f => f.active).length), icon: "ri-play-line", color: "success" },
      { label: t("Quy tắc từ khoá", "Keyword rules"), value: fmtNum(flows.reduce((s, f) => s + f.blocks.length, 0)), icon: "ri-key-line", color: "info" },
      { label: t("Kênh đã kết nối", "Connected channels"), value: fmtNum((data?.channels ?? []).filter(c => c.status === "active").length), icon: "ri-link", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Quy tắc từ khoá theo kịch bản", "Keyword rules by flow")}
      labels={flows.slice(0, 8).map(f => f.name)}
      values={flows.slice(0, 8).map(f => f.blocks.length)}
      seriesName={t("Quy tắc", "Rules")} />
    <CrudDataTable title={t("Danh sách kịch bản", "Flows")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      onAdd={() => { setEditing(null); setOpen(true); }} addLabel={t("Thêm kịch bản", "Add flow")}
      rowKey={f => f.id} onRowClick={f => { setDetail(f); setTestResult(""); setTestText(""); }}
      emptyTitle={t("Chưa có kịch bản chatbot nào", "No chatbot flows yet")}
      columns={[
        { key: "name", header: t("Kịch bản", "Flow"), render: f => <span className="fw-medium">{f.name}</span> },
        { key: "channel", header: t("Kênh áp dụng", "Channel"), render: channelName },
        { key: "blocks", header: t("Quy tắc từ khoá", "Keyword rules"), render: f => fmtNum(f.blocks.length) },
        { key: "status", header: t("Trạng thái", "Status"), render: f =>
          <StatusBadge color={f.active ? "success" : "secondary"}>
            {f.active ? t("Đang hoạt động", "Active") : t("Tạm dừng", "Paused")}</StatusBadge> },
        { key: "actions", header: "", render: f => <CrudRowActions actions={[
          { label: t("Xem & thử kịch bản", "View & test"), icon: "ri-eye-line",
            onClick: () => { setDetail(f); setTestResult(""); setTestText(""); } },
          { label: t("Chỉnh sửa", "Edit"), icon: "ri-pencil-line", onClick: () => { setEditing(f); setOpen(true); } },
          { label: f.active ? t("Tạm dừng", "Pause") : t("Kích hoạt", "Activate"), icon: "ri-play-line",
            onClick: async () => { try { await updateChatbotFlow(orgId, f.id, { active: !f.active });
              notifySuccess(t("Đã cập nhật kịch bản.", "Flow updated.")); await reload();
            } catch (e) { notifyError(e); } } },
          { label: t("Xoá kịch bản", "Delete flow"), icon: "ri-delete-bin-line", color: "danger",
            onClick: () => setDeleting(f) },
        ]} /> },
      ]} />
    <CrudFormModal isOpen={open}
      title={editing ? t("Chỉnh sửa kịch bản", "Edit flow") : t("Thêm kịch bản chatbot", "Add chatbot flow")}
      fields={[
        { name: "name", label: t("Tên kịch bản", "Flow name"), required: true },
        { name: "keywords", label: t("Từ khoá kích hoạt (cách nhau dấu phẩy)", "Trigger keywords (comma separated)"), required: true },
        { name: "reply", label: t("Tin trả lời tự động", "Auto reply"), type: "textarea", required: true },
        { name: "fallbackReply", label: t("Tin trả lời khi không khớp từ khoá", "Fallback reply"), type: "textarea" },
      ]}
      initialValues={editing ? {
        name: editing.name,
        keywords: editing.blocks[0]?.keywords.join(", ") ?? "",
        reply: editing.blocks[0]?.reply ?? "",
        fallbackReply: editing.fallbackReply ?? "",
      } : {}}
      onClose={() => setOpen(false)}
      onSubmit={async v => {
        const blocks = [{ id: editing?.blocks[0]?.id ?? `block-${Date.now()}`,
          keywords: String(v.keywords).split(",").map(s => s.trim()).filter(Boolean),
          reply: String(v.reply) }];
        if (editing) await updateChatbotFlow(orgId, editing.id,
          { name: String(v.name), blocks, fallbackReply: String(v.fallbackReply ?? "") || undefined });
        else await createChatbotFlow(orgId,
          { name: String(v.name), blocks, fallbackReply: String(v.fallbackReply ?? "") || undefined });
        notifySuccess(t("Đã lưu kịch bản chatbot.", "Chatbot flow saved.")); await reload();
      }} />
    <DeleteConfirmModal isOpen={!!deleting} title={t("Xoá kịch bản chatbot?", "Delete chatbot flow?")}
      message={deleting ? t(`Kịch bản “${deleting.name}” sẽ bị xoá.`, `Flow “${deleting.name}” will be deleted.`) : ""}
      onClose={() => setDeleting(null)}
      onConfirm={async () => { if (deleting) { await deleteChatbotFlow(orgId, deleting.id);
        notifySuccess(t("Đã xoá kịch bản.", "Flow deleted.")); await reload(); } }} />
    <DetailModal isOpen={!!detail} title={detail?.name ?? ""} onClose={() => setDetail(null)}>
      {detail && <React.Fragment>
        <Table size="sm"><thead><tr>
          <th>{t("Từ khoá", "Keywords")}</th><th>{t("Trả lời tự động", "Auto reply")}</th></tr></thead>
          <tbody>{detail.blocks.map(b => (
            <tr key={b.id}><td>{b.keywords.join(", ")}</td><td>{b.reply}</td></tr>))}
          </tbody></Table>
        {detail.fallbackReply && <p className="text-muted">
          {t("Khi không khớp từ khoá", "Fallback")}: {detail.fallbackReply}</p>}
        <div className="d-flex gap-2">
          <Input value={testText} placeholder={t("Nhập tin nhắn khách để thử…", "Type a customer message to test…")}
            onChange={e => setTestText(e.target.value)} />
          <Button color="primary" disabled={!testText.trim()} onClick={async () => {
            try { const r = await evaluateChatbotFlow(orgId, detail.id, testText.trim());
              setTestResult(r.matched
                ? `${t("Khớp từ khoá. Trả lời", "Matched. Reply")}: ${r.reply ?? ""}`
                : t("Không khớp từ khoá nào; chuyển cho nhân viên xử lý.",
                    "No keyword matched; hand off to an agent."));
            } catch (e) { notifyError(e); }
          }}>{t("Thử", "Test")}</Button>
        </div>
        {testResult && <Alert color="info" className="mt-3 mb-0">{testResult}</Alert>}
      </React.Fragment>}
    </DetailModal>
  </Shell>;
}

// ── Assignments & draft orders ──────────────────────────────────────────────
function AssignmentsSection() {
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(() => getAssignmentStats(orgId), [orgId]);
  const stats = [...(data ?? [])].sort((a, b) => b.handled - a.handled);
  const labelled = stats.map((s, i) => ({ ...s, label: `${t("Nhân viên", "Agent")} ${i + 1}` }));
  const rows = labelled.filter(s => matches(search, s.label));
  return <Shell title={t("Phân công xử lý hội thoại", "Conversation assignment")}>
    <KpiRow kpis={[
      { label: t("Nhân viên phụ trách", "Agents"), value: fmtNum(stats.length), icon: "ri-team-line", color: "primary" },
      { label: t("Hội thoại đã phân công", "Assigned"), value: fmtNum(stats.reduce((s, x) => s + x.assigned, 0)), icon: "ri-share-line", color: "info" },
      { label: t("Hội thoại đã xử lý", "Handled"), value: fmtNum(stats.reduce((s, x) => s + x.handled, 0)), icon: "ri-check-double-line", color: "success" },
      { label: t("Tỷ lệ xử lý trung bình", "Average handling rate"),
        value: stats.length ? `${Math.round(stats.reduce((s, x) => s + x.ratio, 0) / stats.length * 100)}%` : "—",
        icon: "ri-percent-line", color: "warning" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Hội thoại đã xử lý theo nhân viên", "Handled by agent")}
      labels={labelled.slice(0, 8).map(s => s.label)}
      values={labelled.slice(0, 8).map(s => s.handled)}
      seriesName={t("Đã xử lý", "Handled")} />
    <CrudDataTable title={t("Hiệu quả phân công", "Assignment performance")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      rowKey={s => s.agentId} emptyTitle={t("Chưa có dữ liệu phân công", "No assignment data yet")}
      columns={[
        { key: "agent", header: t("Nhân viên", "Agent"), render: s => <span className="fw-medium">{s.label}</span> },
        { key: "assigned", header: t("Được phân công", "Assigned"), render: s => fmtNum(s.assigned) },
        { key: "handled", header: t("Đã xử lý", "Handled"), render: s => fmtNum(s.handled) },
        { key: "ratio", header: t("Tỷ lệ xử lý", "Handling rate"), render: s => `${Math.round(s.ratio * 100)}%` },
      ]} />
  </Shell>;
}

function DraftOrdersSection() {
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<DraftOrder | null>(null);
  const { data, error, loading, reload } = useLoad(() => listDraftOrders(orgId), [orgId]);
  const { data: omniChannels } = useLoad(
    () => listOmniChannels(orgId, {}, 1, 100),
    [orgId]
  );
  const orders = newestFirst(data ?? [], o => o.createdAt);
  const rows = orders.filter(o => matches(search, o.number, o.phone,
    o.lines.map(l => l.sku).join(" ")));
  const series = lastDaysSeries(orders, o => o.createdAt);
  const statusBadge = (o: DraftOrder) => {
    const map: Record<DraftOrder["status"], [string, CrudBadgeColor]> = {
      draft: [t("Bản nháp", "Draft"), "warning"],
      "handed-off": [t("Đã chuyển thành đơn", "Handed off"), "success"],
      confirmed: [t("Đã xác nhận thành đơn", "Confirmed as order"), "success"],
      "needs-info": [t("Thiếu thông tin", "Needs info"), "info"],
      cancelled: [t("Đã huỷ", "Cancelled"), "secondary"],
    };
    const [label, color] = map[o.status];
    return <StatusBadge color={color}>{label}</StatusBadge>;
  };
  const totalOf = (o: DraftOrder) =>
    o.lines.reduce((s, l) => s + l.quantity * (l.unitPrice ?? 0), 0);
  return <Shell title={t("Đơn nháp từ chat", "Draft orders from chat")}>
    <KpiRow kpis={[
      { label: t("Đơn nháp chờ xác nhận", "Awaiting confirmation"), value: fmtNum(orders.filter(o => o.status === "draft").length), icon: "ri-file-list-line", color: "warning" },
      { label: t("Đã chuyển thành đơn", "Handed off"), value: fmtNum(orders.filter(o => o.status === "handed-off" || o.status === "confirmed").length), icon: "ri-check-double-line", color: "success" },
      { label: t("Thiếu thông tin", "Needs info"), value: fmtNum(orders.filter(o => o.status === "needs-info").length), icon: "ri-information-line", color: "info" },
      { label: t("Giá trị đơn nháp", "Draft value"), value: fmtVnd(orders.reduce((s, o) => s + totalOf(o), 0)), icon: "ri-wallet-3-line", color: "primary" },
    ]} />
    <ErrorNotice error={error} />
    <BarChartCard title={t("Đơn nháp mới 14 ngày", "New draft orders, last 14 days")}
      labels={series.labels} values={series.values} seriesName={t("Đơn nháp", "Draft orders")} />
    <CrudDataTable title={t("Danh sách đơn nháp", "Draft orders")} loading={loading}
      rows={pageSlice(rows, page)} total={rows.length} page={page} pageSize={10}
      onPageChange={setPage} searchValue={search}
      onSearchChange={v => { setSearch(v); setPage(1); }}
      searchPlaceholder={t("Tìm theo mã đơn, số điện thoại, sản phẩm…", "Search order, phone, SKU…")}
      rowKey={o => o.id} onRowClick={setDetail}
      emptyTitle={t("Chưa có đơn nháp nào", "No draft orders yet")}
      columns={[
        { key: "number", header: t("Mã đơn nháp", "Draft code"), render: o => <span className="fw-medium">{o.number}</span> },
        { key: "lines", header: t("Sản phẩm", "Items"), render: o =>
          o.lines.map(l => `${l.sku} ×${l.quantity}`).join(", ") || "—" },
        { key: "phone", header: t("Số điện thoại", "Phone"), render: o => o.phone || "—" },
        { key: "total", header: t("Giá trị", "Value"), render: o => fmtVnd(totalOf(o)) },
        { key: "status", header: t("Trạng thái", "Status"), render: statusBadge },
        { key: "created", header: t("Ngày tạo", "Created"), render: o => fmtTime(o.createdAt) },
        { key: "actions", header: "", render: o => <CrudRowActions actions={[
          { label: t("Xem chi tiết", "View details"), icon: "ri-eye-line", onClick: () => setDetail(o) },
          { label: t("Xác nhận thành đơn", "Confirm as order"), icon: "ri-check-line",
            hidden: o.status === "handed-off" || o.status === "confirmed" || o.status === "cancelled",
            onClick: async () => { try {
              const channel = (omniChannels?.items ?? []).find(c => c.active);
              if (!channel) throw new Error(t("Chưa có kênh bán đa kênh đang hoạt động để chuyển đơn nháp thành đơn.", "No active omnichannel sales channel to confirm this draft into."));
              await confirmDraftOrder(orgId, o.id, { channelId: channel.id });
              notifySuccess(t("Đã xác nhận đơn nháp.", "Draft order confirmed.")); await reload();
            } catch (e) { notifyError(e); } } },
        ]} /> },
      ]} />
    <DetailModal isOpen={!!detail} title={detail?.number ?? ""} onClose={() => setDetail(null)}>
      {detail && <React.Fragment>
        <FieldList fields={[
          { label: t("Trạng thái", "Status"), value: statusBadge(detail) },
          { label: t("Số điện thoại", "Phone"), value: detail.phone || "—" },
          { label: t("Địa chỉ", "Address"), value: detail.address || "—" },
          { label: t("Giá trị", "Value"), value: fmtVnd(totalOf(detail)) },
        ]} />
        <Table size="sm"><thead><tr>
          <th>{t("Mã sản phẩm", "SKU")}</th><th>{t("Số lượng", "Quantity")}</th>
          <th>{t("Đơn giá", "Unit price")}</th></tr></thead>
          <tbody>{detail.lines.map((l, i) => (
            <tr key={i}><td>{l.sku}</td><td>{fmtNum(l.quantity)}</td>
            <td>{l.unitPrice ? fmtVnd(l.unitPrice) : "—"}</td></tr>))}
          </tbody></Table>
      </React.Fragment>}
    </DetailModal>
  </Shell>;
}

export default function SocialSection({ section }: { section: string }) {
  switch (section) {
    case "conversations":
      return <ConversationsSection />;
    case "live-sessions":
      return <LiveSessionsSection />;
    case "care-campaigns":
      return <CareCampaignsSection />;
    case "channels":
      return <ChannelsSection />;
    case "webhooks":
      return <WebhooksSection />;
    case "chatbot-flows":
      return <ChatbotFlowsSection />;
    case "assignments":
      return <AssignmentsSection />;
    case "draft-orders":
      return <DraftOrdersSection />;
    default:
      return <ConversationsSection />;
  }
}
