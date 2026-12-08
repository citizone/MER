"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Form,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import type { PageResult } from "@/lib/mer/api";
import {
  addCommentRule,
  assignConversation,
  createCareCampaign,
  createChannel,
  createChatbotFlow,
  createDraftOrder,
  createLiveSession,
  deleteChannel,
  evaluateChatbotFlow,
  getAssignmentStats,
  getConversation,
  listCareCampaigns,
  listChannels,
  listChatbotFlows,
  listCommentRules,
  listConversations,
  listDraftOrders,
  listLiveSessions,
  postMessage,
  requestTicket,
  resolveConversation,
  simulateLiveComment,
  socialOrgId,
  updateChannel,
  updateLiveSession,
  type AgentHandlingStat,
  type AssignmentMode,
  type CareCampaign,
  type CareTriggerStatus,
  type ChannelConnection,
  type ChatbotEvaluation,
  type ChatbotFlow,
  type CommentRule,
  type Conversation,
  type ConversationDetail,
  type ConversationStatus,
  type DraftOrder,
  type DraftOrderStatus,
  type LiveSession,
  type SocialChannelType,
} from "@/lib/mer/social";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtNum,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";

// ─────────────────────────────────────────────────────────────────────────────
// social-live-commerce screens (frontend Phase 2). One dispatcher per
// module, one component per submenu — the catalog-inventory pattern.
// The inbox is the workbench: conversation list + thread with reply,
// assignment, draft-order capture and support escalation. The webhooks
// submenu is an honest information screen — webhook ingress is a
// machine-to-machine endpoint, there is no human form to build.
// ─────────────────────────────────────────────────────────────────────────────

const PAGE_TITLE = "Social & Livestream";

const CONV_STATUS: Record<ConversationStatus, { label: string; color: string }> = {
  open: { label: "Đang mở", color: "success" },
  pending: { label: "Chờ xử lý", color: "warning" },
  resolved: { label: "Đã xử lý", color: "secondary" },
  blocked: { label: "Đã chặn", color: "dark" },
  "manual-review": { label: "Cần duyệt tay", color: "danger" },
};

const CHANNEL_TYPE_LABELS: Record<string, string> = {
  facebook: "Facebook",
  zalo: "Zalo",
  instagram: "Instagram",
  tiktok: "TikTok",
  shopee: "Shopee",
  lazada: "Lazada",
  livechat: "Livechat",
  other: "Khác",
};

function useSocialChannels(orgId: string) {
  const [channels, setChannels] = useState<ChannelConnection[]>([]);
  const reload = useCallback(() => {
    listChannels(orgId)
      .then(setChannels)
      .catch(() => setChannels([]));
  }, [orgId]);
  useEffect(reload, [reload]);
  return { channels, reload };
}

const channelName = (channels: ChannelConnection[], id: string) =>
  channels.find(c => c.id === id)?.name || id;

// ── Conversation thread (right pane of the inbox) ──────────────────────────
function ConversationThread({
  conversationId,
  onChanged,
}: {
  conversationId: string;
  onChanged: () => void;
}) {
  const orgId = useOrgId(socialOrgId);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [assignMode, setAssignMode] = useState<AssignmentMode>("manual");
  const [assigneeId, setAssigneeId] = useState("");
  const [draftSku, setDraftSku] = useState("");
  const [draftQty, setDraftQty] = useState("1");
  const [draftPhone, setDraftPhone] = useState("");
  const [draftAddress, setDraftAddress] = useState("");
  const [ticketSubject, setTicketSubject] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getConversation(orgId, conversationId)
      .then(d => {
        setDetail(d);
        setDraftPhone(d.conversation.phone || "");
      })
      .catch(e => setError(errText(e, "Không tải được hội thoại.")));
  }, [orgId, conversationId]);

  useEffect(load, [load]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      load();
      onChanged();
    } catch (e) {
      setError(errText(e, "Thao tác thất bại."));
    } finally {
      setBusy(false);
    }
  };

  if (!detail) {
    return (
      <Card>
        <CardBody>
          <ErrorNotice error={error} />
          <span className="text-muted">Đang tải hội thoại…</span>
        </CardBody>
      </Card>
    );
  }

  const { conversation, messages } = detail;

  return (
    <Card>
      <CardBody>
        <div className="d-flex justify-content-between align-items-start mb-2">
          <div>
            <h5 className="card-title mb-1">
              {conversation.customerName || conversation.externalCustomerId}
            </h5>
            <div className="d-flex gap-2 flex-wrap">
              <Badge color="info">{CHANNEL_TYPE_LABELS[conversation.channelType] || conversation.channelType}</Badge>
              <Badge color={CONV_STATUS[conversation.status].color}>
                {CONV_STATUS[conversation.status].label}
              </Badge>
              <Badge color="light" className="text-muted">
                Nguồn: {conversation.source}
              </Badge>
              {conversation.phone && (
                <Badge color="light" className="text-muted">
                  SĐT: {conversation.phone}
                </Badge>
              )}
              <Badge color="light" className="text-muted">
                SLA phản hồi đầu: {conversation.slaResponseMinutes} phút
              </Badge>
            </div>
          </div>
          {conversation.status !== "resolved" && (
            <Button
              size="sm"
              color="success"
              disabled={busy}
              onClick={() =>
                act(
                  () => resolveConversation(orgId, conversationId),
                  "Đã đánh dấu hội thoại là đã xử lý."
                )
              }
            >
              Đánh dấu đã xử lý
            </Button>
          )}
        </div>
        <ErrorNotice error={error} />
        <SuccessNotice message={notice} />
        <div
          className="border rounded p-3 mb-3"
          style={{ maxHeight: 380, overflowY: "auto", background: "var(--vz-light)" }}
        >
          {messages.map(m => (
            <div
              key={m.id}
              className={`d-flex mb-2 ${m.direction === "outbound" ? "justify-content-end" : "justify-content-start"}`}
            >
              <div
                className={`p-2 rounded ${m.direction === "outbound" ? "bg-primary text-white" : "bg-white border"}`}
                style={{ maxWidth: "80%" }}
              >
                <div className="fs-12 opacity-75 mb-1">
                  {m.senderType === "customer"
                    ? "Khách"
                    : m.senderType === "chatbot"
                      ? "Chatbot"
                      : m.senderType === "system"
                        ? "Hệ thống"
                        : "Nhân viên"}{" "}
                  · {fmtTime(m.createdAt)}
                  {m.hidden && " · đã ẩn (chứa SĐT)"}
                </div>
                <div>{m.text}</div>
              </div>
            </div>
          ))}
          {messages.length === 0 && (
            <span className="text-muted">Chưa có tin nhắn nào.</span>
          )}
        </div>
        <Form
          onSubmit={e => {
            e.preventDefault();
            act(async () => {
              await postMessage(orgId, conversationId, reply);
              setReply("");
            }, "Đã gửi tin nhắn.");
          }}
          className="mb-3"
        >
          <div className="d-flex gap-2">
            <Input
              value={reply}
              onChange={e => setReply(e.target.value)}
              placeholder="Nhập tin trả lời khách…"
              required
            />
            <Button color="primary" type="submit" disabled={busy}>
              {busy ? <Spinner size="sm" /> : "Gửi"}
            </Button>
          </div>
        </Form>
        <Row>
          <Col md={6}>
            <h6>Phân công xử lý (SLC-05)</h6>
            <Form
              onSubmit={e => {
                e.preventDefault();
                act(
                  () =>
                    assignConversation(orgId, conversationId, {
                      mode: assignMode,
                      assigneeId: assigneeId || undefined,
                    }),
                  "Đã phân công hội thoại."
                );
              }}
            >
              <Row className="g-2">
                <Col md={5}>
                  <Input
                    type="select"
                    value={assignMode}
                    onChange={e => setAssignMode(e.target.value as AssignmentMode)}
                  >
                    <option value="manual">Thủ công</option>
                    <option value="round-robin">Xoay vòng</option>
                    <option value="team">Theo nhóm</option>
                    <option value="shift">Theo ca</option>
                  </Input>
                </Col>
                <Col md={5}>
                  <Input
                    value={assigneeId}
                    onChange={e => setAssigneeId(e.target.value)}
                    placeholder="Mã nhân viên (chế độ thủ công)"
                  />
                </Col>
                <Col md={2}>
                  <Button color="light" type="submit" disabled={busy} block>
                    Gán
                  </Button>
                </Col>
              </Row>
            </Form>
          </Col>
          <Col md={6}>
            <h6>Tạo đơn nháp từ hội thoại (SLC-04)</h6>
            <Form
              onSubmit={e => {
                e.preventDefault();
                act(
                  () =>
                    createDraftOrder(orgId, conversationId, {
                      lines: [{ sku: draftSku, quantity: Number(draftQty) }],
                      phone: draftPhone || undefined,
                      address: draftAddress || undefined,
                    }),
                  "Đã tạo đơn nháp — xem ở mục Đơn nháp từ chat."
                );
              }}
            >
              <Row className="g-2">
                <Col md={5}>
                  <Input value={draftSku} onChange={e => setDraftSku(e.target.value)} placeholder="SKU" required />
                </Col>
                <Col md={2}>
                  <Input type="number" min={1} value={draftQty} onChange={e => setDraftQty(e.target.value)} required />
                </Col>
                <Col md={5}>
                  <Input value={draftPhone} onChange={e => setDraftPhone(e.target.value)} placeholder="SĐT khách" />
                </Col>
                <Col md={9}>
                  <Input value={draftAddress} onChange={e => setDraftAddress(e.target.value)} placeholder="Địa chỉ giao hàng" />
                </Col>
                <Col md={3}>
                  <Button color="light" type="submit" disabled={busy} block>
                    Tạo đơn nháp
                  </Button>
                </Col>
              </Row>
            </Form>
          </Col>
        </Row>
        <Form
          onSubmit={e => {
            e.preventDefault();
            act(
              () =>
                requestTicket(orgId, conversationId, {
                  subject: ticketSubject,
                  priority: "normal",
                }),
              "Đã chuyển thành ticket hỗ trợ (support-warranty)."
            );
          }}
          className="mt-3"
        >
          <div className="d-flex gap-2">
            <Input
              value={ticketSubject}
              onChange={e => setTicketSubject(e.target.value)}
              placeholder="Leo thang sang hỗ trợ: tiêu đề ticket…"
            />
            <Button color="warning" type="submit" disabled={busy || !ticketSubject}>
              Tạo ticket
            </Button>
          </div>
        </Form>
      </CardBody>
    </Card>
  );
}

// ── Conversations inbox (functions) ────────────────────────────────────────
function ConversationsSection() {
  const orgId = useOrgId(socialOrgId);
  const { channels } = useSocialChannels(orgId);
  const [channelId, setChannelId] = useState("");
  const [status, setStatus] = useState<"" | ConversationStatus>("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [hasPhone, setHasPhone] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<Conversation> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    listConversations(
      orgId,
      {
        channelId: channelId || undefined,
        status: status || undefined,
        unreadOnly: unreadOnly || undefined,
        hasPhone: hasPhone === "" ? undefined : hasPhone === "true",
      },
      page,
      20
    )
      .then(setResult)
      .catch(e => setError(errText(e, "Không tải được hộp thư hội thoại.")));
  }, [orgId, channelId, status, unreadOnly, hasPhone, page]);

  useEffect(load, [load]);

  const rows = result?.items ?? [];

  return (
    <React.Fragment>
      <BreadCrumb title="Hội thoại" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <Row>
        <Col lg={selectedId ? 5 : 12}>
          <Card>
            <CardBody>
              <Row className="g-2 mb-3">
                <Col md={4}>
                  <Input
                    type="select"
                    value={channelId}
                    onChange={e => { setChannelId(e.target.value); setPage(1); }}
                  >
                    <option value="">Mọi kênh</option>
                    {channels.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Input>
                </Col>
                <Col md={3}>
                  <Input
                    type="select"
                    value={status}
                    onChange={e => { setStatus(e.target.value as "" | ConversationStatus); setPage(1); }}
                  >
                    <option value="">Mọi trạng thái</option>
                    {Object.entries(CONV_STATUS).map(([value, meta]) => (
                      <option key={value} value={value}>
                        {meta.label}
                      </option>
                    ))}
                  </Input>
                </Col>
                <Col md={3}>
                  <Input
                    type="select"
                    value={hasPhone}
                    onChange={e => { setHasPhone(e.target.value); setPage(1); }}
                  >
                    <option value="">SĐT: tất cả</option>
                    <option value="true">Đã có SĐT</option>
                    <option value="false">Chưa có SĐT</option>
                  </Input>
                </Col>
                <Col md={2}>
                  <FormGroup check className="mt-2">
                    <Input
                      type="checkbox"
                      checked={unreadOnly}
                      onChange={e => { setUnreadOnly(e.target.checked); setPage(1); }}
                    />
                    <Label check>Chưa đọc</Label>
                  </FormGroup>
                </Col>
              </Row>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Khách</th>
                    <th>Kênh</th>
                    <th>Trạng thái</th>
                    <th>Tin cuối</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(c => (
                    <tr key={c.id} className={selectedId === c.id ? "table-active" : ""}>
                      <td>
                        {c.customerName || c.externalCustomerId}
                        {c.unreadCount > 0 && (
                          <Badge color="danger" pill className="ms-2">
                            {c.unreadCount}
                          </Badge>
                        )}
                        <div className="text-muted fs-12">
                          {c.labels.join(", ")}
                        </div>
                      </td>
                      <td>{CHANNEL_TYPE_LABELS[c.channelType] || c.channelType}</td>
                      <td>
                        <Badge color={CONV_STATUS[c.status].color}>
                          {CONV_STATUS[c.status].label}
                        </Badge>
                      </td>
                      <td>{fmtTime(c.lastMessageAt)}</td>
                      <td className="text-end">
                        <Button size="sm" color="light" onClick={() => setSelectedId(c.id)}>
                          Mở
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted">
                        Không có hội thoại nào khớp bộ lọc.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Pager page={result} onChange={setPage} />
            </CardBody>
          </Card>
        </Col>
        {selectedId && (
          <Col lg={7}>
            <ConversationThread
              key={selectedId}
              conversationId={selectedId}
              onChanged={load}
            />
          </Col>
        )}
      </Row>
    </React.Fragment>
  );
}

// ── Live sessions (functions) ──────────────────────────────────────────────
function LiveSessionsSection() {
  const orgId = useOrgId(socialOrgId);
  const { channels } = useSocialChannels(orgId);
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [channelId, setChannelId] = useState("");
  const [title, setTitle] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rules, setRules] = useState<CommentRule[]>([]);
  const [pattern, setPattern] = useState("");
  const [ruleSku, setRuleSku] = useState("");
  const [ruleQty, setRuleQty] = useState("1");
  const [simName, setSimName] = useState("");
  const [simText, setSimText] = useState("");

  const load = useCallback(() => {
    listLiveSessions(orgId)
      .then(setSessions)
      .catch(e => setError(errText(e, "Không tải được phiên livestream.")));
  }, [orgId]);

  useEffect(load, [load]);

  useEffect(() => {
    if (!selectedId) return;
    listCommentRules(orgId, selectedId)
      .then(setRules)
      .catch(() => setRules([]));
  }, [orgId, selectedId]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      load();
      if (selectedId) {
        listCommentRules(orgId, selectedId).then(setRules);
      }
    } catch (e) {
      setError(errText(e, "Thao tác thất bại."));
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await act(
      () =>
        createLiveSession(orgId, {
          channelId,
          title,
          scheduledAt: new Date(scheduledAt).getTime(),
        }),
      "Đã tạo phiên livestream."
    );
    setTitle("");
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Phiên livestream" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Danh sách phiên</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Tiêu đề</th>
                    <th>Kênh</th>
                    <th>Lịch phát</th>
                    <th>Trạng thái</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map(s => (
                    <tr key={s.id} className={selectedId === s.id ? "table-active" : ""}>
                      <td>{s.title}</td>
                      <td>{channelName(channels, s.channelId)}</td>
                      <td>{fmtTime(s.scheduledAt)}</td>
                      <td>
                        <Badge color={s.status === "live" ? "danger" : s.status === "ended" ? "secondary" : "info"}>
                          {s.status === "live" ? "Đang live" : s.status === "ended" ? "Đã kết thúc" : "Đã lên lịch"}
                        </Badge>
                      </td>
                      <td className="text-end">
                        <div className="d-flex gap-2 justify-content-end">
                          <Button size="sm" color="light" onClick={() => setSelectedId(s.id)}>
                            Luật chốt đơn
                          </Button>
                          {s.status === "scheduled" && (
                            <Button size="sm" color="danger" disabled={busy} onClick={() => act(() => updateLiveSession(orgId, s.id, { status: "live" }), "Phiên đã chuyển sang đang live.")}>
                              Bắt đầu live
                            </Button>
                          )}
                          {s.status === "live" && (
                            <Button size="sm" color="secondary" disabled={busy} onClick={() => act(() => updateLiveSession(orgId, s.id, { status: "ended" }), "Đã kết thúc phiên.")}>
                              Kết thúc
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {sessions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted">
                        Chưa có phiên livestream nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
          {selectedId && (
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">Luật cú pháp bình luận (SLC-07)</h5>
                <Table className="table-striped align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Mẫu bình luận</th>
                      <th>SKU mở đơn</th>
                      <th className="text-end">SL</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map(r => (
                      <tr key={r.id}>
                        <td>
                          <code>{r.pattern}</code>
                        </td>
                        <td>
                          <code>{r.sku}</code>
                        </td>
                        <td className="text-end">{r.quantity}</td>
                        <td>
                          <Badge color={r.active ? "success" : "secondary"}>
                            {r.active ? "Bật" : "Tắt"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {rules.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center text-muted">
                          Phiên chưa có luật chốt đơn nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
                <Form
                  onSubmit={e => {
                    e.preventDefault();
                    act(
                      () =>
                        addCommentRule(orgId, selectedId, {
                          pattern,
                          sku: ruleSku,
                          quantity: Number(ruleQty),
                        }),
                      "Đã thêm luật chốt đơn."
                    );
                    setPattern("");
                    setRuleSku("");
                  }}
                  className="mt-3"
                >
                  <Row className="g-2">
                    <Col md={3}>
                      <Input value={pattern} onChange={e => setPattern(e.target.value)} placeholder="Mẫu: SP01" required />
                    </Col>
                    <Col md={4}>
                      <Input value={ruleSku} onChange={e => setRuleSku(e.target.value)} placeholder="SKU" required />
                    </Col>
                    <Col md={2}>
                      <Input type="number" min={1} value={ruleQty} onChange={e => setRuleQty(e.target.value)} required />
                    </Col>
                    <Col md={3}>
                      <Button color="primary" type="submit" disabled={busy} block>
                        Thêm luật
                      </Button>
                    </Col>
                  </Row>
                </Form>
                <h6 className="mt-4">Mô phỏng bình luận</h6>
                <Form
                  onSubmit={e => {
                    e.preventDefault();
                    act(
                      () =>
                        simulateLiveComment(orgId, selectedId, {
                          externalCustomerId: `sim-${Date.now()}`,
                          customerName: simName || undefined,
                          text: simText,
                        }),
                      "Đã mô phỏng: kiểm tra hội thoại / đơn nháp vừa sinh ra ở các mục tương ứng."
                    );
                    setSimText("");
                  }}
                >
                  <Row className="g-2">
                    <Col md={4}>
                      <Input value={simName} onChange={e => setSimName(e.target.value)} placeholder="Tên khách (tuỳ chọn)" />
                    </Col>
                    <Col md={5}>
                      <Input value={simText} onChange={e => setSimText(e.target.value)} placeholder="VD: Chốt SP01, SĐT 0901234567" required />
                    </Col>
                    <Col md={3}>
                      <Button color="light" type="submit" disabled={busy} block>
                        Mô phỏng
                      </Button>
                    </Col>
                  </Row>
                </Form>
              </CardBody>
            </Card>
          )}
        </Col>
        <Col lg={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo phiên livestream</h5>
              <Form onSubmit={submitCreate}>
                <FormGroup>
                  <Label>Kênh phát</Label>
                  <Input
                    type="select"
                    value={channelId}
                    onChange={e => setChannelId(e.target.value)}
                    required
                  >
                    <option value="">— Chọn kênh —</option>
                    {channels.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Tiêu đề phiên</Label>
                  <Input value={title} onChange={e => setTitle(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Thời gian phát dự kiến</Label>
                  <Input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={e => setScheduledAt(e.target.value)}
                    required
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Tạo phiên"}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Care campaigns (functions, SLC-08) ─────────────────────────────────────
function CareCampaignsSection() {
  const orgId = useOrgId(socialOrgId);
  const [campaigns, setCampaigns] = useState<CareCampaign[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState<CareTriggerStatus>("delivered");
  const [template, setTemplate] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listCareCampaigns(orgId)
      .then(setCampaigns)
      .catch(e => setError(errText(e, "Không tải được chiến dịch chăm sóc.")));
  }, [orgId]);

  useEffect(load, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createCareCampaign(orgId, {
        name,
        triggerStatus: trigger,
        template,
      });
      setNotice("Đã tạo chiến dịch chăm sóc.");
      setName("");
      setTemplate("");
      load();
    } catch (err) {
      setError(errText(err, "Không tạo được chiến dịch."));
    } finally {
      setBusy(false);
    }
  };

  const TRIGGER_LABELS: Record<CareTriggerStatus, string> = {
    "order-created": "Đơn vừa tạo",
    shipping: "Đang giao",
    delivered: "Đã giao",
    failed: "Giao thất bại",
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Chiến dịch chăm sóc" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Chiến dịch theo trạng thái đơn (SLC-08)</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Tên</th>
                    <th>Kích hoạt khi</th>
                    <th>Mẫu tin</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map(c => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>{TRIGGER_LABELS[c.triggerStatus]}</td>
                      <td className="text-truncate" style={{ maxWidth: 260 }}>
                        {c.template}
                      </td>
                      <td>
                        <Badge color={c.active ? "success" : "secondary"}>
                          {c.active ? "Đang bật" : "Tắt"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {campaigns.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-muted">
                        Chưa có chiến dịch nào. Nhật ký gửi nằm ở module
                        Báo cáo khi chiến dịch chạy (care logs qua API).
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
        <Col lg={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo chiến dịch</h5>
              <Form onSubmit={submit}>
                <FormGroup>
                  <Label>Tên chiến dịch</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Kích hoạt khi đơn</Label>
                  <Input
                    type="select"
                    value={trigger}
                    onChange={e => setTrigger(e.target.value as CareTriggerStatus)}
                  >
                    <option value="order-created">Vừa tạo</option>
                    <option value="shipping">Đang giao</option>
                    <option value="delivered">Đã giao</option>
                    <option value="failed">Giao thất bại</option>
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Mẫu tin ({"{orderId}"} được thay tự động)</Label>
                  <Input
                    type="textarea"
                    rows={3}
                    value={template}
                    onChange={e => setTemplate(e.target.value)}
                    required
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Tạo chiến dịch"}
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0 fs-13">
                Mỗi đơn + trạng thái chỉ gửi tối đa một lần (SLC-08).
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Channels (configuration) ───────────────────────────────────────────────
function ChannelsSection() {
  const orgId = useOrgId(socialOrgId);
  const { channels, reload } = useSocialChannels(orgId);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [channelType, setChannelType] = useState<SocialChannelType>("facebook");
  const [externalId, setExternalId] = useState("");
  const [name, setName] = useState("");
  const [secretRef, setSecretRef] = useState("");

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      reload();
    } catch (e) {
      setError(errText(e, "Thao tác thất bại."));
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await act(
      () =>
        createChannel(orgId, {
          channelType,
          externalId,
          name,
          webhookSecretRef: secretRef || undefined,
        }),
      "Đã kết nối kênh."
    );
    setExternalId("");
    setName("");
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Kênh bán" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Kết nối kênh hội thoại</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Tên</th>
                    <th>Loại</th>
                    <th>Mã phía kênh</th>
                    <th>Trạng thái</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {channels.map(c => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>{CHANNEL_TYPE_LABELS[c.channelType] || c.channelType}</td>
                      <td>
                        <code>{c.externalId}</code>
                      </td>
                      <td>
                        <Badge color={c.status === "active" ? "success" : c.status === "error" ? "danger" : "secondary"}>
                          {c.status === "active" ? "Đang kết nối" : c.status === "error" ? "Lỗi" : "Đã ngắt"}
                        </Badge>
                      </td>
                      <td className="text-end">
                        <div className="d-flex gap-2 justify-content-end">
                          {c.status === "active" ? (
                            <Button size="sm" color="light" disabled={busy} onClick={() => act(() => updateChannel(orgId, c.id, { status: "disconnected" }), "Đã ngắt kết nối kênh.")}>
                              Ngắt
                            </Button>
                          ) : (
                            <Button size="sm" color="light" disabled={busy} onClick={() => act(() => updateChannel(orgId, c.id, { status: "active" }), "Đã kết nối lại kênh.")}>
                              Kết nối lại
                            </Button>
                          )}
                          <Button size="sm" color="danger" disabled={busy} onClick={() => act(() => deleteChannel(orgId, c.id), "Đã xoá kết nối kênh.")}>
                            Xoá
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {channels.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted">
                        Chưa kết nối kênh nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
        <Col lg={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Kết nối kênh mới</h5>
              <Form onSubmit={submit}>
                <FormGroup>
                  <Label>Loại kênh</Label>
                  <Input
                    type="select"
                    value={channelType}
                    onChange={e => setChannelType(e.target.value as SocialChannelType)}
                  >
                    {Object.entries(CHANNEL_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Mã trang / shop phía kênh (externalId)</Label>
                  <Input value={externalId} onChange={e => setExternalId(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Tên hiển thị</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Tham chiếu bí mật webhook (chỉ lưu ID, bí mật ở vault)</Label>
                  <Input value={secretRef} onChange={e => setSecretRef(e.target.value)} />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Kết nối kênh"}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Chatbot flows (configuration) ──────────────────────────────────────────
function ChatbotFlowsSection() {
  const orgId = useOrgId(socialOrgId);
  const [flows, setFlows] = useState<ChatbotFlow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [blockReply, setBlockReply] = useState("");
  const [fallback, setFallback] = useState("");
  const [evalFlowId, setEvalFlowId] = useState("");
  const [evalText, setEvalText] = useState("");
  const [evaluation, setEvaluation] = useState<ChatbotEvaluation | null>(null);

  const load = useCallback(() => {
    listChatbotFlows(orgId)
      .then(setFlows)
      .catch(e => setError(errText(e, "Không tải được kịch bản chatbot.")));
  }, [orgId]);

  useEffect(load, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createChatbotFlow(orgId, {
        name,
        blocks: [
          {
            id: `blk-${Date.now()}`,
            keywords: keywords.split(",").map(s => s.trim()).filter(Boolean),
            reply: blockReply,
          },
        ],
        fallbackReply: fallback || undefined,
      });
      setNotice("Đã tạo kịch bản chatbot với khối từ khóa đầu tiên.");
      setName("");
      setKeywords("");
      setBlockReply("");
      setFallback("");
      load();
    } catch (err) {
      setError(errText(err, "Không tạo được kịch bản."));
    } finally {
      setBusy(false);
    }
  };

  const runEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setEvaluation(await evaluateChatbotFlow(orgId, evalFlowId, evalText));
    } catch (err) {
      setError(errText(err, "Không đánh giá được kịch bản."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Kịch bản chatbot" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Kịch bản theo từ khóa (SLC-06)</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Tên kịch bản</th>
                    <th className="text-end">Số khối</th>
                    <th>Từ khóa</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {flows.map(f => (
                    <tr key={f.id}>
                      <td>{f.name}</td>
                      <td className="text-end">{f.blocks.length}</td>
                      <td>
                        {f.blocks.flatMap(b => b.keywords).join(", ") || "—"}
                      </td>
                      <td>
                        <Badge color={f.active ? "success" : "secondary"}>
                          {f.active ? "Đang bật" : "Tắt"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {flows.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-muted">
                        Chưa có kịch bản nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <p className="text-muted mt-3 mb-0 fs-13">
                Đánh giá xác định: khối đầu tiên có từ khóa khớp sẽ trả lời;
                không khớp khối nào thì chuyển nhân viên (không đoán).
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Thử kịch bản</h5>
              <Form onSubmit={runEvaluate}>
                <Row className="g-2">
                  <Col md={4}>
                    <Input
                      type="select"
                      value={evalFlowId}
                      onChange={e => setEvalFlowId(e.target.value)}
                      required
                    >
                      <option value="">— Chọn kịch bản —</option>
                      {flows.map(f => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </Input>
                  </Col>
                  <Col md={6}>
                    <Input
                      value={evalText}
                      onChange={e => setEvalText(e.target.value)}
                      placeholder="Tin nhắn khách giả lập…"
                      required
                    />
                  </Col>
                  <Col md={2}>
                    <Button color="primary" type="submit" disabled={busy} block>
                      {busy ? <Spinner size="sm" /> : "Thử"}
                    </Button>
                  </Col>
                </Row>
              </Form>
              {evaluation && (
                <p className="mt-3 mb-0">
                  {evaluation.matched ? (
                    <React.Fragment>
                      <Badge color="success" className="me-2">Khớp khối</Badge>
                      Bot trả lời: “{evaluation.reply}”
                    </React.Fragment>
                  ) : (
                    <React.Fragment>
                      <Badge color="warning" className="me-2">Chuyển nhân viên</Badge>
                      Không khối nào khớp — hội thoại được bàn giao cho người
                      thật{evaluation.reply ? ` sau câu: “${evaluation.reply}”` : ""}.
                    </React.Fragment>
                  )}
                </p>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col lg={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo kịch bản</h5>
              <Form onSubmit={submit}>
                <FormGroup>
                  <Label>Tên kịch bản</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Từ khóa của khối đầu tiên (cách nhau dấu phẩy)</Label>
                  <Input value={keywords} onChange={e => setKeywords(e.target.value)} placeholder="giá, bao nhiêu, km" required />
                </FormGroup>
                <FormGroup>
                  <Label>Câu trả lời của khối</Label>
                  <Input type="textarea" rows={2} value={blockReply} onChange={e => setBlockReply(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Câu dự phòng trước khi chuyển nhân viên</Label>
                  <Input value={fallback} onChange={e => setFallback(e.target.value)} />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Tạo kịch bản"}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Webhooks (configuration — honest information screen) ───────────────────
function WebhooksSection() {
  return (
    <React.Fragment>
      <BreadCrumb title="Webhooks" pageTitle={PAGE_TITLE} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Webhook nhận tin từ kênh</h5>
          <p className="text-muted">
            Đây là endpoint máy-tới-máy: nền tảng kênh (Facebook, Zalo…)
            gọi vào mỗi khi có tin nhắn hoặc bình luận mới. Không có thao
            tác của người dùng tại đây — trang này ghi lại hợp đồng tích
            hợp để đội kỹ thuật cấu hình phía kênh.
          </p>
          <Table className="table-striped align-middle mb-0">
            <tbody>
              <tr>
                <td className="text-muted" style={{ width: 220 }}>Endpoint</td>
                <td>
                  <code>POST /api/v1/orgs/:orgId/social/webhooks/:channelId</code>
                </td>
              </tr>
              <tr>
                <td className="text-muted">Quyền</td>
                <td>
                  <code>social.webhook</code> (bí mật webhook của kênh)
                </td>
              </tr>
              <tr>
                <td className="text-muted">Trường bắt buộc</td>
                <td>
                  <code>eventId</code>, <code>kind</code> (message | comment),{" "}
                  <code>externalCustomerId</code>, <code>text</code>
                </td>
              </tr>
              <tr>
                <td className="text-muted">Trường tuỳ chọn</td>
                <td>
                  <code>customerName</code>, <code>liveSessionId</code>,{" "}
                  <code>occurredAt</code>
                </td>
              </tr>
              <tr>
                <td className="text-muted">Idempotency</td>
                <td>
                  Trùng <code>eventId</code> bị bỏ qua — kênh gửi lại bao
                  nhiêu lần cũng chỉ tạo một tin nhắn / hội thoại.
                </td>
              </tr>
              <tr>
                <td className="text-muted">Quy tắc riêng tư (SLC-07)</td>
                <td>
                  Bình luận công khai chứa số điện thoại được lưu dạng đã
                  che và bị ẩn khỏi bề mặt công khai.
                </td>
              </tr>
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Assignments (logs) ─────────────────────────────────────────────────────
function AssignmentsSection() {
  const orgId = useOrgId(socialOrgId);
  const [stats, setStats] = useState<AgentHandlingStat[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAssignmentStats(orgId)
      .then(setStats)
      .catch(e => setError(errText(e, "Không tải được thống kê phân công.")));
  }, [orgId]);

  return (
    <React.Fragment>
      <BreadCrumb title="Phân công" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Hiệu quả xử lý theo nhân viên (SLC-05)</h5>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Nhân viên</th>
                <th className="text-end">Được gán</th>
                <th className="text-end">Đã xử lý</th>
                <th className="text-end">Tỷ lệ</th>
              </tr>
            </thead>
            <tbody>
              {stats.map(s => (
                <tr key={s.agentId}>
                  <td>
                    <code>{s.agentId}</code>
                  </td>
                  <td className="text-end">{fmtNum(s.assigned)}</td>
                  <td className="text-end">{fmtNum(s.handled)}</td>
                  <td className="text-end">{Math.round(s.ratio * 100)}%</td>
                </tr>
              ))}
              {stats.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-muted">
                    Chưa có lượt phân công nào.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <p className="text-muted mt-3 mb-0 fs-13">
            GET /orgs/:orgId/social/assignments/stats · quyền{" "}
            <code>social.read</code>
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Draft orders (logs) ────────────────────────────────────────────────────
const DRAFT_STATUS: Record<DraftOrderStatus, { label: string; color: string }> = {
  draft: { label: "Đơn nháp", color: "info" },
  "handed-off": { label: "Đã chuyển đơn thật", color: "success" },
  "needs-info": { label: "Thiếu thông tin", color: "warning" },
  cancelled: { label: "Đã huỷ", color: "secondary" },
};

function DraftOrdersSection() {
  const orgId = useOrgId(socialOrgId);
  const [status, setStatus] = useState<"" | DraftOrderStatus>("");
  const [rows, setRows] = useState<DraftOrder[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    listDraftOrders(orgId, { status: status || undefined })
      .then(setRows)
      .catch(e => setError(errText(e, "Không tải được đơn nháp.")));
  }, [orgId, status]);

  useEffect(load, [load]);

  return (
    <React.Fragment>
      <BreadCrumb title="Đơn nháp từ chat" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <Input
                type="select"
                value={status}
                onChange={e => setStatus(e.target.value as "" | DraftOrderStatus)}
              >
                <option value="">Mọi trạng thái</option>
                {Object.entries(DRAFT_STATUS).map(([value, meta]) => (
                  <option key={value} value={value}>
                    {meta.label}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={2}>
              <Button color="primary" onClick={load}>
                Tải lại
              </Button>
            </Col>
            <Col md={7} className="text-muted fs-13 align-self-center">
              Đơn nháp là bản ghi bàn giao: đơn bán thật do Omnichannel /
              POS mở từ các dòng của đơn nháp. Nháp thiếu SĐT hoặc dòng
              hàng nằm ở hàng đợi xử lý tay (SLC-09).
            </Col>
          </Row>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Số đơn nháp</th>
                <th>Tạo lúc</th>
                <th>Dòng hàng</th>
                <th>SĐT</th>
                <th>Trạng thái</th>
                <th>Đơn thật</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(d => (
                <tr key={d.id}>
                  <td>
                    <code>{d.number}</code>
                  </td>
                  <td>{fmtTime(d.createdAt)}</td>
                  <td>
                    {d.lines.map(l => `${l.sku} ×${l.quantity}`).join(", ") || "—"}
                  </td>
                  <td>{d.phone || "—"}</td>
                  <td>
                    <Badge color={DRAFT_STATUS[d.status].color}>
                      {DRAFT_STATUS[d.status].label}
                    </Badge>
                  </td>
                  <td>{d.handedOffOrderId ? <code>{d.handedOffOrderId}</code> : "—"}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-muted">
                    Không có đơn nháp nào khớp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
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
