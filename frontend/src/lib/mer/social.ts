import {
  merDelete,
  merGet,
  merPatch,
  merPost,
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
  "draft" | "handed-off" | "needs-info" | "cancelled" | "confirmed";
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
  request: Promise<any>,
  page = 1,
  pageSize = 20
): Promise<PageResult<T>> {
  const data: any = await request;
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

// ── Channel connections (configuration) ────────────────────────────────────
export async function listChannels(orgId: string): Promise<ChannelConnection[]> {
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
    return merPatch<ChannelConnection>(`${base(orgId)}/channels/${encodeURIComponent(channelId)}`, body);
}

export async function deleteChannel(
  orgId: string,
  channelId: string
): Promise<ChannelConnection> {
    return merDelete<ChannelConnection>(`${base(orgId)}/channels/${encodeURIComponent(channelId)}`);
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
    return pageOf<Conversation>(merGet<any>(`${base(orgId)}/conversations`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

export async function getConversation(
  orgId: string,
  conversationId: string
): Promise<ConversationDetail> {
    return merGet<ConversationDetail>(
    `${base(orgId)}/conversations/${encodeURIComponent(conversationId)}`
  );
}

export async function postMessage(
  orgId: string,
  conversationId: string,
  text: string
): Promise<Message> {
    return merPost<Message>(`${base(orgId)}/conversations/${encodeURIComponent(conversationId)}/messages`, {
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
    return merPost<ConversationAssignment>(
    `${base(orgId)}/conversations/${encodeURIComponent(conversationId)}/assign`,
    body
  );
}

export async function resolveConversation(
  orgId: string,
  conversationId: string
): Promise<Conversation> {
    return merPost<Conversation>(
    `${base(orgId)}/conversations/${encodeURIComponent(conversationId)}/resolve`,
    {}
  );
}

export async function createDraftOrder(
  orgId: string,
  conversationId: string,
  body: { lines: DraftOrderLine[]; phone?: string; address?: string }
): Promise<DraftOrder> {
    return merPost<DraftOrder>(
    `${base(orgId)}/conversations/${encodeURIComponent(conversationId)}/draft-orders`,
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
    return merPost(`${base(orgId)}/conversations/${encodeURIComponent(conversationId)}/request-ticket`, body);
}

export async function getAssignmentStats(
  orgId: string
): Promise<AgentHandlingStat[]> {
    const data: any = await merGet<any>(`${base(orgId)}/assignments/stats`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function listDraftOrders(
  orgId: string,
  filter: { status?: DraftOrderStatus; conversationId?: string } = {}
): Promise<DraftOrder[]> {
    const data: any = await merGet<any>(`${base(orgId)}/draft-orders`, {
    params: filter,
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Chatbot flows (configuration) ──────────────────────────────────────────
export async function listChatbotFlows(orgId: string): Promise<ChatbotFlow[]> {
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
    return merPatch<ChatbotFlow>(`${base(orgId)}/chatbot-flows/${encodeURIComponent(flowId)}`, body);
}

export async function evaluateChatbotFlow(
  orgId: string,
  flowId: string,
  text: string
): Promise<ChatbotEvaluation> {
    return merPost<ChatbotEvaluation>(
    `${base(orgId)}/chatbot-flows/${encodeURIComponent(flowId)}/evaluate`,
    { text }
  );
}

// ── Live sessions & comment rules ──────────────────────────────────────────
export async function listLiveSessions(orgId: string): Promise<LiveSession[]> {
    const data: any = await merGet<any>(`${base(orgId)}/live-sessions`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createLiveSession(
  orgId: string,
  body: { channelId: string; title: string; scheduledAt: number }
): Promise<LiveSession> {
    return merPost<LiveSession>(`${base(orgId)}/live-sessions`, body);
}

export async function updateLiveSession(
  orgId: string,
  sessionId: string,
  body: { title?: string; scheduledAt?: number; status?: LiveSessionStatus }
): Promise<LiveSession> {
    return merPatch<LiveSession>(`${base(orgId)}/live-sessions/${encodeURIComponent(sessionId)}`, body);
}

export async function listCommentRules(
  orgId: string,
  sessionId: string
): Promise<CommentRule[]> {
    const data: any = await merGet<any>(
    `${base(orgId)}/live-sessions/${encodeURIComponent(sessionId)}/comment-rules`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function addCommentRule(
  orgId: string,
  sessionId: string,
  body: { pattern: string; sku: string; quantity?: number }
): Promise<CommentRule> {
    return merPost<CommentRule>(
    `${base(orgId)}/live-sessions/${encodeURIComponent(sessionId)}/comment-rules`,
    body
  );
}

export async function simulateLiveComment(
  orgId: string,
  sessionId: string,
  body: { externalCustomerId: string; customerName?: string; text: string }
): Promise<unknown> {
    return merPost(
    `${base(orgId)}/live-sessions/${encodeURIComponent(sessionId)}/comments/simulate`,
    body
  );
}

// ── Care campaigns ─────────────────────────────────────────────────────────
export async function listCareCampaigns(orgId: string): Promise<CareCampaign[]> {
    const data: any = await merGet<any>(`${base(orgId)}/care-campaigns`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createCareCampaign(
  orgId: string,
  body: { name: string; triggerStatus: CareTriggerStatus; template: string }
): Promise<CareCampaign> {
    return merPost<CareCampaign>(`${base(orgId)}/care-campaigns`, body);
}

export async function listCareLogs(orgId: string): Promise<CareMessageLog[]> {
    const data: any = await merGet<any>(`${base(orgId)}/care-campaigns/logs`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function deleteChatbotFlow(orgId: string, flowId: string) {
  return merDelete<ChatbotFlow>(`${base(orgId)}/chatbot-flows/${encodeURIComponent(flowId)}`);
}
export async function deleteLiveSession(orgId: string, sessionId: string) {
  return merDelete<LiveSession>(`${base(orgId)}/live-sessions/${encodeURIComponent(sessionId)}`);
}
export async function confirmDraftOrder(
  orgId: string,
  draftOrderId: string,
  body: {
    // Omnichannel channel the confirmed order is imported into.
    channelId: string;
    assigneeId?: string;
    customerId?: string;
    customerName?: string;
    unitPrices?: Record<string, number>;
  }
) {
  return merPost<DraftOrder>(
    `${base(orgId)}/draft-orders/${encodeURIComponent(draftOrderId)}/confirm`,
    body
  );
}
