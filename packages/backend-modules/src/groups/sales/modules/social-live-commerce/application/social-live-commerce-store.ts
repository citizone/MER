import type {
	CareCampaign,
	CareMessageLog,
	ChannelConnection,
	ChatbotFlow,
	CommentRule,
	Conversation,
	ConversationAssignment,
	DraftOrder,
	LiveSession,
	Message,
} from "../domain/social-live-commerce";

/**
 * Storage contract for the social-live-commerce module. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour.
 */
export interface SocialLiveCommerceStore {
	insertChannel(channel: ChannelConnection): void;
	updateChannel(channel: ChannelConnection): void;
	listChannels(tenantId: string): ChannelConnection[];
	findChannel(
		tenantId: string,
		channelId: string,
	): ChannelConnection | undefined;
	findChannelByExternal(
		tenantId: string,
		channelType: string,
		externalId: string,
	): ChannelConnection | undefined;
	insertConversation(conversation: Conversation): void;
	updateConversation(conversation: Conversation): void;
	listConversations(tenantId: string): Conversation[];
	findConversation(
		tenantId: string,
		conversationId: string,
	): Conversation | undefined;
	findConversationByExternalCustomer(
		tenantId: string,
		channelId: string,
		externalCustomerId: string,
		source: string,
	): Conversation | undefined;
	insertMessage(message: Message): void;
	listMessages(tenantId: string, conversationId: string): Message[];
	/** True when this channel event was already ingested (SLC-02 dedupe). */
	hasChannelEvent(
		tenantId: string,
		channelId: string,
		externalEventId: string,
	): boolean;
	markChannelEvent(
		tenantId: string,
		channelId: string,
		externalEventId: string,
	): void;
	insertAssignment(assignment: ConversationAssignment): void;
	listAssignments(tenantId: string): ConversationAssignment[];
	/** Per-channel round-robin cursor (index of the last agent used). */
	getRoundRobinCursor(tenantId: string, channelId: string): number;
	setRoundRobinCursor(
		tenantId: string,
		channelId: string,
		cursor: number,
	): void;
	insertChatbotFlow(flow: ChatbotFlow): void;
	updateChatbotFlow(flow: ChatbotFlow): void;
	listChatbotFlows(tenantId: string): ChatbotFlow[];
	findChatbotFlow(tenantId: string, flowId: string): ChatbotFlow | undefined;
	insertLiveSession(session: LiveSession): void;
	updateLiveSession(session: LiveSession): void;
	listLiveSessions(tenantId: string): LiveSession[];
	findLiveSession(
		tenantId: string,
		sessionId: string,
	): LiveSession | undefined;
	insertCommentRule(rule: CommentRule): void;
	listCommentRules(tenantId: string, liveSessionId: string): CommentRule[];
	insertDraftOrder(order: DraftOrder): void;
	updateDraftOrder(order: DraftOrder): void;
	listDraftOrders(tenantId: string): DraftOrder[];
	findDraftOrder(
		tenantId: string,
		draftOrderId: string,
	): DraftOrder | undefined;
	findDraftOrderBySourceMessage(
		tenantId: string,
		sourceMessageId: string,
	): DraftOrder | undefined;
	insertCareCampaign(campaign: CareCampaign): void;
	updateCareCampaign(campaign: CareCampaign): void;
	listCareCampaigns(tenantId: string): CareCampaign[];
	insertCareLog(log: CareMessageLog): void;
	listCareLogs(tenantId: string): CareMessageLog[];
	hasCareLog(
		tenantId: string,
		campaignId: string,
		orderId: string,
		triggerStatus: string,
	): boolean;
	/** Remembers which order a shipment belongs to (care-message join). */
	linkShipmentOrder(
		tenantId: string,
		shipmentId: string,
		orderId: string,
	): void;
	findOrderByShipment(
		tenantId: string,
		shipmentId: string,
	): string | undefined;
	/** Next per-tenant draft-order sequence (1-based). */
	nextDraftOrderSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory SocialLiveCommerceStore keyed by tenant. */
export class InMemorySocialLiveCommerceStore implements SocialLiveCommerceStore {
	private readonly channels = new Map<string, ChannelConnection[]>();
	private readonly conversations = new Map<string, Conversation[]>();
	private readonly messages = new Map<string, Message[]>();
	private readonly channelEvents = new Set<string>();
	private readonly assignments = new Map<string, ConversationAssignment[]>();
	private readonly cursors = new Map<string, number>();
	private readonly chatbotFlows = new Map<string, ChatbotFlow[]>();
	private readonly liveSessions = new Map<string, LiveSession[]>();
	private readonly commentRules = new Map<string, CommentRule[]>();
	private readonly draftOrders = new Map<string, DraftOrder[]>();
	private readonly careCampaigns = new Map<string, CareCampaign[]>();
	private readonly careLogs = new Map<string, CareMessageLog[]>();
	private readonly shipmentOrders = new Map<string, string>();
	private readonly sequences = new Map<string, number>();

	private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
		const key = tenantKey(tenantId);
		const list = map.get(key) ?? [];
		list.push(row);
		map.set(key, list);
	}

	private replace<T extends { id: string }>(
		map: Map<string, T[]>,
		tenantId: string,
		row: T,
	): void {
		const list = map.get(tenantKey(tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
	}

	private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
		return [...(map.get(tenantKey(tenantId)) ?? [])];
	}

	insertChannel(channel: ChannelConnection): void {
		this.push(this.channels, channel.tenantId, channel);
	}
	updateChannel(channel: ChannelConnection): void {
		this.replace(this.channels, channel.tenantId, channel);
	}
	listChannels(tenantId: string): ChannelConnection[] {
		return this.all(this.channels, tenantId);
	}
	findChannel(
		tenantId: string,
		channelId: string,
	): ChannelConnection | undefined {
		return this.listChannels(tenantId).find((c) => c.id === channelId);
	}
	findChannelByExternal(
		tenantId: string,
		channelType: string,
		externalId: string,
	): ChannelConnection | undefined {
		return this.listChannels(tenantId).find(
			(c) => c.channelType === channelType && c.externalId === externalId,
		);
	}

	insertConversation(conversation: Conversation): void {
		this.push(this.conversations, conversation.tenantId, conversation);
	}
	updateConversation(conversation: Conversation): void {
		this.replace(this.conversations, conversation.tenantId, conversation);
	}
	listConversations(tenantId: string): Conversation[] {
		return this.all(this.conversations, tenantId);
	}
	findConversation(
		tenantId: string,
		conversationId: string,
	): Conversation | undefined {
		return this.listConversations(tenantId).find(
			(c) => c.id === conversationId,
		);
	}
	findConversationByExternalCustomer(
		tenantId: string,
		channelId: string,
		externalCustomerId: string,
		source: string,
	): Conversation | undefined {
		return this.listConversations(tenantId).find(
			(c) =>
				c.channelId === channelId &&
				c.externalCustomerId === externalCustomerId &&
				c.source === source,
		);
	}

	insertMessage(message: Message): void {
		this.push(this.messages, message.tenantId, message);
	}
	listMessages(tenantId: string, conversationId: string): Message[] {
		return this.all(this.messages, tenantId)
			.filter((m) => m.conversationId === conversationId)
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	hasChannelEvent(
		tenantId: string,
		channelId: string,
		externalEventId: string,
	): boolean {
		return this.channelEvents.has(
			`${tenantKey(tenantId)}:${channelId}:${externalEventId}`,
		);
	}
	markChannelEvent(
		tenantId: string,
		channelId: string,
		externalEventId: string,
	): void {
		this.channelEvents.add(
			`${tenantKey(tenantId)}:${channelId}:${externalEventId}`,
		);
	}

	insertAssignment(assignment: ConversationAssignment): void {
		this.push(this.assignments, assignment.tenantId, assignment);
	}
	listAssignments(tenantId: string): ConversationAssignment[] {
		return this.all(this.assignments, tenantId);
	}
	getRoundRobinCursor(tenantId: string, channelId: string): number {
		return this.cursors.get(`${tenantKey(tenantId)}:${channelId}`) ?? -1;
	}
	setRoundRobinCursor(
		tenantId: string,
		channelId: string,
		cursor: number,
	): void {
		this.cursors.set(`${tenantKey(tenantId)}:${channelId}`, cursor);
	}

	insertChatbotFlow(flow: ChatbotFlow): void {
		this.push(this.chatbotFlows, flow.tenantId, flow);
	}
	updateChatbotFlow(flow: ChatbotFlow): void {
		this.replace(this.chatbotFlows, flow.tenantId, flow);
	}
	listChatbotFlows(tenantId: string): ChatbotFlow[] {
		return this.all(this.chatbotFlows, tenantId);
	}
	findChatbotFlow(tenantId: string, flowId: string): ChatbotFlow | undefined {
		return this.listChatbotFlows(tenantId).find((f) => f.id === flowId);
	}

	insertLiveSession(session: LiveSession): void {
		this.push(this.liveSessions, session.tenantId, session);
	}
	updateLiveSession(session: LiveSession): void {
		this.replace(this.liveSessions, session.tenantId, session);
	}
	listLiveSessions(tenantId: string): LiveSession[] {
		return this.all(this.liveSessions, tenantId);
	}
	findLiveSession(
		tenantId: string,
		sessionId: string,
	): LiveSession | undefined {
		return this.listLiveSessions(tenantId).find((s) => s.id === sessionId);
	}

	insertCommentRule(rule: CommentRule): void {
		this.push(this.commentRules, rule.tenantId, rule);
	}
	listCommentRules(tenantId: string, liveSessionId: string): CommentRule[] {
		return this.all(this.commentRules, tenantId).filter(
			(r) => r.liveSessionId === liveSessionId,
		);
	}

	insertDraftOrder(order: DraftOrder): void {
		this.push(this.draftOrders, order.tenantId, order);
	}
	updateDraftOrder(order: DraftOrder): void {
		this.replace(this.draftOrders, order.tenantId, order);
	}
	listDraftOrders(tenantId: string): DraftOrder[] {
		return this.all(this.draftOrders, tenantId);
	}
	findDraftOrder(
		tenantId: string,
		draftOrderId: string,
	): DraftOrder | undefined {
		return this.listDraftOrders(tenantId).find(
			(o) => o.id === draftOrderId,
		);
	}
	findDraftOrderBySourceMessage(
		tenantId: string,
		sourceMessageId: string,
	): DraftOrder | undefined {
		return this.listDraftOrders(tenantId).find(
			(o) => o.sourceMessageId === sourceMessageId,
		);
	}

	insertCareCampaign(campaign: CareCampaign): void {
		this.push(this.careCampaigns, campaign.tenantId, campaign);
	}
	updateCareCampaign(campaign: CareCampaign): void {
		this.replace(this.careCampaigns, campaign.tenantId, campaign);
	}
	listCareCampaigns(tenantId: string): CareCampaign[] {
		return this.all(this.careCampaigns, tenantId);
	}

	insertCareLog(log: CareMessageLog): void {
		this.push(this.careLogs, log.tenantId, log);
	}
	listCareLogs(tenantId: string): CareMessageLog[] {
		return this.all(this.careLogs, tenantId);
	}
	hasCareLog(
		tenantId: string,
		campaignId: string,
		orderId: string,
		triggerStatus: string,
	): boolean {
		return this.listCareLogs(tenantId).some(
			(l) =>
				l.campaignId === campaignId &&
				l.orderId === orderId &&
				l.triggerStatus === triggerStatus,
		);
	}

	linkShipmentOrder(
		tenantId: string,
		shipmentId: string,
		orderId: string,
	): void {
		this.shipmentOrders.set(
			`${tenantKey(tenantId)}:${shipmentId}`,
			orderId,
		);
	}
	findOrderByShipment(
		tenantId: string,
		shipmentId: string,
	): string | undefined {
		return this.shipmentOrders.get(`${tenantKey(tenantId)}:${shipmentId}`);
	}

	nextDraftOrderSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.sequences.get(key) ?? 0) + 1;
		this.sequences.set(key, next);
		return next;
	}
}
