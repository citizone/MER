import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// social-live-commerce API surface (frontend Phase 2 — Sales core wave).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/sales/modules/social-live-
// commerce/domain/social-live-commerce.ts): one conversation model for
// every conversational channel (SLC-01); draft orders are hand-off
// records only — the real order is opened by omnichannel / POS;
// livestream comments carrying a phone number are stored masked and
// hidden (SLC-07).
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type SocialChannelType =
  | "facebook"
  | "zalo"
  | "instagram"
  | "tiktok"
  | "shopee"
  | "lazada"
  | "livechat"
  | "other";
export type ChannelConnectionStatus = "active" | "disconnected" | "error";
export type ConversationStatus =
  "open" | "pending" | "resolved" | "blocked" | "manual-review";
export type ConversationSource = "chat" | "comment" | "livestream";
export type MessageDirection = "inbound" | "outbound";
export type MessageSenderType = "customer" | "agent" | "chatbot" | "system";
export type AssignmentMode = "round-robin" | "team" | "shift" | "manual";
export type DraftOrderStatus =
  "draft" | "handed-off" | "needs-info" | "cancelled";
export type CareTriggerStatus =
  "order-created" | "shipping" | "delivered" | "failed";
export type LiveSessionStatus = "scheduled" | "live" | "ended";

export interface ChannelConnection {
  id: string;
  tenantId: string;
  channelType: SocialChannelType;
  externalId: string;
  name: string;
  status: ChannelConnectionStatus;
  webhookSecretRef?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Conversation {
  id: string;
  tenantId: string;
  channelId: string;
  channelType: SocialChannelType;
  source: ConversationSource;
  externalCustomerId: string;
  customerName?: string;
  customerId?: string;
  phone?: string;
  labels: string[];
  status: ConversationStatus;
  liveSessionId?: string;
  firstMessageAt: number;
  firstResponseAt?: number;
  slaResponseMinutes: number;
  unreadCount: number;
  lastMessageAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface Message {
  id: string;
  tenantId: string;
  conversationId: string;
  direction: MessageDirection;
  senderType: MessageSenderType;
  senderId?: string;
  text: string;
  phoneMasked: boolean;
  hidden: boolean;
  externalMessageId?: string;
  createdAt: number;
}

export interface ConversationDetail {
  conversation: Conversation;
  messages: Message[];
}

export interface ConversationAssignment {
  id: string;
  tenantId: string;
  conversationId: string;
  mode: AssignmentMode;
  assigneeId: string;
  teamId?: string;
  shiftId?: string;
  assignedAt: number;
}

export interface AgentHandlingStat {
  agentId: string;
  assigned: number;
  handled: number;
  ratio: number;
}

export interface ChatbotBlock {
  id: string;
  keywords: string[];
  reply: string;
}

export interface ChatbotFlow {
  id: string;
  tenantId: string;
  name: string;
  channelId?: string;
  blocks: ChatbotBlock[];
  fallbackReply?: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ChatbotEvaluation {
  matched: boolean;
  blockId?: string;
  reply?: string;
  handoffToHuman: boolean;
}

export interface LiveSession {
  id: string;
  tenantId: string;
  channelId: string;
  title: string;
  scheduledAt: number;
  status: LiveSessionStatus;
  createdAt: number;
  updatedAt: number;
}

export interface CommentRule {
  id: string;
  tenantId: string;
  liveSessionId: string;
  pattern: string;
  sku: string;
  quantity: number;
  active: boolean;
  createdAt: number;
}

export interface DraftOrderLine {
  sku: string;
  quantity: number;
  unitPrice?: number;
}

export interface DraftOrder {
  id: string;
  tenantId: string;
  conversationId: string;
  number: string;
  lines: DraftOrderLine[];
  phone?: string;
  address?: string;
  customerId?: string;
  status: DraftOrderStatus;
  sourceMessageId?: string;
  handedOffOrderId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CareCampaign {
  id: string;
  tenantId: string;
  name: string;
  triggerStatus: CareTriggerStatus;
  template: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CareMessageLog {
  id: string;
  tenantId: string;
  campaignId: string;
  orderId: string;
  triggerStatus: CareTriggerStatus;
  conversationId?: string;
  text: string;
  sentAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/social`;

export const socialOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
let mockChannels: ChannelConnection[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    channelType: "facebook",
    externalId: "page-mer-official",
    name: "Fanpage MER Official",
    status: "active",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    channelType: "zalo",
    externalId: "oa-mer",
    name: "Zalo OA MER",
    status: "active",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockConversations: Conversation[] = [
  {
    id: "33333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    channelId: mockChannels[0].id,
    channelType: "facebook",
    source: "chat",
    externalCustomerId: "fb-user-100231",
    customerName: "Trần Thị Bích",
    phone: "0912345678",
    labels: ["hoi-gia"],
    status: "open",
    firstMessageAt: 1733467000000,
    slaResponseMinutes: 15,
    unreadCount: 2,
    lastMessageAt: 1733468000000,
    createdAt: 1733467000000,
    updatedAt: 1733468000000,
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    tenantId: "mock",
    channelId: mockChannels[1].id,
    channelType: "zalo",
    source: "livestream",
    externalCustomerId: "zalo-user-778",
    customerName: "Lê Văn Cường",
    labels: ["chot-don"],
    status: "pending",
    firstMessageAt: 1733466000000,
    firstResponseAt: 1733466500000,
    slaResponseMinutes: 15,
    unreadCount: 0,
    lastMessageAt: 1733466500000,
    createdAt: 1733466000000,
    updatedAt: 1733466500000,
  },
];

let mockMessages: Message[] = [
  { id: "msg-1", tenantId: "mock", conversationId: mockConversations[0].id, direction: "inbound", senderType: "customer", text: "Shop ơi, iPhone 15 còn hàng không ạ?", phoneMasked: false, hidden: false, createdAt: 1733467000000 },
  { id: "msg-2", tenantId: "mock", conversationId: mockConversations[0].id, direction: "inbound", senderType: "customer", text: "Giá bao nhiêu vậy shop? SĐT của em 0912345678, gọi tư vấn giúp em nhé.", phoneMasked: false, hidden: false, createdAt: 1733468000000 },
  { id: "msg-3", tenantId: "mock", conversationId: mockConversations[1].id, direction: "inbound", senderType: "customer", text: "Chốt SP01 cho mình nhé", phoneMasked: false, hidden: false, createdAt: 1733466000000 },
  { id: "msg-4", tenantId: "mock", conversationId: mockConversations[1].id, direction: "outbound", senderType: "chatbot", text: "Dạ shop đã ghi nhận đơn nháp cho anh/chị ạ!", phoneMasked: false, hidden: false, createdAt: 1733466500000 },
];

let mockSessions: LiveSession[] = [
  {
    id: "55555555-5555-4555-8555-555555555555",
    tenantId: "mock",
    channelId: mockChannels[0].id,
    title: "Live xả kho cuối tuần — điện thoại giảm 20%",
    scheduledAt: 1733470000000,
    status: "scheduled",
    createdAt: 1733400000000,
    updatedAt: 1733400000000,
  },
];

let mockRules: CommentRule[] = [
  { id: "rule-1", tenantId: "mock", liveSessionId: mockSessions[0].id, pattern: "SP01", sku: "IP15-128-BLK", quantity: 1, active: true, createdAt: 1733400000000 },
];

let mockFlows: ChatbotFlow[] = [
  {
    id: "66666666-6666-4666-8666-666666666666",
    tenantId: "mock",
    name: "Bot tư vấn giá",
    blocks: [
      { id: "blk-1", keywords: ["giá", "bao nhiêu"], reply: "Dạ sản phẩm đang có giá ưu đãi, anh/chị xem bảng giá tại cửa hàng giúp shop ạ." },
      { id: "blk-2", keywords: ["ship", "giao hàng"], reply: "Shop giao toàn quốc 2–4 ngày, miễn phí cho đơn từ 500.000đ ạ." },
    ],
    fallbackReply: "Dạ để nhân viên hỗ trợ anh/chị ngay ạ.",
    active: true,
    createdAt: 1733300000000,
    updatedAt: 1733300000000,
  },
];

let mockCampaigns: CareCampaign[] = [
  {
    id: "77777777-7777-4777-8777-777777777777",
    tenantId: "mock",
    name: "Cảm ơn sau giao hàng",
    triggerStatus: "delivered",
    template: "Đơn {orderId} đã giao thành công. Cảm ơn anh/chị đã mua sắm tại MER!",
    active: true,
    createdAt: 1733300000000,
    updatedAt: 1733300000000,
  },
];

let mockDraftOrders: DraftOrder[] = [
  {
    id: "88888888-8888-4888-8888-888888888888",
    tenantId: "mock",
    conversationId: mockConversations[1].id,
    number: "DO-0001",
    lines: [{ sku: "IP15-128-BLK", quantity: 1 }],
    phone: "0987654321",
    status: "draft",
    createdAt: 1733466100000,
    updatedAt: 1733466100000,
  },
];

// ── Channel connections (configuration) ────────────────────────────────────
export async function listChannels(orgId: string): Promise<ChannelConnection[]> {
  if (USE_MOCK) return mockDelay([...mockChannels]);
  const data: any = await merGet<any>(`${base(orgId)}/channels`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createChannel(
  orgId: string,
  body: {
    channelType: SocialChannelType;
    externalId: string;
    name: string;
    webhookSecretRef?: string;
  }
): Promise<ChannelConnection> {
  if (USE_MOCK) {
    const channel: ChannelConnection = {
      id: `99999999-9999-4999-8999-${String(mockChannels.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockChannels = [channel, ...mockChannels];
    return mockDelay(channel);
  }
  return merPost<ChannelConnection>(`${base(orgId)}/channels`, body);
}

export async function updateChannel(
  orgId: string,
  channelId: string,
  body: {
    name?: string;
    status?: ChannelConnectionStatus;
    webhookSecretRef?: string;
  }
): Promise<ChannelConnection> {
  if (USE_MOCK) {
    mockChannels = mockChannels.map(c =>
      c.id === channelId ? { ...c, ...body, updatedAt: Date.now() } : c
    );
    return mockDelay(mockChannels.find(c => c.id === channelId) as ChannelConnection);
  }
  return merPatch<ChannelConnection>(`${base(orgId)}/channels/${channelId}`, body);
}

export async function deleteChannel(
  orgId: string,
  channelId: string
): Promise<ChannelConnection> {
  if (USE_MOCK) {
    const removed = mockChannels.find(c => c.id === channelId) as ChannelConnection;
    mockChannels = mockChannels.filter(c => c.id !== channelId);
    return mockDelay(removed);
  }
  return merDelete<ChannelConnection>(`${base(orgId)}/channels/${channelId}`);
}

// ── Conversations (unified inbox) ──────────────────────────────────────────
export async function listConversations(
  orgId: string,
  filter: {
    channelId?: string;
    status?: ConversationStatus;
    label?: string;
    unreadOnly?: boolean;
    hasPhone?: boolean;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Conversation>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockConversations.filter(
          c =>
            (!filter.channelId || c.channelId === filter.channelId) &&
            (!filter.status || c.status === filter.status) &&
            (!filter.label || c.labels.includes(filter.label)) &&
            (!filter.unreadOnly || c.unreadCount > 0) &&
            (filter.hasPhone === undefined ||
              (filter.hasPhone ? !!c.phone : !c.phone))
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Conversation>(`${base(orgId)}/conversations`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getConversation(
  orgId: string,
  conversationId: string
): Promise<ConversationDetail> {
  if (USE_MOCK) {
    return mockDelay({
      conversation: mockConversations.find(
        c => c.id === conversationId
      ) as Conversation,
      messages: mockMessages.filter(m => m.conversationId === conversationId),
    });
  }
  return merGet<ConversationDetail>(
    `${base(orgId)}/conversations/${conversationId}`
  );
}

export async function postMessage(
  orgId: string,
  conversationId: string,
  text: string
): Promise<Message> {
  if (USE_MOCK) {
    const message: Message = {
      id: `msg-${Date.now()}`,
      tenantId: "mock",
      conversationId,
      direction: "outbound",
      senderType: "agent",
      text,
      phoneMasked: false,
      hidden: false,
      createdAt: Date.now(),
    };
    mockMessages = [...mockMessages, message];
    mockConversations = mockConversations.map(c =>
      c.id === conversationId
        ? { ...c, unreadCount: 0, lastMessageAt: Date.now(), firstResponseAt: c.firstResponseAt ?? Date.now() }
        : c
    );
    return mockDelay(message);
  }
  return merPost<Message>(`${base(orgId)}/conversations/${conversationId}/messages`, {
    text,
  });
}

export async function assignConversation(
  orgId: string,
  conversationId: string,
  body: {
    mode: AssignmentMode;
    assigneeId?: string;
    teamId?: string;
    shiftId?: string;
  }
): Promise<ConversationAssignment> {
  if (USE_MOCK) {
    return mockDelay({
      id: `asg-${Date.now()}`,
      tenantId: "mock",
      conversationId,
      mode: body.mode,
      assigneeId: body.assigneeId || "agent-01",
      teamId: body.teamId,
      shiftId: body.shiftId,
      assignedAt: Date.now(),
    });
  }
  return merPost<ConversationAssignment>(
    `${base(orgId)}/conversations/${conversationId}/assign`,
    body
  );
}

export async function resolveConversation(
  orgId: string,
  conversationId: string
): Promise<Conversation> {
  if (USE_MOCK) {
    mockConversations = mockConversations.map(c =>
      c.id === conversationId
        ? { ...c, status: "resolved" as ConversationStatus, updatedAt: Date.now() }
        : c
    );
    return mockDelay(
      mockConversations.find(c => c.id === conversationId) as Conversation
    );
  }
  return merPost<Conversation>(
    `${base(orgId)}/conversations/${conversationId}/resolve`,
    {}
  );
}

export async function createDraftOrder(
  orgId: string,
  conversationId: string,
  body: { lines: DraftOrderLine[]; phone?: string; address?: string }
): Promise<DraftOrder> {
  if (USE_MOCK) {
    const draft: DraftOrder = {
      id: `dod-${Date.now()}`,
      tenantId: "mock",
      conversationId,
      number: `DO-${String(mockDraftOrders.length + 1).padStart(4, "0")}`,
      status: body.phone && body.lines.length > 0 ? "draft" : "needs-info",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockDraftOrders = [draft, ...mockDraftOrders];
    return mockDelay(draft);
  }
  return merPost<DraftOrder>(
    `${base(orgId)}/conversations/${conversationId}/draft-orders`,
    body
  );
}

export async function requestTicket(
  orgId: string,
  conversationId: string,
  body: {
    subject: string;
    priority?: "low" | "normal" | "high" | "urgent";
    orderId?: string;
  }
): Promise<unknown> {
  if (USE_MOCK) return mockDelay({ ok: true });
  return merPost(`${base(orgId)}/conversations/${conversationId}/request-ticket`, body);
}

export async function getAssignmentStats(
  orgId: string
): Promise<AgentHandlingStat[]> {
  if (USE_MOCK) {
    return mockDelay([
      { agentId: "agent-01", assigned: 12, handled: 9, ratio: 0.75 },
      { agentId: "agent-02", assigned: 8, handled: 8, ratio: 1 },
    ]);
  }
  const data: any = await merGet<any>(`${base(orgId)}/assignments/stats`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function listDraftOrders(
  orgId: string,
  filter: { status?: DraftOrderStatus; conversationId?: string } = {}
): Promise<DraftOrder[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockDraftOrders.filter(
        d =>
          (!filter.status || d.status === filter.status) &&
          (!filter.conversationId || d.conversationId === filter.conversationId)
      )
    );
  }
  const data: any = await merGet<any>(`${base(orgId)}/draft-orders`, {
    params: filter,
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Chatbot flows (configuration) ──────────────────────────────────────────
export async function listChatbotFlows(orgId: string): Promise<ChatbotFlow[]> {
  if (USE_MOCK) return mockDelay([...mockFlows]);
  const data: any = await merGet<any>(`${base(orgId)}/chatbot-flows`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createChatbotFlow(
  orgId: string,
  body: {
    name: string;
    channelId?: string;
    blocks: ChatbotBlock[];
    fallbackReply?: string;
  }
): Promise<ChatbotFlow> {
  if (USE_MOCK) {
    const flow: ChatbotFlow = {
      id: `flow-${Date.now()}`,
      tenantId: "mock",
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockFlows = [flow, ...mockFlows];
    return mockDelay(flow);
  }
  return merPost<ChatbotFlow>(`${base(orgId)}/chatbot-flows`, body);
}

export async function updateChatbotFlow(
  orgId: string,
  flowId: string,
  body: {
    name?: string;
    blocks?: ChatbotBlock[];
    fallbackReply?: string;
    active?: boolean;
  }
): Promise<ChatbotFlow> {
  if (USE_MOCK) {
    mockFlows = mockFlows.map(f =>
      f.id === flowId ? { ...f, ...body, updatedAt: Date.now() } : f
    );
    return mockDelay(mockFlows.find(f => f.id === flowId) as ChatbotFlow);
  }
  return merPatch<ChatbotFlow>(`${base(orgId)}/chatbot-flows/${flowId}`, body);
}

export async function evaluateChatbotFlow(
  orgId: string,
  flowId: string,
  text: string
): Promise<ChatbotEvaluation> {
  if (USE_MOCK) {
    const flow = mockFlows.find(f => f.id === flowId) as ChatbotFlow;
    const lower = text.toLowerCase();
    const block = flow.blocks.find(b =>
      b.keywords.some(k => lower.includes(k.toLowerCase()))
    );
    return mockDelay(
      block
        ? { matched: true, blockId: block.id, reply: block.reply, handoffToHuman: false }
        : { matched: false, reply: flow.fallbackReply, handoffToHuman: true }
    );
  }
  return merPost<ChatbotEvaluation>(
    `${base(orgId)}/chatbot-flows/${flowId}/evaluate`,
    { text }
  );
}

// ── Live sessions & comment rules ──────────────────────────────────────────
export async function listLiveSessions(orgId: string): Promise<LiveSession[]> {
  if (USE_MOCK) return mockDelay([...mockSessions]);
  const data: any = await merGet<any>(`${base(orgId)}/live-sessions`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createLiveSession(
  orgId: string,
  body: { channelId: string; title: string; scheduledAt: number }
): Promise<LiveSession> {
  if (USE_MOCK) {
    const session: LiveSession = {
      id: `ses-${Date.now()}`,
      tenantId: "mock",
      status: "scheduled",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockSessions = [session, ...mockSessions];
    return mockDelay(session);
  }
  return merPost<LiveSession>(`${base(orgId)}/live-sessions`, body);
}

export async function updateLiveSession(
  orgId: string,
  sessionId: string,
  body: { title?: string; scheduledAt?: number; status?: LiveSessionStatus }
): Promise<LiveSession> {
  if (USE_MOCK) {
    mockSessions = mockSessions.map(s =>
      s.id === sessionId ? { ...s, ...body, updatedAt: Date.now() } : s
    );
    return mockDelay(mockSessions.find(s => s.id === sessionId) as LiveSession);
  }
  return merPatch<LiveSession>(`${base(orgId)}/live-sessions/${sessionId}`, body);
}

export async function listCommentRules(
  orgId: string,
  sessionId: string
): Promise<CommentRule[]> {
  if (USE_MOCK) {
    return mockDelay(mockRules.filter(r => r.liveSessionId === sessionId));
  }
  const data: any = await merGet<any>(
    `${base(orgId)}/live-sessions/${sessionId}/comment-rules`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function addCommentRule(
  orgId: string,
  sessionId: string,
  body: { pattern: string; sku: string; quantity?: number }
): Promise<CommentRule> {
  if (USE_MOCK) {
    const rule: CommentRule = {
      id: `rule-${Date.now()}`,
      tenantId: "mock",
      liveSessionId: sessionId,
      quantity: 1,
      active: true,
      createdAt: Date.now(),
      ...body,
    };
    mockRules = [rule, ...mockRules];
    return mockDelay(rule);
  }
  return merPost<CommentRule>(
    `${base(orgId)}/live-sessions/${sessionId}/comment-rules`,
    body
  );
}

export async function simulateLiveComment(
  orgId: string,
  sessionId: string,
  body: { externalCustomerId: string; customerName?: string; text: string }
): Promise<unknown> {
  if (USE_MOCK) return mockDelay({ ok: true });
  return merPost(
    `${base(orgId)}/live-sessions/${sessionId}/comments/simulate`,
    body
  );
}

// ── Care campaigns ─────────────────────────────────────────────────────────
export async function listCareCampaigns(orgId: string): Promise<CareCampaign[]> {
  if (USE_MOCK) return mockDelay([...mockCampaigns]);
  const data: any = await merGet<any>(`${base(orgId)}/care-campaigns`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createCareCampaign(
  orgId: string,
  body: { name: string; triggerStatus: CareTriggerStatus; template: string }
): Promise<CareCampaign> {
  if (USE_MOCK) {
    const campaign: CareCampaign = {
      id: `care-${Date.now()}`,
      tenantId: "mock",
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockCampaigns = [campaign, ...mockCampaigns];
    return mockDelay(campaign);
  }
  return merPost<CareCampaign>(`${base(orgId)}/care-campaigns`, body);
}

export async function listCareLogs(orgId: string): Promise<CareMessageLog[]> {
  if (USE_MOCK) return mockDelay([]);
  const data: any = await merGet<any>(`${base(orgId)}/care-campaigns/logs`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}
