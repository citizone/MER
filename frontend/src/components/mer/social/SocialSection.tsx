"use client";

// social-live-commerce admin (Velzon views): unified inbox with a chat
// detail, channel connections, livestream sessions with comment rules,
// chatbot flows, care campaigns, assignment stats and draft orders.
// Channel providers are a seam: a channel that is not connected is
// shown as such and no message is claimed to be delivered externally.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
  type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudFormValues,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import {
  BarChartCard,
  DetailPage,
  FieldList,
  KpiRow,
  lastDaysSeries,
  matches,
  newestFirst,
  pageSlice,
} from "@/components/mer/marketing/ModuleKit";
import { roundTo } from "@/lib/mer/core";
import {
  assignConversation,
  confirmDraftOrder,
  createCareCampaign,
  createChannel,
  createChatbotFlow,
  createDraftOrder,
  createLiveSession,
  addCommentRule,
  deleteChannel,
  deleteChatbotFlow,
  deleteLiveSession,
  evaluateChatbotFlow,
  getAssignmentStats,
  getConversation,
  listCareCampaigns,
  listCareLogs,
  listChannels,
  listChatbotFlows,
  listCommentRules,
  listConversations,
  listDraftOrders,
  listLiveSessions,
  postMessage,
  requestTicket,
  resolveConversation,
  socialOrgId,
  updateChannel,
  updateChatbotFlow,
  updateLiveSession,
  type CareCampaign,
  type ChannelConnection,
  type ChatbotFlow,
  type CommentRule,
  type Conversation,
  type ConversationDetail,
  type DraftOrder,
  type LiveSession,
  type SocialChannelType,
} from "@/lib/mer/social";
import { listChannels as listOmniChannels } from "@/lib/mer/omnichannel";

const channelTypeLabel = (t: TFunction): Record<SocialChannelType, string> => ({
  facebook: "Facebook",
  zalo: "Zalo",
  instagram: "Instagram",
  tiktok: "TikTok",
  shopee: "Shopee",
  lazada: "Lazada",
  livechat: "Live chat",
  other: t("mer.social.other"),
});
const num = (v: string | boolean | undefined) => Number(v ?? 0) || 0;
const optNum = (v: string | boolean | undefined) =>
  v === undefined || v === "" ? undefined : Number(v);
const PHONE_PATTERN = /^0\d{9}$/;
const phoneMessage = (t: TFunction) =>
  t("mer.social.phoneNumber10DigitsStartingWith0");

function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const { t } = useTranslation();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await loader());
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.social.couldNotLoadData")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, loading, reload };
}

const channelStatusBadge = (t: TFunction, c: ChannelConnection) =>
  c.status === "active" ? (
    <StatusBadge color="success">{t("mer.social.connected")}</StatusBadge>
  ) : c.status === "error" ? (
    <StatusBadge color="danger">{t("mer.social.connectionError")}</StatusBadge>
  ) : (
    <StatusBadge color="warning">
      {t("mer.social.providerNotConnected")}
    </StatusBadge>
  );

function Shell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={title}
          pageTitle={t("mer.social.salesSocialLivestream")}
        />
        <CrudToastContainer />
        {children}
      </div>
    </div>
  );
}

// ── Conversations ───────────────────────────────────────────────────────────
function ConversationsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [busy, setBusy] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(async () => {
    const [conversations, channels] = await Promise.all([
      listConversations(orgId, {}, 1, 100),
      listChannels(orgId),
    ]);
    return { conversations: conversations.items, channels };
  }, [orgId]);
  const conversations = newestFirst(
    data?.conversations ?? [],
    c => c.lastMessageAt
  );
  const channelName = (c: Conversation) =>
    data?.channels.find(ch => ch.id === c.channelId)?.name ??
    channelTypeLabel(t)[c.channelType];
  const rows = conversations.filter(
    c =>
      (!statusFilter || c.status === statusFilter) &&
      matches(
        search,
        c.customerName,
        c.phone,
        channelName(c),
        c.labels.join(" ")
      )
  );
  const series = lastDaysSeries(conversations, c => c.createdAt);
  const statusBadge = (c: Conversation) => {
    const map: Record<Conversation["status"], [string, CrudBadgeColor]> = {
      open: [t("mer.social.open"), "primary"],
      pending: [t("mer.social.pending"), "warning"],
      resolved: [t("mer.social.resolved"), "success"],
      blocked: [t("mer.social.blocked"), "danger"],
      "manual-review": [t("mer.social.manualReview"), "info"],
    };
    const [label, color] = map[c.status];
    return <StatusBadge color={color}>{label}</StatusBadge>;
  };
  const openDetail = async (c: Conversation) => {
    try {
      setDetail(await getConversation(orgId, c.id));
      setReply("");
      setReplyError("");
    } catch (e) {
      notifyError(e);
    }
  };
  const sendReply = async () => {
    if (!detail) return;
    if (!reply.trim()) {
      setReplyError(t("mer.social.enterAReply"));
      return;
    }
    setBusy(true);
    try {
      await postMessage(orgId, detail.conversation.id, reply.trim());
      setDetail(await getConversation(orgId, detail.conversation.id));
      setReply("");
      notifySuccess(t("mer.social.replyRecorded"));
      await reload();
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title={t("mer.social.customerConversations")}>
      <KpiRow
        kpis={[
          {
            label: t("mer.social.openConversations"),
            value: fmtNum(
              conversations.filter(c => c.status === "open").length
            ),
            icon: "ri-chat-3-line",
            color: "primary",
            hint: `${fmtNum(conversations.length)} ${t("mer.social.conversations")}`,
          },
          {
            label: t("mer.social.unreadMessages"),
            value: fmtNum(conversations.reduce((s, c) => s + c.unreadCount, 0)),
            icon: "ri-mail-unread-line",
            color: "warning",
          },
          {
            label: t("mer.social.resolved"),
            value: fmtNum(
              conversations.filter(c => c.status === "resolved").length
            ),
            icon: "ri-check-double-line",
            color: "success",
          },
          {
            label: t("mer.social.connectedChannels"),
            value: fmtNum(
              (data?.channels ?? []).filter(c => c.status === "active").length
            ),
            icon: "ri-link",
            color: "info",
            hint: `${fmtNum(data?.channels.length ?? 0)} ${t("mer.social.channels")}`,
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.social.newConversationsLast14Days")}
        labels={series.labels}
        values={series.values}
        seriesName={t("mer.social.conversations2")}
      />
      <CrudDataTable
        title={t("mer.social.unifiedInbox")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.social.searchCustomerPhoneChannel")}
        toolbar={
          <Input
            type="select"
            style={{ width: 200 }}
            value={statusFilter}
            onChange={e => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("mer.social.allStatuses")}</option>
            <option value="open">{t("mer.social.open")}</option>
            <option value="pending">{t("mer.social.pending")}</option>
            <option value="resolved">{t("mer.social.resolved")}</option>
            <option value="manual-review">
              {t("mer.social.manualReview")}
            </option>
          </Input>
        }
        rowKey={c => c.id}
        onRowClick={c => void openDetail(c)}
        emptyTitle={t("mer.social.noConversationsYet")}
        emptyHint={t("mer.social.conversationsAppearOnceAChannelIsConnected")}
        columns={[
          {
            key: "customer",
            header: t("mer.social.customer"),
            render: c => (
              <div>
                <div className="fw-medium">
                  {c.customerName || t("mer.social.customer")}
                </div>
                <div className="text-muted fs-12">
                  {c.phone || channelName(c)}
                </div>
              </div>
            ),
          },
          {
            key: "channel",
            header: t("mer.social.channel"),
            render: c => channelTypeLabel(t)[c.channelType],
          },
          {
            key: "source",
            header: t("mer.social.source"),
            render: c =>
              c.source === "livestream"
                ? "Livestream"
                : c.source === "comment"
                  ? t("mer.social.comment")
                  : t("mer.social.chat"),
          },
          {
            key: "unread",
            header: t("mer.social.unread"),
            render: c =>
              c.unreadCount > 0 ? (
                <StatusBadge color="danger">
                  {fmtNum(c.unreadCount)}
                </StatusBadge>
              ) : (
                "—"
              ),
          },
          {
            key: "status",
            header: t("mer.social.status"),
            render: statusBadge,
          },
          {
            key: "at",
            header: t("mer.social.lastMessage"),
            render: c => fmtTime(c.lastMessageAt),
          },
        ]}
      />
      <DetailPage
        isOpen={!!detail}
        title={
          detail?.conversation.customerName ||
          t("mer.social.conversationDetails")
        }
        onClose={() => setDetail(null)}
        footer={
          detail && (
            <React.Fragment>
              <Button color="light" onClick={() => setAssignOpen(true)}>
                {t("mer.social.assign")}
              </Button>
              <Button color="light" onClick={() => setDraftOpen(true)}>
                {t("mer.social.draftOrder")}
              </Button>
              <Button color="light" onClick={() => setTicketOpen(true)}>
                {t("mer.social.supportTicket")}
              </Button>
              {detail.conversation.status !== "resolved" && (
                <Button
                  color="success"
                  onClick={async () => {
                    try {
                      await resolveConversation(orgId, detail.conversation.id);
                      notifySuccess(t("mer.social.conversationResolved"));
                      setDetail(null);
                      await reload();
                    } catch (e) {
                      notifyError(e);
                    }
                  }}
                >
                  {t("mer.social.markResolved")}
                </Button>
              )}
            </React.Fragment>
          )
        }
      >
        {detail && (
          <React.Fragment>
            <FieldList
              fields={[
                {
                  label: t("mer.social.channel"),
                  value: channelName(detail.conversation),
                },
                {
                  label: t("mer.social.phone"),
                  value: detail.conversation.phone || "—",
                },
                {
                  label: t("mer.social.status"),
                  value: statusBadge(detail.conversation),
                },
                {
                  label: t("mer.social.labels"),
                  value: detail.conversation.labels.join(", ") || "—",
                },
              ]}
            />
            <div
              className="border rounded p-3 mb-3"
              style={{ maxHeight: 320, overflowY: "auto" }}
            >
              {detail.messages.length === 0 ? (
                <p className="text-muted mb-0">
                  {t("mer.social.noMessagesYet")}
                </p>
              ) : (
                newestFirst(detail.messages, m => m.createdAt)
                  .slice()
                  .reverse()
                  .map(m => (
                    <div
                      key={m.id}
                      className={`d-flex mb-2 ${m.direction === "outbound" ? "justify-content-end" : ""}`}
                    >
                      <div
                        className={`rounded p-2 ${m.direction === "outbound" ? "bg-primary-subtle" : "bg-light"}`}
                        style={{ maxWidth: "80%" }}
                      >
                        <div>
                          {m.hidden
                            ? t("mer.social.hiddenToProtectCustomerInformation")
                            : m.text}
                        </div>
                        <div className="text-muted fs-11">
                          {fmtTime(m.createdAt)}
                        </div>
                      </div>
                    </div>
                  ))
              )}
            </div>
            <div className="d-flex gap-2">
              <Input
                value={reply}
                invalid={!!replyError}
                placeholder={t("mer.social.replyToTheCustomer")}
                onChange={e => {
                  setReply(e.target.value);
                  setReplyError("");
                }}
              />
              <Button
                color="primary"
                disabled={busy}
                onClick={() => void sendReply()}
              >
                {busy ? <Spinner size="sm" /> : t("mer.social.send")}
              </Button>
            </div>
            {replyError && (
              <div className="invalid-feedback d-block">{replyError}</div>
            )}
          </React.Fragment>
        )}
      </DetailPage>
      <CrudFormModal
        isOpen={assignOpen}
        title={t("mer.social.assignConversation")}
        fields={[
          {
            name: "mode",
            label: t("mer.social.assignmentMode"),
            type: "select",
            options: [
              { value: "manual", label: t("mer.social.specificAgent") },
              { value: "round-robin", label: t("mer.social.roundRobin") },
              { value: "team", label: t("mer.social.byTeam") },
              { value: "shift", label: t("mer.social.byShift") },
            ],
          },
          {
            name: "assigneeId",
            label: t("mer.social.agentCode"),
            validate: (v, values) =>
              values.mode === "manual" && !v
                ? t("mer.social.enterTheAgentCode")
                : null,
          },
        ]}
        initialValues={{ mode: "manual" }}
        onClose={() => setAssignOpen(false)}
        onSubmit={async v => {
          if (!detail) return;
          await assignConversation(orgId, detail.conversation.id, {
            mode: v.mode as "manual" | "round-robin" | "team" | "shift",
            assigneeId: String(v.assigneeId ?? "") || undefined,
          });
          notifySuccess(t("mer.social.conversationAssigned"));
          await reload();
        }}
      />
      <CrudFormModal
        isOpen={draftOpen}
        title={t("mer.social.draftOrderFromConversation")}
        fields={[
          { name: "sku", label: t("mer.social.sku"), required: true },
          {
            name: "quantity",
            label: t("mer.social.quantity"),
            type: "number",
            required: true,
            min: 1,
            col: 6,
          },
          {
            name: "unitPrice",
            label: t("mer.social.unitPriceVnd"),
            type: "number",
            min: 0,
            col: 6,
          },
          {
            name: "phone",
            label: t("mer.social.customerPhone"),
            type: "tel",
            pattern: PHONE_PATTERN,
            patternMessage: phoneMessage(t),
          },
          { name: "address", label: t("mer.social.deliveryAddress") },
        ]}
        initialValues={{ quantity: "1" }}
        onClose={() => setDraftOpen(false)}
        onSubmit={async v => {
          if (!detail) return;
          await createDraftOrder(orgId, detail.conversation.id, {
            lines: [
              {
                sku: String(v.sku),
                quantity: num(v.quantity),
                unitPrice: optNum(v.unitPrice),
              },
            ],
            phone: String(v.phone ?? "") || undefined,
            address: String(v.address ?? "") || undefined,
          });
          notifySuccess(t("mer.social.draftOrderCreated"));
          await reload();
        }}
      />
      <CrudFormModal
        isOpen={ticketOpen}
        title={t("mer.social.createSupportTicket")}
        fields={[
          { name: "subject", label: t("mer.social.subject"), required: true },
          {
            name: "priority",
            label: t("mer.social.priority"),
            type: "select",
            options: [
              { value: "low", label: t("mer.social.low") },
              { value: "normal", label: t("mer.social.normal") },
              { value: "high", label: t("mer.social.high") },
              { value: "urgent", label: t("mer.social.urgent") },
            ],
          },
        ]}
        initialValues={{ priority: "normal" }}
        onClose={() => setTicketOpen(false)}
        onSubmit={async v => {
          if (!detail) return;
          await requestTicket(orgId, detail.conversation.id, {
            subject: String(v.subject),
            priority: v.priority as "low" | "normal" | "high" | "urgent",
          });
          notifySuccess(t("mer.social.supportTicketCreated"));
        }}
      />
    </Shell>
  );
}

// ── Channels ────────────────────────────────────────────────────────────────
function ChannelsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ChannelConnection | null>(null);
  const [deleting, setDeleting] = useState<ChannelConnection | null>(null);
  const { data, error, loading, reload } = useLoad(
    () => listChannels(orgId),
    [orgId]
  );
  const channels = newestFirst(data ?? [], c => c.createdAt);
  const rows = channels.filter(c =>
    matches(search, c.name, channelTypeLabel(t)[c.channelType])
  );
  const byType = useMemo(() => {
    const counts = new Map<string, number>();
    channels.forEach(c =>
      counts.set(
        channelTypeLabel(t)[c.channelType],
        (counts.get(channelTypeLabel(t)[c.channelType]) ?? 0) + 1
      )
    );
    return { labels: [...counts.keys()], values: [...counts.values()] };
  }, [channels]);
  return (
    <Shell title={t("mer.social.salesChannels")}>
      <KpiRow
        kpis={[
          {
            label: t("mer.social.totalChannels"),
            value: fmtNum(channels.length),
            icon: "ri-store-2-line",
            color: "primary",
          },
          {
            label: t("mer.social.connected"),
            value: fmtNum(channels.filter(c => c.status === "active").length),
            icon: "ri-link",
            color: "success",
          },
          {
            label: t("mer.social.notConnected"),
            value: fmtNum(
              channels.filter(c => c.status === "disconnected").length
            ),
            icon: "ri-link-unlink",
            color: "warning",
          },
          {
            label: t("mer.social.connectionErrors"),
            value: fmtNum(channels.filter(c => c.status === "error").length),
            icon: "ri-error-warning-line",
            color: "danger",
          },
        ]}
      />
      <ErrorNotice error={error} />
      {channels.length > 0 && channels.every(c => c.status !== "active") && (
        <Alert color="warning">
          {t("mer.social.noChannelIsConnectedToItsProvider")}
        </Alert>
      )}
      <BarChartCard
        title={t("mer.social.channelsByPlatform")}
        labels={byType.labels}
        values={byType.values}
        seriesName={t("mer.social.channels2")}
      />
      <CrudDataTable
        title={t("mer.social.channels3")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
        addLabel={t("mer.social.addChannel")}
        rowKey={c => c.id}
        emptyTitle={t("mer.social.noChannelsYet")}
        columns={[
          {
            key: "name",
            header: t("mer.social.channelName"),
            render: c => <span className="fw-medium">{c.name}</span>,
          },
          {
            key: "type",
            header: t("mer.social.platform"),
            render: c => channelTypeLabel(t)[c.channelType],
          },
          {
            key: "status",
            header: t("mer.social.connection"),
            render: c => channelStatusBadge(t, c),
          },
          {
            key: "created",
            header: t("mer.social.created"),
            render: c => fmtTime(c.createdAt),
          },
          {
            key: "actions",
            header: "",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.social.edit"),
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(c);
                      setOpen(true);
                    },
                  },
                  {
                    label: t("mer.social.deleteChannel"),
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    onClick: () => setDeleting(c),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={open}
        title={
          editing ? t("mer.social.editChannel") : t("mer.social.addChannel2")
        }
        fields={
          editing
            ? [
                {
                  name: "name",
                  label: t("mer.social.channelName"),
                  required: true,
                },
                {
                  name: "status",
                  label: t("mer.social.connectionStatus"),
                  type: "select",
                  options: [
                    { value: "active", label: t("mer.social.connected") },
                    {
                      value: "disconnected",
                      label: t("mer.social.notConnected"),
                    },
                    { value: "error", label: t("mer.social.connectionError") },
                  ],
                },
              ]
            : [
                {
                  name: "name",
                  label: t("mer.social.channelName"),
                  required: true,
                },
                {
                  name: "channelType",
                  label: t("mer.social.platform"),
                  type: "select",
                  options: Object.entries(channelTypeLabel(t)).map(
                    ([value, label]) => ({ value, label })
                  ),
                },
                {
                  name: "externalId",
                  label: t("mer.social.providerPageChannelCode"),
                  required: true,
                },
              ]
        }
        initialValues={
          editing
            ? { name: editing.name, status: editing.status }
            : { channelType: "facebook" }
        }
        onClose={() => setOpen(false)}
        onSubmit={async (v: CrudFormValues) => {
          if (editing)
            await updateChannel(orgId, editing.id, {
              name: String(v.name),
              status: v.status as ChannelConnection["status"],
            });
          else
            await createChannel(orgId, {
              name: String(v.name),
              channelType: v.channelType as SocialChannelType,
              externalId: String(v.externalId),
            });
          notifySuccess(t("mer.social.channelSaved"));
          await reload();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.social.deleteChannel2")}
        message={
          deleting
            ? t("mer.social.channelWillBeDeleted", { v1: deleting.name })
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await deleteChannel(orgId, deleting.id);
            notifySuccess(t("mer.social.channelDeleted"));
            await reload();
          }
        }}
      />
    </Shell>
  );
}

function WebhooksSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(() => listChannels(orgId), [orgId]);
  const channels = newestFirst(data ?? [], c => c.createdAt);
  const rows = channels.filter(c =>
    matches(search, c.name, channelTypeLabel(t)[c.channelType])
  );
  return (
    <Shell title={t("mer.social.channelMessageIntake")}>
      <KpiRow
        kpis={[
          {
            label: t("mer.social.channelsReceiving"),
            value: fmtNum(channels.filter(c => c.status === "active").length),
            icon: "ri-inbox-line",
            color: "success",
          },
          {
            label: t("mer.social.notConnected2"),
            value: fmtNum(
              channels.filter(c => c.status === "disconnected").length
            ),
            icon: "ri-link-unlink",
            color: "warning",
          },
          {
            label: t("mer.social.channelsInError"),
            value: fmtNum(channels.filter(c => c.status === "error").length),
            icon: "ri-error-warning-line",
            color: "danger",
          },
          {
            label: t("mer.social.totalChannels"),
            value: fmtNum(channels.length),
            icon: "ri-store-2-line",
            color: "primary",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <Alert color="info">
        {t("mer.social.receivingMessagesCommentsIsConfiguredWhenEach")}
      </Alert>
      <CrudDataTable
        title={t("mer.social.intakeStatusByChannel")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        rowKey={c => c.id}
        emptyTitle={t("mer.social.noChannelsYet")}
        columns={[
          {
            key: "name",
            header: t("mer.social.channelName"),
            render: c => <span className="fw-medium">{c.name}</span>,
          },
          {
            key: "type",
            header: t("mer.social.platform"),
            render: c => channelTypeLabel(t)[c.channelType],
          },
          {
            key: "status",
            header: t("mer.social.connection"),
            render: c => channelStatusBadge(t, c),
          },
          {
            key: "updated",
            header: t("mer.social.lastUpdated"),
            render: c => fmtTime(c.updatedAt),
          },
        ]}
      />
    </Shell>
  );
}

// ── Live sessions ───────────────────────────────────────────────────────────
function LiveSessionsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LiveSession | null>(null);
  const [deleting, setDeleting] = useState<LiveSession | null>(null);
  const [detail, setDetail] = useState<LiveSession | null>(null);
  const [rules, setRules] = useState<CommentRule[]>([]);
  const [ruleOpen, setRuleOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(async () => {
    const [sessions, channels] = await Promise.all([
      listLiveSessions(orgId),
      listChannels(orgId),
    ]);
    return { sessions, channels };
  }, [orgId]);
  const sessions = newestFirst(data?.sessions ?? [], s => s.scheduledAt);
  const channelName = (id: string) =>
    data?.channels.find(c => c.id === id)?.name ?? "—";
  const rows = sessions.filter(s =>
    matches(search, s.title, channelName(s.channelId))
  );
  const series = lastDaysSeries(sessions, s => s.createdAt);
  const statusBadge = (s: LiveSession) =>
    s.status === "live" ? (
      <StatusBadge color="danger">{t("mer.social.liveNow")}</StatusBadge>
    ) : s.status === "scheduled" ? (
      <StatusBadge color="info">{t("mer.social.scheduled")}</StatusBadge>
    ) : (
      <StatusBadge color="secondary">{t("mer.social.ended")}</StatusBadge>
    );
  const openDetail = async (s: LiveSession) => {
    setDetail(s);
    setRules([]);
    try {
      setRules(
        newestFirst(await listCommentRules(orgId, s.id), r => r.createdAt)
      );
    } catch (e) {
      notifyError(e);
    }
  };
  const setStatus = async (s: LiveSession, status: LiveSession["status"]) => {
    try {
      await updateLiveSession(orgId, s.id, { status });
      notifySuccess(t("mer.social.liveSessionUpdated"));
      await reload();
    } catch (e) {
      notifyError(e);
    }
  };
  return (
    <Shell title={t("mer.social.livestreamSessions")}>
      <KpiRow
        kpis={[
          {
            label: t("mer.social.liveNow"),
            value: fmtNum(sessions.filter(s => s.status === "live").length),
            icon: "ri-live-line",
            color: "danger",
          },
          {
            label: t("mer.social.scheduled"),
            value: fmtNum(
              sessions.filter(s => s.status === "scheduled").length
            ),
            icon: "ri-calendar-line",
            color: "info",
          },
          {
            label: t("mer.social.ended"),
            value: fmtNum(sessions.filter(s => s.status === "ended").length),
            icon: "ri-check-line",
            color: "secondary",
          },
          {
            label: t("mer.social.totalSessions"),
            value: fmtNum(sessions.length),
            icon: "ri-video-line",
            color: "primary",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.social.sessionsCreatedLast14Days")}
        labels={series.labels}
        values={series.values}
        seriesName={t("mer.social.sessions")}
      />
      <CrudDataTable
        title={t("mer.social.liveSessions")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.social.searchTitleChannel")}
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
        addLabel={t("mer.social.scheduleLivestream")}
        rowKey={s => s.id}
        onRowClick={s => void openDetail(s)}
        emptyTitle={t("mer.social.noLiveSessionsYet")}
        columns={[
          {
            key: "title",
            header: t("mer.social.title"),
            render: s => <span className="fw-medium">{s.title}</span>,
          },
          {
            key: "channel",
            header: t("mer.social.channel"),
            render: s => channelName(s.channelId),
          },
          {
            key: "at",
            header: t("mer.social.scheduledAt"),
            render: s => fmtTime(s.scheduledAt),
          },
          {
            key: "status",
            header: t("mer.social.status"),
            render: statusBadge,
          },
          {
            key: "actions",
            header: "",
            render: s => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.social.commentRules"),
                    icon: "ri-eye-line",
                    onClick: () => void openDetail(s),
                  },
                  {
                    label: t("mer.social.edit"),
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(s);
                      setOpen(true);
                    },
                  },
                  {
                    label: t("mer.social.goLive"),
                    icon: "ri-play-line",
                    hidden: s.status !== "scheduled",
                    onClick: () => void setStatus(s, "live"),
                  },
                  {
                    label: t("mer.social.endSession"),
                    icon: "ri-stop-line",
                    hidden: s.status !== "live",
                    onClick: () => void setStatus(s, "ended"),
                  },
                  {
                    label: t("mer.social.deleteSession"),
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    onClick: () => setDeleting(s),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={open}
        title={
          editing
            ? t("mer.social.editLiveSession")
            : t("mer.social.scheduleLivestream")
        }
        fields={[
          {
            name: "title",
            label: t("mer.social.sessionTitle"),
            required: true,
          },
          ...(editing
            ? []
            : [
                {
                  name: "channelId",
                  label: t("mer.social.channel2"),
                  type: "select" as const,
                  required: true,
                  options: (data?.channels ?? []).map(c => ({
                    value: c.id,
                    label: c.name,
                  })),
                },
              ]),
          {
            name: "scheduledAt",
            label: t("mer.social.date"),
            type: "date",
            required: true,
          },
        ]}
        initialValues={
          editing
            ? {
                title: editing.title,
                scheduledAt: new Date(editing.scheduledAt)
                  .toISOString()
                  .slice(0, 10),
              }
            : {
                channelId: data?.channels[0]?.id ?? "",
                scheduledAt: new Date().toISOString().slice(0, 10),
              }
        }
        onClose={() => setOpen(false)}
        onSubmit={async v => {
          const at = new Date(String(v.scheduledAt)).getTime();
          if (editing)
            await updateLiveSession(orgId, editing.id, {
              title: String(v.title),
              scheduledAt: at,
            });
          else
            await createLiveSession(orgId, {
              channelId: String(v.channelId),
              title: String(v.title),
              scheduledAt: at,
            });
          notifySuccess(t("mer.social.liveSessionSaved"));
          await reload();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.social.deleteLiveSession")}
        message={
          deleting
            ? t("mer.social.sessionWillBeDeleted", { v1: deleting.title })
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await deleteLiveSession(orgId, deleting.id);
            notifySuccess(t("mer.social.liveSessionDeleted"));
            await reload();
          }
        }}
      />
      <DetailPage
        isOpen={!!detail}
        title={detail?.title ?? ""}
        onClose={() => setDetail(null)}
        footer={
          detail && (
            <Button color="primary" onClick={() => setRuleOpen(true)}>
              {t("mer.social.addCommentRule")}
            </Button>
          )
        }
      >
        {detail && (
          <React.Fragment>
            <FieldList
              fields={[
                {
                  label: t("mer.social.channel"),
                  value: channelName(detail.channelId),
                },
                {
                  label: t("mer.social.scheduledAt"),
                  value: fmtTime(detail.scheduledAt),
                },
                { label: t("mer.social.status"), value: statusBadge(detail) },
              ]}
            />
            <h6>{t("mer.social.commentToOrderRules")}</h6>
            {rules.length === 0 ? (
              <p className="text-muted">
                {t("mer.social.noRulesYetAddACommentSyntax")}
              </p>
            ) : (
              <Table responsive size="sm">
                <thead>
                  <tr>
                    <th>{t("mer.social.commentSyntax")}</th>
                    <th>{t("mer.social.sku")}</th>
                    <th>{t("mer.social.quantity")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map(r => (
                    <tr key={r.id}>
                      <td className="fw-medium">{r.pattern}</td>
                      <td>{r.sku}</td>
                      <td>{fmtNum(r.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </React.Fragment>
        )}
      </DetailPage>
      <CrudFormModal
        isOpen={ruleOpen}
        title={t("mer.social.addCommentRule")}
        fields={[
          {
            name: "pattern",
            label: t("mer.social.commentSyntaxEGChot1"),
            required: true,
          },
          { name: "sku", label: t("mer.social.sku"), required: true },
          {
            name: "quantity",
            label: t("mer.social.quantityPerComment"),
            type: "number",
            min: 1,
          },
        ]}
        initialValues={{ quantity: "1" }}
        onClose={() => setRuleOpen(false)}
        onSubmit={async v => {
          if (!detail) return;
          await addCommentRule(orgId, detail.id, {
            pattern: String(v.pattern),
            sku: String(v.sku),
            quantity: num(v.quantity) || 1,
          });
          notifySuccess(t("mer.social.commentRuleAdded"));
          await openDetail(detail);
        }}
      />
    </Shell>
  );
}

// ── Care campaigns ──────────────────────────────────────────────────────────
function CareCampaignsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [logSearch, setLogSearch] = useState("");
  const [logPage, setLogPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(async () => {
    const [campaigns, logs] = await Promise.all([
      listCareCampaigns(orgId),
      listCareLogs(orgId),
    ]);
    return { campaigns, logs };
  }, [orgId]);
  const campaigns = newestFirst(data?.campaigns ?? [], c => c.createdAt);
  const logs = newestFirst(data?.logs ?? [], l => l.sentAt);
  const triggerLabel = (c: CareCampaign) =>
    ({
      "order-created": t("mer.social.orderCreated"),
      shipping: t("mer.social.shipping"),
      delivered: t("mer.social.delivered"),
      failed: t("mer.social.deliveryFailed"),
    })[c.triggerStatus];
  const rows = campaigns.filter(c => matches(search, c.name, c.template));
  const logRows = logs.filter(l => matches(logSearch, l.text, l.orderId));
  const series = lastDaysSeries(logs, l => l.sentAt);
  return (
    <Shell title={t("mer.social.customerCareCampaigns")}>
      <KpiRow
        kpis={[
          {
            label: t("mer.social.careCampaigns"),
            value: fmtNum(campaigns.length),
            icon: "ri-heart-line",
            color: "primary",
          },
          {
            label: t("mer.social.active"),
            value: fmtNum(campaigns.filter(c => c.active).length),
            icon: "ri-play-line",
            color: "success",
          },
          {
            label: t("mer.social.careMessagesRecorded"),
            value: fmtNum(logs.length),
            icon: "ri-send-plane-line",
            color: "info",
          },
          {
            label: t("mer.social.orderStatusTemplates"),
            value: fmtNum(new Set(campaigns.map(c => c.triggerStatus)).size),
            icon: "ri-file-text-line",
            color: "warning",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.social.careMessagesLast14Days")}
        labels={series.labels}
        values={series.values}
        seriesName={t("mer.social.messages")}
      />
      <CrudDataTable
        title={t("mer.social.careCampaigns")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        onAdd={() => setOpen(true)}
        addLabel={t("mer.social.addCareCampaign")}
        rowKey={c => c.id}
        emptyTitle={t("mer.social.noCareCampaignsYet")}
        columns={[
          {
            key: "name",
            header: t("mer.social.campaign"),
            render: c => <span className="fw-medium">{c.name}</span>,
          },
          {
            key: "trigger",
            header: t("mer.social.orderStatus"),
            render: triggerLabel,
          },
          {
            key: "template",
            header: t("mer.social.template"),
            render: c => c.template,
          },
          {
            key: "status",
            header: t("mer.social.status"),
            render: c => (
              <StatusBadge color={c.active ? "success" : "secondary"}>
                {c.active ? t("mer.social.active") : t("mer.social.paused")}
              </StatusBadge>
            ),
          },
          {
            key: "created",
            header: t("mer.social.created"),
            render: c => fmtTime(c.createdAt),
          },
        ]}
      />
      <CrudDataTable
        title={t("mer.social.careMessageLog")}
        loading={loading}
        rows={pageSlice(logRows, logPage)}
        total={logRows.length}
        page={logPage}
        pageSize={10}
        onPageChange={setLogPage}
        searchValue={logSearch}
        onSearchChange={v => {
          setLogSearch(v);
          setLogPage(1);
        }}
        searchPlaceholder={t("mer.social.searchContentOrder")}
        rowKey={l => l.id}
        emptyTitle={t("mer.social.noCareMessagesYet")}
        columns={[
          {
            key: "order",
            header: t("mer.social.order"),
            render: l => l.orderId,
          },
          { key: "text", header: t("mer.social.content"), render: l => l.text },
          {
            key: "at",
            header: t("mer.social.time"),
            render: l => fmtTime(l.sentAt),
          },
        ]}
      />
      <CrudFormModal
        isOpen={open}
        title={t("mer.social.addCareCampaign")}
        fields={[
          { name: "name", label: t("mer.social.campaignName"), required: true },
          {
            name: "triggerStatus",
            label: t("mer.social.sendWhenOrderIs"),
            type: "select",
            options: [
              { value: "order-created", label: t("mer.social.created2") },
              { value: "shipping", label: t("mer.social.shipping2") },
              { value: "delivered", label: t("mer.social.delivered2") },
              { value: "failed", label: t("mer.social.deliveryFailed") },
            ],
          },
          {
            name: "template",
            label: t("mer.social.messageTemplate"),
            type: "textarea",
            required: true,
            helpText: t("mer.social.useOrderidToInsertTheOrderCode"),
          },
        ]}
        initialValues={{ triggerStatus: "delivered" }}
        onClose={() => setOpen(false)}
        onSubmit={async v => {
          await createCareCampaign(orgId, {
            name: String(v.name),
            triggerStatus: v.triggerStatus as CareCampaign["triggerStatus"],
            template: String(v.template),
          });
          notifySuccess(t("mer.social.careCampaignCreated"));
          await reload();
        }}
      />
    </Shell>
  );
}

// ── Chatbot flows ───────────────────────────────────────────────────────────
function ChatbotFlowsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ChatbotFlow | null>(null);
  const [deleting, setDeleting] = useState<ChatbotFlow | null>(null);
  const [detail, setDetail] = useState<ChatbotFlow | null>(null);
  const [testText, setTestText] = useState("");
  const [testResult, setTestResult] = useState("");
  const { data, error, loading, reload } = useLoad(async () => {
    const [flows, channels] = await Promise.all([
      listChatbotFlows(orgId),
      listChannels(orgId),
    ]);
    return { flows, channels };
  }, [orgId]);
  const flows = newestFirst(data?.flows ?? [], f => f.createdAt);
  const channelName = (f: ChatbotFlow) =>
    data?.channels.find(c => c.id === f.channelId)?.name ??
    t("mer.social.allChannels");
  const rows = flows.filter(f => matches(search, f.name, channelName(f)));
  return (
    <Shell title={t("mer.social.chatbotFlows")}>
      <KpiRow
        kpis={[
          {
            label: t("mer.social.chatbotFlows"),
            value: fmtNum(flows.length),
            icon: "ri-robot-line",
            color: "primary",
          },
          {
            label: t("mer.social.active"),
            value: fmtNum(flows.filter(f => f.active).length),
            icon: "ri-play-line",
            color: "success",
          },
          {
            label: t("mer.social.keywordRules"),
            value: fmtNum(flows.reduce((s, f) => s + f.blocks.length, 0)),
            icon: "ri-key-line",
            color: "info",
          },
          {
            label: t("mer.social.connectedChannels"),
            value: fmtNum(
              (data?.channels ?? []).filter(c => c.status === "active").length
            ),
            icon: "ri-link",
            color: "warning",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.social.keywordRulesByFlow")}
        labels={flows.slice(0, 8).map(f => f.name)}
        values={flows.slice(0, 8).map(f => f.blocks.length)}
        seriesName={t("mer.social.rules")}
      />
      <CrudDataTable
        title={t("mer.social.flows")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
        addLabel={t("mer.social.addFlow")}
        rowKey={f => f.id}
        onRowClick={f => {
          setDetail(f);
          setTestResult("");
          setTestText("");
        }}
        emptyTitle={t("mer.social.noChatbotFlowsYet")}
        columns={[
          {
            key: "name",
            header: t("mer.social.flow"),
            render: f => <span className="fw-medium">{f.name}</span>,
          },
          {
            key: "channel",
            header: t("mer.social.channel3"),
            render: channelName,
          },
          {
            key: "blocks",
            header: t("mer.social.keywordRules"),
            render: f => fmtNum(f.blocks.length),
          },
          {
            key: "status",
            header: t("mer.social.status"),
            render: f => (
              <StatusBadge color={f.active ? "success" : "secondary"}>
                {f.active ? t("mer.social.active") : t("mer.social.paused")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: f => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.social.viewTest"),
                    icon: "ri-eye-line",
                    onClick: () => {
                      setDetail(f);
                      setTestResult("");
                      setTestText("");
                    },
                  },
                  {
                    label: t("mer.social.edit"),
                    icon: "ri-pencil-line",
                    onClick: () => {
                      setEditing(f);
                      setOpen(true);
                    },
                  },
                  {
                    label: f.active
                      ? t("mer.social.pause")
                      : t("mer.social.activate"),
                    icon: "ri-play-line",
                    onClick: async () => {
                      try {
                        await updateChatbotFlow(orgId, f.id, {
                          active: !f.active,
                        });
                        notifySuccess(t("mer.social.flowUpdated"));
                        await reload();
                      } catch (e) {
                        notifyError(e);
                      }
                    },
                  },
                  {
                    label: t("mer.social.deleteFlow"),
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    onClick: () => setDeleting(f),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={open}
        title={
          editing ? t("mer.social.editFlow") : t("mer.social.addChatbotFlow")
        }
        fields={[
          { name: "name", label: t("mer.social.flowName"), required: true },
          {
            name: "keywords",
            label: t("mer.social.triggerKeywordsCommaSeparated"),
            required: true,
          },
          {
            name: "reply",
            label: t("mer.social.autoReply"),
            type: "textarea",
            required: true,
          },
          {
            name: "fallbackReply",
            label: t("mer.social.fallbackReply"),
            type: "textarea",
          },
        ]}
        initialValues={
          editing
            ? {
                name: editing.name,
                keywords: editing.blocks[0]?.keywords.join(", ") ?? "",
                reply: editing.blocks[0]?.reply ?? "",
                fallbackReply: editing.fallbackReply ?? "",
              }
            : {}
        }
        onClose={() => setOpen(false)}
        onSubmit={async v => {
          const blocks = [
            {
              id: editing?.blocks[0]?.id ?? `block-${Date.now()}`,
              keywords: String(v.keywords)
                .split(",")
                .map(s => s.trim())
                .filter(Boolean),
              reply: String(v.reply),
            },
          ];
          if (editing)
            await updateChatbotFlow(orgId, editing.id, {
              name: String(v.name),
              blocks,
              fallbackReply: String(v.fallbackReply ?? "") || undefined,
            });
          else
            await createChatbotFlow(orgId, {
              name: String(v.name),
              blocks,
              fallbackReply: String(v.fallbackReply ?? "") || undefined,
            });
          notifySuccess(t("mer.social.chatbotFlowSaved"));
          await reload();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!deleting}
        title={t("mer.social.deleteChatbotFlow")}
        message={
          deleting
            ? t("mer.social.flowWillBeDeleted", { v1: deleting.name })
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await deleteChatbotFlow(orgId, deleting.id);
            notifySuccess(t("mer.social.flowDeleted"));
            await reload();
          }
        }}
      />
      <DetailPage
        isOpen={!!detail}
        title={detail?.name ?? ""}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <React.Fragment>
            <Table responsive size="sm">
              <thead>
                <tr>
                  <th>{t("mer.social.keywords")}</th>
                  <th>{t("mer.social.autoReply2")}</th>
                </tr>
              </thead>
              <tbody>
                {detail.blocks.map(b => (
                  <tr key={b.id}>
                    <td>{b.keywords.join(", ")}</td>
                    <td>{b.reply}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {detail.fallbackReply && (
              <p className="text-muted">
                {t("mer.social.fallback")}: {detail.fallbackReply}
              </p>
            )}
            <div className="d-flex gap-2">
              <Input
                value={testText}
                placeholder={t("mer.social.typeACustomerMessageToTest")}
                onChange={e => setTestText(e.target.value)}
              />
              <Button
                color="primary"
                disabled={!testText.trim()}
                onClick={async () => {
                  try {
                    const r = await evaluateChatbotFlow(
                      orgId,
                      detail.id,
                      testText.trim()
                    );
                    setTestResult(
                      r.matched
                        ? `${t("mer.social.matchedReply")}: ${r.reply ?? ""}`
                        : t("mer.social.noKeywordMatchedHandOffToAn")
                    );
                  } catch (e) {
                    notifyError(e);
                  }
                }}
              >
                {t("mer.social.test")}
              </Button>
            </div>
            {testResult && (
              <Alert color="info" className="mt-3 mb-0">
                {testResult}
              </Alert>
            )}
          </React.Fragment>
        )}
      </DetailPage>
    </Shell>
  );
}

// ── Assignments & draft orders ──────────────────────────────────────────────
function AssignmentsSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(
    () => getAssignmentStats(orgId),
    [orgId]
  );
  const stats = [...(data ?? [])].sort((a, b) => b.handled - a.handled);
  const labelled = stats.map((s, i) => ({
    ...s,
    label: `${t("mer.social.agent")} ${i + 1}`,
  }));
  const rows = labelled.filter(s => matches(search, s.label));
  return (
    <Shell title={t("mer.social.conversationAssignment")}>
      <KpiRow
        kpis={[
          {
            label: t("mer.social.agents"),
            value: fmtNum(stats.length),
            icon: "ri-team-line",
            color: "primary",
          },
          {
            label: t("mer.social.assigned"),
            value: fmtNum(stats.reduce((s, x) => s + x.assigned, 0)),
            icon: "ri-share-line",
            color: "info",
          },
          {
            label: t("mer.social.handled"),
            value: fmtNum(stats.reduce((s, x) => s + x.handled, 0)),
            icon: "ri-check-double-line",
            color: "success",
          },
          {
            label: t("mer.social.averageHandlingRate"),
            value: stats.length
              ? `${roundTo((stats.reduce((s, x) => s + x.ratio, 0) / stats.length) * 100)}%`
              : "—",
            icon: "ri-percent-line",
            color: "warning",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.social.handledByAgent")}
        labels={labelled.slice(0, 8).map(s => s.label)}
        values={labelled.slice(0, 8).map(s => s.handled)}
        seriesName={t("mer.social.handled2")}
      />
      <CrudDataTable
        title={t("mer.social.assignmentPerformance")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        rowKey={s => s.agentId}
        emptyTitle={t("mer.social.noAssignmentDataYet")}
        columns={[
          {
            key: "agent",
            header: t("mer.social.agent"),
            render: s => <span className="fw-medium">{s.label}</span>,
          },
          {
            key: "assigned",
            header: t("mer.social.assigned2"),
            render: s => fmtNum(s.assigned),
          },
          {
            key: "handled",
            header: t("mer.social.handled2"),
            render: s => fmtNum(s.handled),
          },
          {
            key: "ratio",
            header: t("mer.social.handlingRate"),
            render: s => `${roundTo(s.ratio * 100)}%`,
          },
        ]}
      />
    </Shell>
  );
}

function DraftOrdersSection() {
  const { t } = useTranslation();
  const orgId = useOrgId(socialOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<DraftOrder | null>(null);
  const { data, error, loading, reload } = useLoad(
    () => listDraftOrders(orgId),
    [orgId]
  );
  const { data: omniChannels } = useLoad(
    () => listOmniChannels(orgId, {}, 1, 100),
    [orgId]
  );
  const orders = newestFirst(data ?? [], o => o.createdAt);
  const rows = orders.filter(o =>
    matches(search, o.number, o.phone, o.lines.map(l => l.sku).join(" "))
  );
  const series = lastDaysSeries(orders, o => o.createdAt);
  const statusBadge = (o: DraftOrder) => {
    const map: Record<DraftOrder["status"], [string, CrudBadgeColor]> = {
      draft: [t("mer.social.draft"), "warning"],
      "handed-off": [t("mer.social.handedOff"), "success"],
      confirmed: [t("mer.social.confirmedAsOrder"), "success"],
      "needs-info": [t("mer.social.needsInfo"), "info"],
      cancelled: [t("mer.social.cancelled"), "secondary"],
    };
    const [label, color] = map[o.status];
    return <StatusBadge color={color}>{label}</StatusBadge>;
  };
  const totalOf = (o: DraftOrder) =>
    o.lines.reduce((s, l) => s + l.quantity * (l.unitPrice ?? 0), 0);
  return (
    <Shell title={t("mer.social.draftOrdersFromChat")}>
      <KpiRow
        kpis={[
          {
            label: t("mer.social.awaitingConfirmation"),
            value: fmtNum(orders.filter(o => o.status === "draft").length),
            icon: "ri-file-list-line",
            color: "warning",
          },
          {
            label: t("mer.social.handedOff"),
            value: fmtNum(
              orders.filter(
                o => o.status === "handed-off" || o.status === "confirmed"
              ).length
            ),
            icon: "ri-check-double-line",
            color: "success",
          },
          {
            label: t("mer.social.needsInfo"),
            value: fmtNum(orders.filter(o => o.status === "needs-info").length),
            icon: "ri-information-line",
            color: "info",
          },
          {
            label: t("mer.social.draftValue"),
            value: fmtVnd(orders.reduce((s, o) => s + totalOf(o), 0)),
            icon: "ri-wallet-3-line",
            color: "primary",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.social.newDraftOrdersLast14Days")}
        labels={series.labels}
        values={series.values}
        seriesName={t("mer.social.draftOrders")}
      />
      <CrudDataTable
        title={t("mer.social.draftOrders2")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.social.searchOrderPhoneSku")}
        rowKey={o => o.id}
        onRowClick={setDetail}
        emptyTitle={t("mer.social.noDraftOrdersYet")}
        columns={[
          {
            key: "number",
            header: t("mer.social.draftCode"),
            render: o => <span className="fw-medium">{o.number}</span>,
          },
          {
            key: "lines",
            header: t("mer.social.items"),
            render: o =>
              o.lines.map(l => `${l.sku} ×${l.quantity}`).join(", ") || "—",
          },
          {
            key: "phone",
            header: t("mer.social.phone"),
            render: o => o.phone || "—",
          },
          {
            key: "total",
            header: t("mer.social.value"),
            render: o => fmtVnd(totalOf(o)),
          },
          {
            key: "status",
            header: t("mer.social.status"),
            render: statusBadge,
          },
          {
            key: "created",
            header: t("mer.social.created"),
            render: o => fmtTime(o.createdAt),
          },
          {
            key: "actions",
            header: "",
            render: o => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.social.viewDetails"),
                    icon: "ri-eye-line",
                    onClick: () => setDetail(o),
                  },
                  {
                    label: t("mer.social.confirmAsOrder"),
                    icon: "ri-check-line",
                    hidden:
                      o.status === "handed-off" ||
                      o.status === "confirmed" ||
                      o.status === "cancelled",
                    onClick: async () => {
                      try {
                        const channel = (omniChannels?.items ?? []).find(
                          c => c.active
                        );
                        if (!channel)
                          throw new Error(
                            t(
                              "mer.social.noActiveOmnichannelSalesChannelToConfirm"
                            )
                          );
                        await confirmDraftOrder(orgId, o.id, {
                          channelId: channel.id,
                        });
                        notifySuccess(t("mer.social.draftOrderConfirmed"));
                        await reload();
                      } catch (e) {
                        notifyError(e);
                      }
                    },
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <DetailPage
        isOpen={!!detail}
        title={detail?.number ?? ""}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <React.Fragment>
            <FieldList
              fields={[
                { label: t("mer.social.status"), value: statusBadge(detail) },
                { label: t("mer.social.phone"), value: detail.phone || "—" },
                {
                  label: t("mer.social.address"),
                  value: detail.address || "—",
                },
                {
                  label: t("mer.social.value"),
                  value: fmtVnd(totalOf(detail)),
                },
              ]}
            />
            <Table responsive size="sm">
              <thead>
                <tr>
                  <th>{t("mer.social.sku")}</th>
                  <th>{t("mer.social.quantity")}</th>
                  <th>{t("mer.social.unitPrice")}</th>
                </tr>
              </thead>
              <tbody>
                {detail.lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.sku}</td>
                    <td>{fmtNum(l.quantity)}</td>
                    <td>{l.unitPrice ? fmtVnd(l.unitPrice) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </React.Fragment>
        )}
      </DetailPage>
    </Shell>
  );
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
