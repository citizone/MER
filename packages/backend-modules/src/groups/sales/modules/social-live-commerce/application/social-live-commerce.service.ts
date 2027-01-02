import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
	matchesSearch,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type { DomainEventEnvelope } from "@mer/backend-platform/src/events/event-registry";
import type {
	AgentHandlingStat,
	AssignmentMode,
	CareCampaign,
	CareMessageLog,
	CareTriggerStatus,
	ChannelConnection,
	ChannelConnectionStatus,
	ChatbotBlock,
	ChatbotEvaluation,
	ChatbotFlow,
	CommentRule,
	Conversation,
	ConversationAssignment,
	ConversationSource,
	ConversationStatus,
	DraftOrder,
	DraftOrderLine,
	LiveSession,
	Message,
	SocialChannelType,
} from "../domain/social-live-commerce";
import type {
	ImportOrderInput,
	ImportedOrder,
} from "../../../../ecommerce/modules/omnichannel/public";
import type { SocialLiveCommerceStore } from "./social-live-commerce-store";

/**
 * SLC-UP26 seam: the real order is opened by omnichannel importOrder
 * (stock, revenue, CRM purchase) — this module never writes an order
 * ledger itself. OmnichannelService satisfies this structurally.
 */
export interface DraftOrderConfirmer {
	importOrder(
		tenantId: string,
		input: ImportOrderInput,
		options?: { actorId?: string; correlationId?: string },
	): { order: ImportedOrder; duplicated: boolean };
}

export interface ConfirmDraftOrderInput {
	/** Omnichannel sales-channel id the order is imported under. */
	channelId: string;
	/** Agent confirming; defaults to the draft/conversation assignee. */
	assigneeId?: string;
	customerId?: string;
	/** Customer name when the draft only captured a phone. */
	customerName?: string;
	/** Unit prices (VND) by SKU for lines captured without a price. */
	unitPrices?: Record<string, number>;
}

export interface ConfirmDraftOrderResult {
	draftOrder: DraftOrder;
	order: ImportedOrder;
	/** True when this draft was already confirmed (no second order). */
	duplicated: boolean;
}

export interface SocialLiveCommerceServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** SLC-UP26: omnichannel order import seam for draft confirm. */
	orders?: DraftOrderConfirmer;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface AssignmentCandidate {
	agentId: string;
	teamId?: string;
	shiftId?: string;
}

const CHANNEL_TYPES: readonly SocialChannelType[] = [
	"facebook",
	"zalo",
	"instagram",
	"tiktok",
	"shopee",
	"lazada",
	"livechat",
	"other",
];

const CARE_STATUSES: readonly CareTriggerStatus[] = [
	"order-created",
	"shipping",
	"delivered",
	"failed",
];

/**
 * Conservative Vietnamese phone candidate: a national 0-prefixed
 * 10-digit number, or the +84 form, allowing the spaces / dots sellers
 * usually type between digit groups. Candidates are normalised and
 * re-validated before anything is captured, so ordinary order codes
 * and prices do not turn into phone numbers.
 */
const PHONE_CANDIDATE = /(?:\+?84|0)(?:[\s.]?\d){9,10}/g;

export function extractPhone(text: string): string | undefined {
	for (const match of text.matchAll(PHONE_CANDIDATE)) {
		const digits = match[0].replace(/\D/g, "");
		const national =
			digits.startsWith("84") && digits.length === 11
				? `0${digits.slice(2)}`
				: digits;
		if (/^0\d{9}$/.test(national)) return national;
	}
	return undefined;
}

/** Masks every valid phone in the text (keeps 3 head + 2 tail digits). */
export function maskPhones(text: string): { text: string; found: boolean } {
	let found = false;
	const masked = text.replace(PHONE_CANDIDATE, (raw) => {
		const digits = raw.replace(/\D/g, "");
		const national =
			digits.startsWith("84") && digits.length === 11
				? `0${digits.slice(2)}`
				: digits;
		if (!/^0\d{9}$/.test(national)) return raw;
		found = true;
		return `${national.slice(0, 3)}****${national.slice(-2)}`;
	});
	return { text: masked, found };
}

const registeredOutboxes = new WeakSet<OutboxStore>();

/**
 * Social & Live Commerce application service (SLC). The module owns
 * the unified inbox — channel connections, conversations, chatbot
 * flows, livestream selling and status-based care messages — while
 * customers, orders, prices and stock stay with CRM, omnichannel /
 * POS, PIM and inventory and are referenced by id. Care messages are
 * driven by the order / shipment events that actually exist in the
 * registry: `omni.order-imported` (order created),
 * `logistics.shipment-created` (shipping),
 * `logistics.shipment-delivered` (delivered) and
 * `logistics.shipment-exception` (failed / returned).
 */
export class SocialLiveCommerceService {
	constructor(
		private readonly store: SocialLiveCommerceStore,
		private readonly deps: SocialLiveCommerceServiceDeps = {},
	) {}

	/**
	 * Subscribes the care-message handlers (SLC-08). Registration is
	 * idempotent per outbox instance (the logistics pattern); handlers
	 * are idempotent per campaign + order + status via the care log.
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);
		outbox.subscribe("omni.order-imported", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"omni.order-imported">
			).payload;
			this.careForOrder(envelope.tenantId, {
				orderId: payload.orderId,
				customerId: payload.customerId,
				status: "order-created",
				correlationId: envelope.correlationId,
			});
		});
		outbox.subscribe("logistics.shipment-created", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"logistics.shipment-created">
			).payload;
			if (!payload.sourceId) return;
			// The delivered / exception payloads carry only the shipment
			// id, so the order link is remembered here for the care join.
			this.store.linkShipmentOrder(
				envelope.tenantId,
				payload.shipmentId,
				payload.sourceId,
			);
			this.careForOrder(envelope.tenantId, {
				orderId: payload.sourceId,
				status: "shipping",
				correlationId: envelope.correlationId,
			});
		});
		outbox.subscribe("logistics.shipment-delivered", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"logistics.shipment-delivered">
			).payload;
			this.careForOrder(envelope.tenantId, {
				orderId:
					this.store.findOrderByShipment(
						envelope.tenantId,
						payload.shipmentId,
					) ?? payload.shipmentId,
				status: "delivered",
				correlationId: envelope.correlationId,
			});
		});
		outbox.subscribe("logistics.shipment-exception", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"logistics.shipment-exception">
			).payload;
			this.careForOrder(envelope.tenantId, {
				orderId:
					this.store.findOrderByShipment(
						envelope.tenantId,
						payload.shipmentId,
					) ?? payload.shipmentId,
				status: "failed",
				correlationId: envelope.correlationId,
			});
		});
	}

	// ── Channel connections (SLC-02) ────────────────────────────────────

	createChannel(
		tenantId: string,
		input: {
			channelType: SocialChannelType;
			externalId: string;
			name: string;
			webhookSecretRef?: string;
		},
		options: CallOptions = {},
	): ChannelConnection {
		if (!CHANNEL_TYPES.includes(input.channelType)) {
			throw new ApiError(
				"INVALID_CHANNEL_TYPE",
				`channelType must be one of ${CHANNEL_TYPES.join(", ")}`,
				400,
			);
		}
		const externalId = assertNonEmptyString(input.externalId, "externalId");
		const name = assertNonEmptyString(input.name, "name", { maxLength: 255 });
		if (
			this.store.findChannelByExternal(
				tenantId,
				input.channelType,
				externalId,
			)
		) {
			throw new ApiError(
				"CHANNEL_EXTERNAL_ID_TAKEN",
				`Channel ${input.channelType}/${externalId} is already connected`,
				409,
			);
		}
		const now = Date.now();
		const channel: ChannelConnection = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			channelType: input.channelType,
			externalId,
			name,
			status: "active",
			webhookSecretRef: input.webhookSecretRef,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertChannel(channel);
		this.audit(tenantId, options, "social.channel-connected", channel.id, {
			channelType: channel.channelType,
			externalId,
		});
		return channel;
	}

	listChannels(tenantId: string): ChannelConnection[] {
		return this.store.listChannels(tenantId);
	}

	getChannel(tenantId: string, channelId: string): ChannelConnection {
		const channel = this.store.findChannel(tenantId, channelId);
		if (!channel) {
			throw new ApiError("CHANNEL_NOT_FOUND", "Channel not found", 404);
		}
		return channel;
	}

	updateChannel(
		tenantId: string,
		channelId: string,
		patch: {
			name?: string;
			status?: ChannelConnectionStatus;
			webhookSecretRef?: string;
		},
		options: CallOptions = {},
	): ChannelConnection {
		const channel = this.getChannel(tenantId, channelId);
		const updated: ChannelConnection = {
			...channel,
			name: patch.name ?? channel.name,
			status: patch.status ?? channel.status,
			webhookSecretRef:
				patch.webhookSecretRef ?? channel.webhookSecretRef,
			updatedAt: Date.now(),
		};
		this.store.updateChannel(updated);
		this.audit(tenantId, options, "social.channel-updated", updated.id, {
			status: updated.status,
		});
		return updated;
	}

	deleteChannel(
		tenantId: string,
		channelId: string,
		options: CallOptions = {},
	): ChannelConnection {
		// Soft delete: conversations keep referencing the channel by id.
		return this.updateChannel(
			tenantId,
			channelId,
			{ status: "disconnected" },
			options,
		);
	}

	// ── Webhook ingress (SLC-02 / SLC-07 / SLC-09) ─────────────────────

	/**
	 * One inbound channel event (a chat message or a public comment).
	 * Idempotent by the channel's event id: a replayed webhook returns
	 * the original outcome flagged `duplicate` and writes nothing new —
	 * no second conversation, message or draft order (SLC-09). Public
	 * comments (livestream / post) are stored phone-masked and hidden
	 * when they carry a phone number (SLC-07); the number itself is
	 * captured onto the conversation for the sales flow.
	 */
	ingestWebhook(
		tenantId: string,
		channelId: string,
		input: {
			eventId: string;
			kind: "message" | "comment";
			externalCustomerId: string;
			customerName?: string;
			text: string;
			liveSessionId?: string;
			occurredAt?: number;
		},
		options: CallOptions = {},
	): {
		duplicate: boolean;
		conversation: Conversation;
		message?: Message;
		draftOrder?: DraftOrder;
	} {
		const channel = this.getChannel(tenantId, channelId);
		const eventId = assertNonEmptyString(input.eventId, "eventId");
		if (this.store.hasChannelEvent(tenantId, channel.id, eventId)) {
			const existing = this.store.findConversationByExternalCustomer(
				tenantId,
				channel.id,
				input.externalCustomerId,
				input.liveSessionId
					? "livestream"
					: input.kind === "comment"
						? "comment"
						: "chat",
			);
			if (existing) return { duplicate: true, conversation: existing };
			throw new ApiError(
				"WEBHOOK_EVENT_ORPHANED",
				"Event was ingested but its conversation no longer exists",
				409,
			);
		}
		this.store.markChannelEvent(tenantId, channel.id, eventId);
		const source: ConversationSource = input.liveSessionId
			? "livestream"
			: input.kind === "comment"
				? "comment"
				: "chat";
		const { conversation, message } = this.recordInbound(
			tenantId,
			channel,
			{
				source,
				externalCustomerId: input.externalCustomerId,
				customerName: input.customerName,
				text: input.text,
				externalMessageId: eventId,
				liveSessionId: input.liveSessionId,
				occurredAt: input.occurredAt,
			},
			options,
		);
		let draftOrder: DraftOrder | undefined;
		if (input.liveSessionId) {
			draftOrder = this.applyCommentRules(
				tenantId,
				input.liveSessionId,
				conversation,
				input.text,
				eventId,
				options,
			);
		}
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `social.conversation-received:${message.id}`,
				type: "social.conversation-received",
				tenantId: conversation.tenantId,
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					conversationId: conversation.id,
					channelId: channel.id,
					channelType: channel.channelType,
					source,
					externalCustomerId: conversation.externalCustomerId,
					messageId: message.id,
				},
			});
		}
		return { duplicate: false, conversation, message, draftOrder };
	}

	// ── Conversations & inbox (SLC-01 / SLC-03) ─────────────────────────

	listConversations(
		tenantId: string,
		filter: {
			channelId?: string;
			status?: ConversationStatus;
			label?: string;
			unreadOnly?: boolean;
			hasPhone?: boolean;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Conversation> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listConversations(tenantId)
			.filter((conversation) => {
				if (
					filter.channelId !== undefined &&
					conversation.channelId !== filter.channelId
				)
					return false;
				if (
					filter.status !== undefined &&
					conversation.status !== filter.status
				)
					return false;
				if (
					filter.label !== undefined &&
					!conversation.labels.some(
						(label) =>
							normalizeSearchText(label) ===
								normalizeSearchText(filter.label),
					)
				)
					return false;
				if (filter.unreadOnly && conversation.unreadCount === 0)
					return false;
				if (filter.hasPhone && !conversation.phone) return false;
				if (filter.hasPhone === false && conversation.phone)
					return false;
				return true;
			})
			.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getConversation(tenantId: string, conversationId: string): Conversation {
		const conversation = this.store.findConversation(
			tenantId,
			conversationId,
		);
		if (!conversation) {
			throw new ApiError(
				"CONVERSATION_NOT_FOUND",
				"Conversation not found",
				404,
			);
		}
		return conversation;
	}

	listMessages(tenantId: string, conversationId: string): Message[] {
		this.getConversation(tenantId, conversationId);
		return this.store.listMessages(tenantId, conversationId);
	}

	/** An agent reply from the unified inbox (SLC-03). */
	postMessage(
		tenantId: string,
		conversationId: string,
		input: { text: string },
		options: CallOptions = {},
	): Message {
		const conversation = this.getConversation(tenantId, conversationId);
		const text = assertNonEmptyString(input.text, "text");
		const now = Date.now();
		const message: Message = {
			id: randomUUID(),
			tenantId: conversation.tenantId,
			conversationId: conversation.id,
			direction: "outbound",
			senderType: "agent",
			senderId: options.actorId,
			text,
			phoneMasked: false,
			hidden: false,
			createdAt: now,
		};
		this.store.insertMessage(message);
		this.store.updateConversation({
			...conversation,
			firstResponseAt: conversation.firstResponseAt ?? now,
			unreadCount: 0,
			lastMessageAt: now,
			updatedAt: now,
		});
		this.audit(tenantId, options, "social.message-sent", conversation.id, {
			messageId: message.id,
		});
		return message;
	}

	// ── Assignment (SLC-05) ─────────────────────────────────────────────

	/**
	 * Assigns a conversation to an agent. The modes are deterministic:
	 * manual takes the named agent; round-robin walks the candidate
	 * pool by a per-channel cursor; team filters the pool by team and
	 * picks the least loaded member; shift filters by shift and walks
	 * the filtered pool round-robin.
	 */
	assignConversation(
		tenantId: string,
		conversationId: string,
		input: {
			mode: AssignmentMode;
			assigneeId?: string;
			candidates?: AssignmentCandidate[];
			teamId?: string;
			shiftId?: string;
		},
		options: CallOptions = {},
	): ConversationAssignment {
		const conversation = this.getConversation(tenantId, conversationId);
		let assigneeId: string;
		if (input.mode === "manual") {
			assigneeId = assertNonEmptyString(input.assigneeId, "assigneeId");
		} else {
			const pool = (input.candidates ?? []).filter((candidate) => {
				if (input.mode === "team")
					return candidate.teamId === input.teamId;
				if (input.mode === "shift")
					return candidate.shiftId === input.shiftId;
				return true;
			});
			if (pool.length === 0) {
				throw new ApiError(
					"ASSIGNMENT_POOL_EMPTY",
					"No assignment candidates match the requested mode",
					400,
				);
			}
			if (input.mode === "team") {
				assigneeId = this.leastLoaded(tenantId, pool);
			} else {
				const cursor = this.store.getRoundRobinCursor(
					tenantId,
					conversation.channelId,
				);
				const next = (cursor + 1) % pool.length;
				this.store.setRoundRobinCursor(
					tenantId,
					conversation.channelId,
					next,
				);
				assigneeId = pool[next]!.agentId;
			}
		}
		const assignment: ConversationAssignment = {
			id: randomUUID(),
			tenantId: conversation.tenantId,
			conversationId: conversation.id,
			mode: input.mode,
			assigneeId,
			teamId: input.teamId,
			shiftId: input.shiftId,
			assignedAt: Date.now(),
		};
		this.store.insertAssignment(assignment);
		this.audit(
			tenantId,
			options,
			"social.conversation-assigned",
			conversation.id,
			{ assigneeId, mode: input.mode },
		);
		return assignment;
	}

	/** Handling ratios per agent (SLC-05): assigned vs resolved. */
	getAssignmentStats(tenantId: string): AgentHandlingStat[] {
		const byAgent = new Map<
			string,
			{ assigned: number; handled: number; draft: number; confirmed: number; draftsTotal: number }
		>();
		const rowFor = (agentId: string) => {
			const row = byAgent.get(agentId) ?? {
				assigned: 0,
				handled: 0,
				draft: 0,
				confirmed: 0,
				draftsTotal: 0,
			};
			byAgent.set(agentId, row);
			return row;
		};
		for (const assignment of this.store.listAssignments(tenantId)) {
			const row = rowFor(assignment.assigneeId);
			row.assigned += 1;
			const conversation = this.store.findConversation(
				tenantId,
				assignment.conversationId,
			);
			if (conversation?.status === "resolved") row.handled += 1;
		}
		// SLC-UP26: draft ownership + conversion per agent.
		for (const draft of this.store.listDraftOrders(tenantId)) {
			if (!draft.assigneeId) continue;
			const row = rowFor(draft.assigneeId);
			row.draftsTotal += 1;
			if (draft.status === "draft" || draft.status === "needs-info") {
				row.draft += 1;
			}
			if (draft.status === "confirmed" || draft.status === "handed-off") {
				row.confirmed += 1;
			}
		}
		return [...byAgent.entries()]
			.map(([agentId, row]) => ({
				agentId,
				assigned: row.assigned,
				handled: row.handled,
				ratio: row.assigned === 0 ? 0 : row.handled / row.assigned,
				draft: row.draft,
				confirmed: row.confirmed,
				conversionRate:
					row.draftsTotal === 0 ? 0 : row.confirmed / row.draftsTotal,
			}))
			.sort((a, b) => a.agentId.localeCompare(b.agentId));
	}

	/** Marks a conversation handled — the resolution the stats count. */
	resolveConversation(
		tenantId: string,
		conversationId: string,
		options: CallOptions = {},
	): Conversation {
		const conversation = this.getConversation(tenantId, conversationId);
		const updated: Conversation = {
			...conversation,
			status: "resolved",
			unreadCount: 0,
			updatedAt: Date.now(),
		};
		this.store.updateConversation(updated);
		this.audit(
			tenantId,
			options,
			"social.conversation-resolved",
			conversation.id,
			{},
		);
		return updated;
	}

	// ── Draft orders from chat (SLC-04) ─────────────────────────────────

	/**
	 * Captures a draft order from a conversation. The phone is taken
	 * from the explicit input first, then from the number captured on
	 * the conversation (SLC-04 auto-capture). A draft without lines or
	 * without a phone lands in `needs-info` — the manual queue of
	 * SLC-09 — instead of pretending to be a sale. Idempotent by
	 * source message id: the same comment never drafts twice.
	 */
	createDraftOrder(
		tenantId: string,
		conversationId: string,
		input: {
			lines: DraftOrderLine[];
			phone?: string;
			address?: string;
			sourceMessageId?: string;
			/** SLC-UP26: owning agent; defaults to conversation assignee. */
			assigneeId?: string;
		},
		options: CallOptions = {},
	): DraftOrder {
		const conversation = this.getConversation(tenantId, conversationId);
		if (input.sourceMessageId) {
			const existing = this.store.findDraftOrderBySourceMessage(
				tenantId,
				input.sourceMessageId,
			);
			if (existing) return existing;
		}
		// SLC-UP26: draft inherits the conversation's latest assignee.
		const assigneeId =
			input.assigneeId ??
			this.store
				.listAssignments(tenantId)
				.filter((a) => a.conversationId === conversation.id)
				.at(-1)?.assigneeId;
		const lines = (input.lines ?? []).filter(
			(line) => line.sku && line.quantity > 0,
		);
		const phone = input.phone ?? conversation.phone;
		const now = Date.now();
		const sequence = this.store.nextDraftOrderSequence(tenantId);
		const order: DraftOrder = {
			id: randomUUID(),
			tenantId: conversation.tenantId,
			conversationId: conversation.id,
			number: `DO-${String(sequence).padStart(4, "0")}`,
			lines,
			phone,
			address: input.address,
			customerId: conversation.customerId,
			assigneeId,
			status: lines.length > 0 && phone ? "draft" : "needs-info",
			sourceMessageId: input.sourceMessageId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertDraftOrder(order);
		this.audit(tenantId, options, "social.draft-order-created", order.id, {
			number: order.number,
			status: order.status,
		});
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `social.draft-order-created:${order.id}`,
				type: "social.draft-order-created",
				tenantId: order.tenantId,
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					draftOrderId: order.id,
					conversationId: conversation.id,
					customerId: order.customerId,
					phone: order.phone,
					lines: order.lines,
					status: order.status,
				},
			});
		}
		return order;
	}

	listDraftOrders(
		tenantId: string,
		filter: { status?: DraftOrder["status"]; conversationId?: string } = {},
	): DraftOrder[] {
		return this.store
			.listDraftOrders(tenantId)
			.filter((order) => {
				if (
					filter.status !== undefined &&
					order.status !== filter.status
				)
					return false;
				if (
					filter.conversationId !== undefined &&
					order.conversationId !== filter.conversationId
				)
					return false;
				return true;
			})
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	getDraftOrder(tenantId: string, draftOrderId: string): DraftOrder {
		const draft = this.store.findDraftOrder(tenantId, draftOrderId);
		if (!draft) {
			throw new ApiError(
				"DRAFT_ORDER_NOT_FOUND",
				"Draft order not found",
				404,
			);
		}
		return draft;
	}

	/**
	 * SLC-UP26: confirms a draft into a real order through omnichannel
	 * importOrder (the seam wired in the module). The external order id
	 * is derived from the draft id, so confirming again — or a retry
	 * after a crash between import and draft update — returns the same
	 * order flagged duplicated and never creates a second one. Lines
	 * captured without a price need unitPrices by SKU.
	 */
	confirmDraftOrder(
		tenantId: string,
		draftOrderId: string,
		input: ConfirmDraftOrderInput,
		options: CallOptions = {},
	): ConfirmDraftOrderResult {
		const draft = this.getDraftOrder(tenantId, draftOrderId);
		if (!this.deps.orders) {
			throw new ApiError(
				"DRAFT_CONFIRM_NOT_WIRED",
				"Draft confirm needs the omnichannel order seam to be wired",
				501,
			);
		}
		const channelId = assertNonEmptyString(input.channelId, "channelId");
		if (draft.status === "cancelled") {
			throw new ApiError(
				"DRAFT_ORDER_CANCELLED",
				"Cancelled draft cannot be confirmed",
				409,
			);
		}
		if (draft.lines.length === 0) {
			throw new ApiError(
				"DRAFT_ORDER_NEEDS_INFO",
				"Draft has no lines to confirm",
				409,
			);
		}
		const lines = draft.lines.map((line) => {
			const unitPrice = line.unitPrice ?? input.unitPrices?.[line.sku];
			if (unitPrice === undefined) {
				throw new ApiError(
					"DRAFT_LINE_PRICE_REQUIRED",
					`Draft line ${line.sku} has no unit price; pass unitPrices.${line.sku}`,
					400,
					{ sku: line.sku },
				);
			}
			return { sku: line.sku, quantity: line.quantity, unitPrice };
		});
		const customerId = input.customerId ?? draft.customerId;
		const { order, duplicated } = this.deps.orders.importOrder(
			tenantId,
			{
				channelId,
				externalOrderId: `slc-${draft.id}`,
				customerId,
				customer:
					customerId === undefined
						? {
								name: input.customerName ?? draft.phone ?? "Social customer",
								phone: draft.phone,
							}
						: undefined,
				lines,
			},
			{ actorId: options.actorId, correlationId: options.correlationId },
		);
		const updated: DraftOrder = {
			...draft,
			status: "confirmed",
			handedOffOrderId: order.id,
			customerId: order.customerId,
			assigneeId: input.assigneeId ?? draft.assigneeId,
			updatedAt: Date.now(),
		};
		this.store.updateDraftOrder(updated);
		this.audit(tenantId, options, "social.draft-order-confirmed", draft.id, {
			number: draft.number,
			orderId: order.id,
			duplicated,
		});
		return { draftOrder: updated, order, duplicated };
	}

	// ── Support escalation (SUP-TICKET-01, social side) ─────────────────

	/**
	 * Escalates a conversation to support: emits `social.ticket-requested`
	 * on the shared outbox; support-warranty consumes it and opens the
	 * ticket (keeping the conversation + order links and its priority
	 * SLA). This module never writes a ticket itself.
	 */
	requestTicket(
		tenantId: string,
		conversationId: string,
		input: {
			subject: string;
			priority?: "low" | "normal" | "high" | "urgent";
			orderId?: string;
		},
		options: CallOptions = {},
	): { conversationId: string; priority: string; requested: boolean } {
		const conversation = this.getConversation(tenantId, conversationId);
		const subject = assertNonEmptyString(input.subject, "subject");
		const priority = input.priority ?? "normal";
		this.audit(
			tenantId,
			options,
			"social.ticket-requested",
			conversation.id,
			{ subject, priority },
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `social.ticket-requested:${conversation.id}:${Date.now()}`,
				type: "social.ticket-requested",
				tenantId: conversation.tenantId,
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					conversationId: conversation.id,
					orderId: input.orderId,
					customerId: conversation.customerId,
					subject,
					priority,
				},
			});
		}
		return { conversationId: conversation.id, priority, requested: true };
	}

	// ── Chatbot flows (SLC-06) ──────────────────────────────────────────

	createChatbotFlow(
		tenantId: string,
		input: {
			name: string;
			channelId?: string;
			blocks: ChatbotBlock[];
			fallbackReply?: string;
		},
		options: CallOptions = {},
	): ChatbotFlow {
		const name = assertNonEmptyString(input.name, "name", { maxLength: 255 });
		this.assertBlocks(input.blocks);
		const now = Date.now();
		const flow: ChatbotFlow = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name,
			channelId: input.channelId,
			blocks: input.blocks,
			fallbackReply: input.fallbackReply,
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertChatbotFlow(flow);
		this.audit(tenantId, options, "social.chatbot-flow-created", flow.id, {
			name,
			blocks: flow.blocks.length,
		});
		return flow;
	}

	listChatbotFlows(tenantId: string): ChatbotFlow[] {
		return this.store.listChatbotFlows(tenantId);
	}

	getChatbotFlow(tenantId: string, flowId: string): ChatbotFlow {
		const flow = this.store.findChatbotFlow(tenantId, flowId);
		if (!flow) {
			throw new ApiError(
				"CHATBOT_FLOW_NOT_FOUND",
				"Chatbot flow not found",
				404,
			);
		}
		return flow;
	}

	updateChatbotFlow(
		tenantId: string,
		flowId: string,
		patch: {
			name?: string;
			blocks?: ChatbotBlock[];
			fallbackReply?: string;
			active?: boolean;
		},
		options: CallOptions = {},
	): ChatbotFlow {
		const flow = this.getChatbotFlow(tenantId, flowId);
		if (patch.blocks !== undefined) this.assertBlocks(patch.blocks);
		const updated: ChatbotFlow = {
			...flow,
			name: patch.name ?? flow.name,
			blocks: patch.blocks ?? flow.blocks,
			fallbackReply: patch.fallbackReply ?? flow.fallbackReply,
			active: patch.active ?? flow.active,
			updatedAt: Date.now(),
		};
		this.store.updateChatbotFlow(updated);
		this.audit(
			tenantId,
			options,
			"social.chatbot-flow-updated",
			updated.id,
			{ active: updated.active },
		);
		return updated;
	}

	deleteChatbotFlow(
		tenantId: string,
		flowId: string,
		options: CallOptions = {},
	): ChatbotFlow {
		// Soft delete: evaluations keep resolving the flow by id.
		return this.updateChatbotFlow(
			tenantId,
			flowId,
			{ active: false },
			options,
		);
	}

	/**
	 * Evaluates one inbound text against a flow (SLC-06): the first
	 * block with a matching keyword answers and the reply is appended
	 * to the conversation as a chatbot message; no match means a human
	 * handoff — the conversation is flagged `pending` and the fallback
	 * reply (when configured) is sent so the customer is not left
	 * hanging.
	 */
	evaluateChatbotFlow(
		tenantId: string,
		flowId: string,
		input: { text: string; conversationId?: string },
		options: CallOptions = {},
	): ChatbotEvaluation {
		const flow = this.getChatbotFlow(tenantId, flowId);
		const text = assertNonEmptyString(input.text, "text");
		const block = flow.blocks.find((candidate) =>
			candidate.keywords.some((keyword) => matchesSearch(keyword, text)),
		);
		const conversation = input.conversationId
			? this.getConversation(tenantId, input.conversationId)
			: undefined;
		if (block) {
			if (conversation) {
				this.appendOutbound(tenantId, conversation, {
					senderType: "chatbot",
					senderId: flow.id,
					text: block.reply,
				});
			}
			return {
				matched: true,
				blockId: block.id,
				reply: block.reply,
				handoffToHuman: false,
			};
		}
		if (conversation) {
			if (flow.fallbackReply) {
				this.appendOutbound(tenantId, conversation, {
					senderType: "chatbot",
					senderId: flow.id,
					text: flow.fallbackReply,
				});
			}
			this.store.updateConversation({
				...conversation,
				status: "pending",
				updatedAt: Date.now(),
			});
		}
		return {
			matched: false,
			reply: flow.fallbackReply,
			handoffToHuman: true,
		};
	}

	// ── Livestream selling (SLC-07) ─────────────────────────────────────

	createLiveSession(
		tenantId: string,
		input: { channelId: string; title: string; scheduledAt: number },
		options: CallOptions = {},
	): LiveSession {
		const channel = this.getChannel(tenantId, input.channelId);
		const title = assertNonEmptyString(input.title, "title");
		const now = Date.now();
		const session: LiveSession = {
			id: randomUUID(),
			tenantId: channel.tenantId,
			channelId: channel.id,
			title,
			scheduledAt: input.scheduledAt,
			status: "scheduled",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertLiveSession(session);
		this.audit(
			tenantId,
			options,
			"social.live-session-created",
			session.id,
			{ title },
		);
		return session;
	}

	listLiveSessions(tenantId: string): LiveSession[] {
		return this.store.listLiveSessions(tenantId);
	}

	getLiveSession(tenantId: string, sessionId: string): LiveSession {
		const session = this.store.findLiveSession(tenantId, sessionId);
		if (!session) {
			throw new ApiError(
				"LIVE_SESSION_NOT_FOUND",
				"Live session not found",
				404,
			);
		}
		return session;
	}

	updateLiveSession(
		tenantId: string,
		sessionId: string,
		patch: {
			title?: string;
			scheduledAt?: number;
			status?: LiveSession["status"];
		},
		options: CallOptions = {},
	): LiveSession {
		const session = this.getLiveSession(tenantId, sessionId);
		const updated: LiveSession = {
			...session,
			title: patch.title ?? session.title,
			scheduledAt: patch.scheduledAt ?? session.scheduledAt,
			status: patch.status ?? session.status,
			updatedAt: Date.now(),
		};
		this.store.updateLiveSession(updated);
		this.audit(
			tenantId,
			options,
			"social.live-session-updated",
			updated.id,
			{ status: updated.status },
		);
		return updated;
	}

	deleteLiveSession(
		tenantId: string,
		sessionId: string,
		options: CallOptions = {},
	): LiveSession {
		// Soft delete: the session ends; its comments and drafts remain.
		return this.updateLiveSession(
			tenantId,
			sessionId,
			{ status: "ended" },
			options,
		);
	}

	addCommentRule(
		tenantId: string,
		sessionId: string,
		input: { pattern: string; sku: string; quantity?: number },
		options: CallOptions = {},
	): CommentRule {
		const session = this.getLiveSession(tenantId, sessionId);
		const rule: CommentRule = {
			id: randomUUID(),
			tenantId: session.tenantId,
			liveSessionId: session.id,
			pattern: assertNonEmptyString(input.pattern, "pattern"),
			sku: assertNonEmptyString(input.sku, "sku"),
			quantity: input.quantity ?? 1,
			active: true,
			createdAt: Date.now(),
		};
		this.store.insertCommentRule(rule);
		this.audit(tenantId, options, "social.comment-rule-created", rule.id, {
			pattern: rule.pattern,
			sku: rule.sku,
		});
		return rule;
	}

	listCommentRules(tenantId: string, sessionId: string): CommentRule[] {
		this.getLiveSession(tenantId, sessionId);
		return this.store.listCommentRules(tenantId, sessionId);
	}

	/**
	 * Simulates (or replays) one livestream comment against the
	 * session's syntax rules — the same code path the webhook ingress
	 * takes for live comments. A matching comment opens a draft order;
	 * a comment carrying a phone number is stored masked + hidden.
	 */
	simulateLiveComment(
		tenantId: string,
		sessionId: string,
		input: {
			externalCustomerId: string;
			customerName?: string;
			text: string;
			externalMessageId?: string;
		},
		options: CallOptions = {},
	): {
		conversation: Conversation;
		message: Message;
		matched: boolean;
		draftOrder?: DraftOrder;
	} {
		const session = this.getLiveSession(tenantId, sessionId);
		const channel = this.getChannel(tenantId, session.channelId);
		const { conversation, message } = this.recordInbound(
			tenantId,
			channel,
			{
				source: "livestream",
				externalCustomerId: input.externalCustomerId,
				customerName: input.customerName,
				text: input.text,
				externalMessageId: input.externalMessageId,
				liveSessionId: session.id,
			},
			options,
		);
		const draftOrder = this.applyCommentRules(
			tenantId,
			session.id,
			conversation,
			input.text,
			input.externalMessageId ?? message.id,
			options,
		);
		return {
			conversation,
			message,
			matched: draftOrder !== undefined,
			draftOrder,
		};
	}

	// ── Care campaigns (SLC-08) ─────────────────────────────────────────

	createCareCampaign(
		tenantId: string,
		input: {
			name: string;
			triggerStatus: CareTriggerStatus;
			template: string;
		},
		options: CallOptions = {},
	): CareCampaign {
		if (!CARE_STATUSES.includes(input.triggerStatus)) {
			throw new ApiError(
				"INVALID_TRIGGER_STATUS",
				`triggerStatus must be one of ${CARE_STATUSES.join(", ")}`,
				400,
			);
		}
		const now = Date.now();
		const campaign: CareCampaign = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name: assertNonEmptyString(input.name, "name", { maxLength: 255 }),
			triggerStatus: input.triggerStatus,
			template: assertNonEmptyString(input.template, "template"),
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCareCampaign(campaign);
		this.audit(
			tenantId,
			options,
			"social.care-campaign-created",
			campaign.id,
			{ triggerStatus: campaign.triggerStatus },
		);
		return campaign;
	}

	listCareCampaigns(tenantId: string): CareCampaign[] {
		return this.store.listCareCampaigns(tenantId);
	}

	listCareLogs(tenantId: string): CareMessageLog[] {
		return this.store.listCareLogs(tenantId);
	}

	// ── Internals ───────────────────────────────────────────────────────

	private recordInbound(
		tenantId: string,
		channel: ChannelConnection,
		input: {
			source: ConversationSource;
			externalCustomerId: string;
			customerName?: string;
			text: string;
			externalMessageId?: string;
			liveSessionId?: string;
			occurredAt?: number;
		},
		options: CallOptions,
	): { conversation: Conversation; message: Message } {
		const externalCustomerId = assertNonEmptyString(
			input.externalCustomerId,
			"externalCustomerId",
		);
		const rawText = assertNonEmptyString(input.text, "text");
		const isPublic = input.source !== "chat";
		const masked = isPublic
			? maskPhones(rawText)
			: { text: rawText, found: false };
		const phone = extractPhone(rawText);
		const now = input.occurredAt ?? Date.now();
		let conversation = this.store.findConversationByExternalCustomer(
			tenantId,
			channel.id,
			externalCustomerId,
			input.source,
		);
		if (!conversation) {
			conversation = {
				id: randomUUID(),
				tenantId: channel.tenantId,
				channelId: channel.id,
				channelType: channel.channelType,
				source: input.source,
				externalCustomerId,
				customerName: input.customerName,
				phone,
				labels: [],
				status: "open",
				liveSessionId: input.liveSessionId,
				firstMessageAt: now,
				slaResponseMinutes: getNumberSetting(tenantId, "social.slaResponseMinutes", 60),
				unreadCount: 0,
				lastMessageAt: now,
				createdAt: now,
				updatedAt: now,
			};
			this.store.insertConversation(conversation);
		}
		const message: Message = {
			id: randomUUID(),
			tenantId: conversation.tenantId,
			conversationId: conversation.id,
			direction: "inbound",
			senderType: "customer",
			text: masked.text,
			phoneMasked: masked.found,
			hidden: masked.found,
			externalMessageId: input.externalMessageId,
			createdAt: now,
		};
		this.store.insertMessage(message);
		const updated: Conversation = {
			...conversation,
			customerName: input.customerName ?? conversation.customerName,
			phone: conversation.phone ?? phone,
			unreadCount: conversation.unreadCount + 1,
			lastMessageAt: now,
			updatedAt: now,
		};
		this.store.updateConversation(updated);
		this.audit(tenantId, options, "social.message-received", updated.id, {
			messageId: message.id,
			source: input.source,
		});
		return { conversation: updated, message };
	}

	private applyCommentRules(
		tenantId: string,
		sessionId: string,
		conversation: Conversation,
		rawText: string,
		sourceMessageId: string,
		options: CallOptions,
	): DraftOrder | undefined {
		const rule = this.store
			.listCommentRules(tenantId, sessionId)
			.find(
				(candidate) =>
					candidate.active && matchesSearch(candidate.pattern, rawText),
			);
		if (!rule) return undefined;
		return this.createDraftOrder(
			tenantId,
			conversation.id,
			{
				lines: [{ sku: rule.sku, quantity: rule.quantity }],
				sourceMessageId,
			},
			options,
		);
	}

	private appendOutbound(
		tenantId: string,
		conversation: Conversation,
		input: {
			senderType: Message["senderType"];
			senderId?: string;
			text: string;
		},
	): Message {
		const now = Date.now();
		const message: Message = {
			id: randomUUID(),
			tenantId: conversation.tenantId,
			conversationId: conversation.id,
			direction: "outbound",
			senderType: input.senderType,
			senderId: input.senderId,
			text: input.text,
			phoneMasked: false,
			hidden: false,
			createdAt: now,
		};
		this.store.insertMessage(message);
		this.store.updateConversation({
			...conversation,
			firstResponseAt: conversation.firstResponseAt ?? now,
			lastMessageAt: now,
			updatedAt: now,
		});
		return message;
	}

	private careForOrder(
		tenantId: string,
		input: {
			orderId: string;
			customerId?: string;
			status: CareTriggerStatus;
			correlationId?: string;
		},
	): void {
		const campaigns = this.store
			.listCareCampaigns(tenantId)
			.filter((c) => c.active && c.triggerStatus === input.status);
		if (campaigns.length === 0) return;
		const conversation = input.customerId
			? this.store
					.listConversations(tenantId)
					.filter((c) => c.customerId === input.customerId)
					.sort((a, b) => b.lastMessageAt - a.lastMessageAt)[0]
			: undefined;
		for (const campaign of campaigns) {
			if (
				this.store.hasCareLog(
					tenantId,
					campaign.id,
					input.orderId,
					input.status,
				)
			)
				continue;
			const text = campaign.template.replaceAll(
				"{orderId}",
				input.orderId,
			);
			const log: CareMessageLog = {
				id: randomUUID(),
				tenantId: tenantId.trim().toLowerCase(),
				campaignId: campaign.id,
				orderId: input.orderId,
				triggerStatus: input.status,
				conversationId: conversation?.id,
				text,
				sentAt: Date.now(),
			};
			this.store.insertCareLog(log);
			if (conversation) {
				this.appendOutbound(tenantId, conversation, {
					senderType: "system",
					text,
				});
			}
			this.audit(
				tenantId,
				{ correlationId: input.correlationId },
				"social.care-message-sent",
				campaign.id,
				{ orderId: input.orderId, status: input.status },
			);
		}
	}

	private leastLoaded(tenantId: string, pool: AssignmentCandidate[]): string {
		const counts = new Map<string, number>();
		for (const assignment of this.store.listAssignments(tenantId)) {
			counts.set(
				assignment.assigneeId,
				(counts.get(assignment.assigneeId) ?? 0) + 1,
			);
		}
		let best = pool[0];
		for (const candidate of pool) {
			if (
				best === undefined ||
				(counts.get(candidate.agentId) ?? 0) <
					(counts.get(best.agentId) ?? 0)
			) {
				best = candidate;
			}
		}
		if (best === undefined) {
			throw new ApiError(
				"ASSIGNMENT_POOL_EMPTY",
				"No assignment candidates match the requested mode",
				400,
			);
		}
		return best.agentId;
	}

	private assertBlocks(blocks: ChatbotBlock[]): void {
		if (!Array.isArray(blocks) || blocks.length === 0) {
			throw new ApiError(
				"CHATBOT_BLOCKS_REQUIRED",
				"A chatbot flow needs at least one keyword block",
				400,
			);
		}
		for (const block of blocks) {
			assertNonEmptyString(block.id, "block.id");
			if (!Array.isArray(block.keywords) || block.keywords.length === 0) {
				throw new ApiError(
					"CHATBOT_KEYWORDS_REQUIRED",
					"Every chatbot block needs at least one keyword",
					400,
				);
			}
			assertNonEmptyString(block.reply, "block.reply");
		}
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "social-live-commerce",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
