/**
 * Social & Live Commerce domain model (SLC-01).
 *
 * One conversation model for every conversational channel — social
 * pages, marketplaces, chat widgets and livestream comment streams.
 * A conversation belongs to a channel connection, carries the
 * customer's channel-scoped identity (never a second customer record:
 * the CRM customer is referenced by id once known), and accumulates
 * messages from both sides. Draft orders created from a conversation
 * are hand-off records: the sale itself is opened by omnichannel / POS
 * from the draft's lines, this module never writes an order ledger.
 *
 * Privacy rule (SLC-07): a phone number that appears inside a public
 * livestream comment is masked in the stored copy and the comment is
 * flagged hidden, so the raw number never reaches a public surface.
 */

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

/** A connected page / shop / account on one conversational channel. */
export interface ChannelConnection {
	id: string;
	tenantId: string;
	channelType: SocialChannelType;
	/** Channel-side page / shop id, unique per tenant + channel type. */
	externalId: string;
	name: string;
	status: ChannelConnectionStatus;
	/** Webhook secret reference (id only — the secret itself stays in the vault). */
	webhookSecretRef?: string;
	createdAt: number;
	updatedAt: number;
}

export type ConversationStatus =
	"open" | "pending" | "resolved" | "blocked" | "manual-review";

export type ConversationSource = "chat" | "comment" | "livestream";

/**
 * One unified conversation thread (SLC-01): channel, the customer's
 * identity on that channel, labels for triage, the handling status and
 * the first-response SLA clock the inbox works against.
 */
export interface Conversation {
	id: string;
	tenantId: string;
	channelId: string;
	channelType: SocialChannelType;
	source: ConversationSource;
	/** Customer identity on the channel (page-scoped id, Zalo id, ...). */
	externalCustomerId: string;
	customerName?: string;
	/** CRM customer id once the identity has been linked — by reference. */
	customerId?: string;
	/** Phone captured from the conversation (SLC-04), digits only. */
	phone?: string;
	labels: string[];
	status: ConversationStatus;
	/** Livestream session this conversation came from, when source is livestream. */
	liveSessionId?: string;
	/** Epoch ms the first customer message arrived. */
	firstMessageAt: number;
	/** Epoch ms of the first agent reply; the SLA is measured to here. */
	firstResponseAt?: number;
	/** Configured first-response target, minutes. */
	slaResponseMinutes: number;
	unreadCount: number;
	lastMessageAt: number;
	createdAt: number;
	updatedAt: number;
}

export type MessageDirection = "inbound" | "outbound";
export type MessageSenderType = "customer" | "agent" | "chatbot" | "system";

export interface Message {
	id: string;
	tenantId: string;
	conversationId: string;
	direction: MessageDirection;
	senderType: MessageSenderType;
	/** Agent / chatbot-flow id for outbound messages, when known. */
	senderId?: string;
	/** Stored text — livestream comments are stored phone-masked. */
	text: string;
	/** True when the raw text carried a phone number that was masked. */
	phoneMasked: boolean;
	/** Public comments carrying a phone number are hidden (SLC-07). */
	hidden: boolean;
	/** Channel-side message id; webhook ingress dedupes on it. */
	externalMessageId?: string;
	createdAt: number;
}

export type AssignmentMode = "round-robin" | "team" | "shift" | "manual";

/** One assignment act on a conversation (SLC-05). */
export interface ConversationAssignment {
	id: string;
	tenantId: string;
	conversationId: string;
	mode: AssignmentMode;
	/** Agent the conversation went to (an HRM employee / user id). */
	assigneeId: string;
	teamId?: string;
	shiftId?: string;
	assignedAt: number;
}

export type AssignmentPoolStatus = "open" | "handled" | "unassigned";

/** Handling outcome counters for one agent (SLC-05 report rows). */
export interface AgentHandlingStat {
	agentId: string;
	assigned: number;
	handled: number;
	/** handled / assigned, 0 when nothing was assigned. */
	ratio: number;
	/** SLC-UP26: open draft orders owned by this agent. */
	draft: number;
	/** SLC-UP26: drafts this agent confirmed into real orders. */
	confirmed: number;
	/** SLC-UP26: confirmed / all drafts owned by this agent. */
	conversionRate: number;
}

/**
 * A chatbot flow (SLC-06): an ordered set of keyword blocks. Evaluation
 * is deterministic — the first block whose keywords match the inbound
 * text answers; when nothing matches the conversation is handed to a
 * human instead of guessing.
 */
export interface ChatbotBlock {
	id: string;
	/** Any of these keywords (case-insensitive substring) triggers the block. */
	keywords: string[];
	/** Reply text the bot sends when the block matches. */
	reply: string;
}

export interface ChatbotFlow {
	id: string;
	tenantId: string;
	name: string;
	channelId?: string;
	blocks: ChatbotBlock[];
	/** Reply used before the human handoff is recorded. */
	fallbackReply?: string;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

export interface ChatbotEvaluation {
	matched: boolean;
	blockId?: string;
	reply?: string;
	/** True when no block matched and a human must take over. */
	handoffToHuman: boolean;
}

/** One livestream selling session (SLC-07). */
export interface LiveSession {
	id: string;
	tenantId: string;
	channelId: string;
	title: string;
	/** Epoch ms the session is scheduled to start. */
	scheduledAt: number;
	status: "scheduled" | "live" | "ended";
	createdAt: number;
	updatedAt: number;
}

/**
 * Comment syntax rule of a live session (SLC-07): a comment whose text
 * matches the pattern (e.g. "SP01" or "chot SP01") opens a draft order
 * for the mapped SKU.
 */
export interface CommentRule {
	id: string;
	tenantId: string;
	liveSessionId: string;
	/** Case-insensitive token the comment must contain. */
	pattern: string;
	sku: string;
	quantity: number;
	active: boolean;
	createdAt: number;
}

export type DraftOrderStatus =
	| "draft"
	| "handed-off"
	| "needs-info"
	| "cancelled"
	/** SLC-UP26: confirmed into a real omnichannel order. */
	| "confirmed";

export interface DraftOrderLine {
	sku: string;
	quantity: number;
	/** Unit price snapshot when known (VND); the sale re-prices on hand-off. */
	unitPrice?: number;
}

/**
 * A draft order captured from chat or a livestream comment (SLC-04 /
 * SLC-07). It is a hand-off record only: omnichannel / POS open the
 * real order from it and this draft follows by status. A draft missing
 * the data a sale needs (phone or lines) sits in `needs-info` — the
 * manual handling queue of SLC-09.
 */
export interface DraftOrder {
	id: string;
	tenantId: string;
	conversationId: string;
	/** Human-facing draft number, e.g. DO-0001. */
	number: string;
	lines: DraftOrderLine[];
	/** Phone captured from the conversation, digits only. */
	phone?: string;
	address?: string;
	customerId?: string;
	/** SLC-UP26: agent owning this draft (from conversation assignment). */
	assigneeId?: string;
	status: DraftOrderStatus;
	/** Channel message/comment this draft was captured from (dedupe key). */
	sourceMessageId?: string;
	/** Id of the real order opened downstream, once handed off. */
	handedOffOrderId?: string;
	createdAt: number;
	updatedAt: number;
}

export type CareTriggerStatus =
	"order-created" | "shipping" | "delivered" | "failed";

/**
 * A status-based care campaign (SLC-08): when an order reaches one of
 * the trigger statuses, the template message is queued to the order's
 * conversation. Templates are per tenant and per status, sent at most
 * once per order + status.
 */
export interface CareCampaign {
	id: string;
	tenantId: string;
	name: string;
	triggerStatus: CareTriggerStatus;
	/** Message template; `{orderId}` is interpolated at send time. */
	template: string;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

/** One care message actually queued by a campaign (SLC-08 log). */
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
