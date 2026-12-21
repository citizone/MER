import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { AutomationApiService } from "../../application/automation-api.service";
import type { AutomationEventInput } from "../../application/automation-api.service";
import type { RuleAction, RuleCondition } from "../../domain/automation-api";
import { Up26AutomationService } from "../../application/up26-automation.service";
import { AUTOMATION_API_PERMISSION } from "./permission";

/**
 * Automation & API API (AUT): tenant API keys, webhook subscriptions
 * and their delivery ledger, and event-driven automation rules with
 * their execution log.
 */
@Controller({ path: "orgs/:orgId/automation", version: "1" })
export class AutomationApiController {
	constructor(
		@Inject(AutomationApiService)
		private readonly automation: AutomationApiService,
		@Inject(Up26AutomationService)
		private readonly up26: Up26AutomationService,
	) {}

	@Post("api-keys")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async createApiKey(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			scopes?: string[];
			rateLimitPerMinute?: number;
			actorId?: string;
		},
	) {
		return {
			data: this.automation.createApiKey(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("api-keys")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async listApiKeys(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.automation.listApiKeys(orgId, { page, pageSize }),
		};
	}

	// Verify stamps the key's lastUsedAt, so it is a write: manage.
	@Post("api-keys/verify")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async verifyApiKey(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { apiKey: string },
	) {
		return { data: this.automation.verifyApiKey(orgId, body?.apiKey) };
	}

	@Post("api-keys/:keyId/revoke")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async revokeApiKey(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("keyId", new ParseUUIDPipe()) keyId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.automation.revokeApiKey(orgId, keyId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("webhooks")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async createSubscription(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			url: string;
			eventTypes: string[];
			secret: string;
			actorId?: string;
		},
	) {
		return {
			data: this.automation.createSubscription(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("webhooks")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async listSubscriptions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.automation.listSubscriptions(orgId, { page, pageSize }),
		};
	}

	@Get("webhooks/:subscriptionId")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async getSubscription(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("subscriptionId", new ParseUUIDPipe()) subscriptionId: string,
	) {
		return { data: this.automation.getSubscription(orgId, subscriptionId) };
	}

	@Post("webhooks/:subscriptionId/pause")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async pauseSubscription(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("subscriptionId", new ParseUUIDPipe()) subscriptionId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.automation.pauseSubscription(orgId, subscriptionId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("webhooks/:subscriptionId/resume")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async resumeSubscription(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("subscriptionId", new ParseUUIDPipe()) subscriptionId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.automation.resumeSubscription(orgId, subscriptionId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("webhook-deliveries")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async listDeliveries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("subscriptionId") subscriptionId?: string,
		@Query("eventType") eventType?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.automation.listDeliveries(
				orgId,
				{ subscriptionId, eventType },
				{ page, pageSize },
			),
		};
	}

	@Post("events/handle")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async handleEvent(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: AutomationEventInput & { actorId?: string },
	) {
		return {
			data: this.automation.handleEvent(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("rules")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async createRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			triggerEventType: string;
			condition?: RuleCondition;
			action: RuleAction;
			actorId?: string;
		},
	) {
		return {
			data: this.automation.createRule(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("rules")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async listRules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: this.automation.listRules(orgId, { page, pageSize }) };
	}

	@Get("rules/:ruleId")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async getRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
	) {
		return { data: this.automation.getRule(orgId, ruleId) };
	}

	@Post("rules/:ruleId/pause")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async pauseRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.automation.pauseRule(orgId, ruleId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("rules/:ruleId/resume")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async resumeRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.automation.resumeRule(orgId, ruleId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("executions")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async listExecutions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("ruleId") ruleId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.automation.listExecutions(
				orgId,
				{ ruleId },
				{ page, pageSize },
			),
		};
	}

	// ── AUT-UP26: templates, partner subscriptions, dry-run ───────────

	@Get("templates")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async listTemplates() {
		return { data: this.up26.listTemplates() };
	}

	@Get("templates/:templateId")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async getTemplate(@Param("templateId") templateId: string) {
		return { data: this.up26.getTemplate(templateId) };
	}

	@Post("templates/:templateId/instantiate")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async instantiateTemplate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("templateId") templateId: string,
		@Body()
		body: Parameters<Up26AutomationService["instantiateTemplate"]>[2] & {
			actorId?: string;
		},
	) {
		return {
			data: this.up26.instantiateTemplate(orgId, templateId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("partner-events")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async partnerEventCatalog() {
		return { data: this.up26.partnerEventCatalog() };
	}

	@Post("partner-subscriptions")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.manage")
	async createPartnerSubscription(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: Parameters<
			Up26AutomationService["createPartnerSubscription"]
		>[1] & {
			actorId?: string;
		},
	) {
		return {
			data: this.up26.createPartnerSubscription(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("partner-subscriptions")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async listPartnerSubscriptions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.up26.listPartnerSubscriptions(orgId) };
	}

	@Post("rules/dry-run")
	@SetMetadata(AUTOMATION_API_PERMISSION, "automation-api.read")
	async dryRun(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Parameters<Up26AutomationService["dryRun"]>[1],
	) {
		return { data: this.up26.dryRun(orgId, (body ?? {}) as typeof body) };
	}
}
