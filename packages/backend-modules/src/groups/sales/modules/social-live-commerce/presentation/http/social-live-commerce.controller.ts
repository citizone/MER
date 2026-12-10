import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { SocialLiveCommerceService } from "../../application/social-live-commerce.service";
import type { AssignmentCandidate } from "../../application/social-live-commerce.service";
import type {
	AssignmentMode,
	CareTriggerStatus,
	ChannelConnectionStatus,
	ChatbotBlock,
	ConversationStatus,
	DraftOrder,
	DraftOrderLine,
	SocialChannelType,
} from "../../domain/social-live-commerce";
import { SOCIAL_LIVE_COMMERCE_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Social & Live Commerce API (SLC): channel connections and their
 * webhook ingress, the unified inbox (conversations, messages,
 * assignment, draft orders, support escalation), chatbot keyword
 * flows, livestream sessions with comment syntax rules, and
 * status-based care campaigns.
 */
@Controller({ path: "orgs/:orgId/social", version: "1" })
export class SocialLiveCommerceController {
	constructor(
		@Inject(SocialLiveCommerceService)
		private readonly social: SocialLiveCommerceService,
	) {}

	// ── Channel connections ─────────────────────────────────────────────

	@Post("channels")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async createChannel(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			channelType: SocialChannelType;
			externalId: string;
			name: string;
			webhookSecretRef?: string;
		} & ActorBody,
	) {
		return {
			data: this.social.createChannel(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("channels")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async listChannels(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.social.listChannels(orgId) };
	}

	@Get("channels/:channelId")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async getChannel(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channelId", new ParseUUIDPipe()) channelId: string,
	) {
		return { data: this.social.getChannel(orgId, channelId) };
	}

	@Patch("channels/:channelId")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async updateChannel(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channelId", new ParseUUIDPipe()) channelId: string,
		@Body()
		body: {
			name?: string;
			status?: ChannelConnectionStatus;
			webhookSecretRef?: string;
		} & ActorBody,
	) {
		return {
			data: this.social.updateChannel(orgId, channelId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("channels/:channelId")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async deleteChannel(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channelId", new ParseUUIDPipe()) channelId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.social.deleteChannel(orgId, channelId, {
				actorId: body?.actorId,
			}),
		};
	}

	/**
	 * Channel webhook ingress: one inbound message or public comment.
	 * Idempotent by the channel's event id — replays change nothing.
	 */
	@Post("webhooks/:channelId")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.webhook")
	async ingestWebhook(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channelId", new ParseUUIDPipe()) channelId: string,
		@Body()
		body: {
			eventId: string;
			kind: "message" | "comment";
			externalCustomerId: string;
			customerName?: string;
			text: string;
			liveSessionId?: string;
			occurredAt?: number;
		},
	) {
		return { data: this.social.ingestWebhook(orgId, channelId, body) };
	}

	// ── Conversations (unified inbox) ───────────────────────────────────

	@Get("conversations")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async listConversations(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("channelId") channelId?: string,
		@Query("status") status?: ConversationStatus,
		@Query("label") label?: string,
		@Query("unreadOnly") unreadOnly?: string,
		@Query("hasPhone") hasPhone?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.social.listConversations(
				orgId,
				{
					channelId,
					status,
					label,
					unreadOnly: unreadOnly === "true",
					hasPhone:
						hasPhone === undefined
							? undefined
							: hasPhone === "true",
				},
				{ page, pageSize },
			),
		};
	}

	@Get("conversations/:conversationId")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async getConversation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("conversationId", new ParseUUIDPipe()) conversationId: string,
	) {
		const conversation = this.social.getConversation(orgId, conversationId);
		return {
			data: {
				conversation,
				messages: this.social.listMessages(orgId, conversationId),
			},
		};
	}

	@Post("conversations/:conversationId/messages")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async postMessage(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("conversationId", new ParseUUIDPipe()) conversationId: string,
		@Body() body: { text: string } & ActorBody,
	) {
		return {
			data: this.social.postMessage(orgId, conversationId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("conversations/:conversationId/assign")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async assignConversation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("conversationId", new ParseUUIDPipe()) conversationId: string,
		@Body()
		body: {
			mode: AssignmentMode;
			assigneeId?: string;
			candidates?: AssignmentCandidate[];
			teamId?: string;
			shiftId?: string;
		} & ActorBody,
	) {
		return {
			data: this.social.assignConversation(orgId, conversationId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("conversations/:conversationId/resolve")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async resolveConversation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("conversationId", new ParseUUIDPipe()) conversationId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.social.resolveConversation(orgId, conversationId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("assignments/stats")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async getAssignmentStats(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.social.getAssignmentStats(orgId) };
	}

	@Post("conversations/:conversationId/draft-orders")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async createDraftOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("conversationId", new ParseUUIDPipe()) conversationId: string,
		@Body()
		body: {
			lines: DraftOrderLine[];
			phone?: string;
			address?: string;
			sourceMessageId?: string;
			assigneeId?: string;
		} & ActorBody,
	) {
		return {
			data: this.social.createDraftOrder(orgId, conversationId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("draft-orders")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async listDraftOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: DraftOrder["status"],
		@Query("conversationId") conversationId?: string,
	) {
		return {
			data: this.social.listDraftOrders(orgId, {
				status,
				conversationId,
			}),
		};
	}

	// SLC-UP26: confirm a draft into a real omnichannel order.
	@Post("draft-orders/:draftOrderId/confirm")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async confirmDraftOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("draftOrderId", new ParseUUIDPipe()) draftOrderId: string,
		@Body()
		body: {
			channelId: string;
			assigneeId?: string;
			customerId?: string;
			customerName?: string;
			unitPrices?: Record<string, number>;
		} & ActorBody,
	) {
		return {
			data: this.social.confirmDraftOrder(orgId, draftOrderId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("conversations/:conversationId/request-ticket")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async requestTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("conversationId", new ParseUUIDPipe()) conversationId: string,
		@Body()
		body: {
			subject: string;
			priority?: "low" | "normal" | "high" | "urgent";
			orderId?: string;
		} & ActorBody,
	) {
		return {
			data: this.social.requestTicket(orgId, conversationId, body, {
				actorId: body.actorId,
			}),
		};
	}

	// ── Chatbot flows ───────────────────────────────────────────────────

	@Post("chatbot-flows")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async createChatbotFlow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			channelId?: string;
			blocks: ChatbotBlock[];
			fallbackReply?: string;
		} & ActorBody,
	) {
		return {
			data: this.social.createChatbotFlow(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("chatbot-flows")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async listChatbotFlows(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.social.listChatbotFlows(orgId) };
	}

	@Patch("chatbot-flows/:flowId")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async updateChatbotFlow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("flowId", new ParseUUIDPipe()) flowId: string,
		@Body()
		body: {
			name?: string;
			blocks?: ChatbotBlock[];
			fallbackReply?: string;
			active?: boolean;
		} & ActorBody,
	) {
		return {
			data: this.social.updateChatbotFlow(orgId, flowId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("chatbot-flows/:flowId")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async deleteChatbotFlow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("flowId", new ParseUUIDPipe()) flowId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.social.deleteChatbotFlow(orgId, flowId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("chatbot-flows/:flowId/evaluate")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async evaluateChatbotFlow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("flowId", new ParseUUIDPipe()) flowId: string,
		@Body()
		body: { text: string; conversationId?: string } & ActorBody,
	) {
		return {
			data: this.social.evaluateChatbotFlow(orgId, flowId, body, {
				actorId: body.actorId,
			}),
		};
	}

	// ── Livestream sessions & comment rules ─────────────────────────────

	@Post("live-sessions")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async createLiveSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			channelId: string;
			title: string;
			scheduledAt: number;
		} & ActorBody,
	) {
		return {
			data: this.social.createLiveSession(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("live-sessions")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async listLiveSessions(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.social.listLiveSessions(orgId) };
	}

	@Patch("live-sessions/:sessionId")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async updateLiveSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Body()
		body: {
			title?: string;
			scheduledAt?: number;
			status?: "scheduled" | "live" | "ended";
		} & ActorBody,
	) {
		return {
			data: this.social.updateLiveSession(orgId, sessionId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("live-sessions/:sessionId")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async deleteLiveSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.social.deleteLiveSession(orgId, sessionId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("live-sessions/:sessionId/comment-rules")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async addCommentRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Body()
		body: { pattern: string; sku: string; quantity?: number } & ActorBody,
	) {
		return {
			data: this.social.addCommentRule(orgId, sessionId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("live-sessions/:sessionId/comment-rules")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async listCommentRules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
	) {
		return { data: this.social.listCommentRules(orgId, sessionId) };
	}

	@Post("live-sessions/:sessionId/comments/simulate")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async simulateLiveComment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Body()
		body: {
			externalCustomerId: string;
			customerName?: string;
			text: string;
			externalMessageId?: string;
		} & ActorBody,
	) {
		return {
			data: this.social.simulateLiveComment(orgId, sessionId, body, {
				actorId: body.actorId,
			}),
		};
	}

	// ── Care campaigns ──────────────────────────────────────────────────

	@Post("care-campaigns")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.manage")
	async createCareCampaign(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			triggerStatus: CareTriggerStatus;
			template: string;
		} & ActorBody,
	) {
		return {
			data: this.social.createCareCampaign(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("care-campaigns")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async listCareCampaigns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.social.listCareCampaigns(orgId) };
	}

	@Get("care-campaigns/logs")
	@SetMetadata(SOCIAL_LIVE_COMMERCE_PERMISSION, "social.read")
	async listCareLogs(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.social.listCareLogs(orgId) };
	}
}
