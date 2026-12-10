import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import type { OcrDocumentPayload } from "../../../ai-copilot/application/ocr-adapter";
import type {
	BankStatementLineInput,
	OfflineTransactionInput,
	OwnerMetric,
} from "../../domain/commerce";
import { GrowthCommerceService } from "../../application/growth-commerce.service";
import { GROWTH_AI_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
	role?: string;
}

/**
 * Growth AI commerce API (GRW-04..08, GRW-10..14): document intake
 * drafts on the ai-copilot extraction foundation, smart-pricing
 * simulation with the loss guard, offline POS sync with dedupe +
 * conflict queue, transfer/route optimisation, bank reconciliation
 * + tax checks, the partner marketplace with scoped API keys,
 * anonymised benchmarks, owner-app KPI/alert support, social
 * content with a human publish gate, and embedded payments over the
 * provider seam. Everything that changes business data drafts a
 * pending action in the core controller's queue first.
 */
@Controller({ path: "orgs/:orgId/growth-ai", version: "1" })
export class GrowthCommerceController {
	constructor(
		@Inject(GrowthCommerceService)
		private readonly commerce: GrowthCommerceService,
	) {}

	// ── GRW-04: documents ───────────────────────────────────────────────

	@Post("documents/intake")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async intakeDocument(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			document: OcrDocumentPayload;
			warehouseId?: string;
		} & ActorBody,
	) {
		return {
			data: this.commerce.intakeDocument(
				orgId,
				{ document: body?.document, warehouseId: body?.warehouseId },
				{ actorId: body?.actorId },
			),
		};
	}

	@Get("documents/drafts")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listDocumentDrafts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.commerce.listDocumentDrafts(orgId, { page, pageSize }),
		};
	}

	@Get("documents/drafts/:draftId")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async getDocumentDraft(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("draftId", new ParseUUIDPipe()) draftId: string,
	) {
		return { data: this.commerce.getDocumentDraft(orgId, draftId) };
	}

	// ── GRW-05: pricing ─────────────────────────────────────────────────

	@Post("pricing/simulate")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async simulatePricing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			sku: string;
			currentPrice: number;
			costPrice: number;
			candidatePrice?: number;
			discountPercent?: number;
			elasticity?: number;
			monthlyVolume?: number;
		} & ActorBody,
	) {
		return {
			data: this.commerce.simulatePricing(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("pricing/recommendations")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async recommendPricing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			sku: string;
			costPrice: number;
			currentPrice: number;
			targetMarginPct: number;
			elasticity?: number;
			monthlyVolume?: number;
		} & ActorBody,
	) {
		return {
			data: this.commerce.recommendPricing(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("pricing/auto")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async autoPricingRecommendation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			sku: string;
			currentPrice: number;
			costPrice: number;
			availableStock?: number;
			monthlyVolume?: number;
			elasticity?: number;
		} & ActorBody,
	) {
		return {
			data: this.commerce.autoPricingRecommendation(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── GRW-06: offline sync ────────────────────────────────────────────

	@Post("offline/batches")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async syncOfflineBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			deviceId: string;
			transactions: OfflineTransactionInput[];
		} & ActorBody,
	) {
		return {
			data: this.commerce.syncOfflineBatch(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("offline/batches")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listOfflineBatches(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.commerce.listOfflineBatches(orgId, { page, pageSize }),
		};
	}

	@Get("offline/conflicts")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listOfflineConflicts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
	) {
		return { data: this.commerce.listOfflineConflicts(orgId, { status }) };
	}

	@Post("offline/conflicts/:conflictId/resolve")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.approve")
	async resolveOfflineConflict(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("conflictId", new ParseUUIDPipe()) conflictId: string,
		@Body() body: { resolution: "accept" | "discard" } & ActorBody,
	) {
		return {
			data: this.commerce.resolveOfflineConflict(
				orgId,
				conflictId,
				(body ?? {}) as typeof body,
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	// ── GRW-07: transfers + routes ──────────────────────────────────────

	@Post("transfers/recommendations")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async recommendTransfers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			windowDays?: number;
			surplusCoverDays?: number;
			transferCostPerUnit?: number;
		} & ActorBody = {},
	) {
		return {
			data: this.commerce.recommendTransfers(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("delivery/route-plan")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async planRoute(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			depotZone: string;
			stops: { id: string; zone: string; weight?: number }[];
			zoneDistances: {
				from: string;
				to: string;
				km: number;
				minutes: number;
			}[];
			vehicleCapacity?: number;
			costPerKm?: number;
		} & ActorBody,
	) {
		return {
			data: this.commerce.planRoute(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── GRW-08: reconciliation + tax ────────────────────────────────────

	@Post("reconciliation/run")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async runReconciliation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { statementLines: BankStatementLineInput[] } & ActorBody,
	) {
		return {
			data: this.commerce.runReconciliation(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("reconciliation/runs")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listReconciliationRuns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.commerce.listReconciliationRuns(orgId) };
	}

	@Post("tax/checks")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async checkTaxInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			invoiceNumber: string;
			supplierTaxCode: string;
			supplierName?: string;
			totalAmount: number;
			vatAmount: number;
			vatRate: number;
		} & ActorBody,
	) {
		return {
			data: this.commerce.checkTaxInvoice(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("tax/alerts")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listTaxAlerts(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.commerce.listTaxAlerts(orgId) };
	}

	// ── GRW-10: partner marketplace ─────────────────────────────────────

	@Post("partners/apps")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async registerPartnerApp(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			description?: string;
			webhookUrl?: string;
			scopes: string[];
		} & ActorBody,
	) {
		return {
			data: this.commerce.registerPartnerApp(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("partners/apps")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listPartnerApps(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.commerce.listPartnerApps(orgId) };
	}

	@Post("partners/apps/:appId/review")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.approve")
	async reviewPartnerApp(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("appId", new ParseUUIDPipe()) appId: string,
		@Body() body: { decision: "approve" | "reject" } & ActorBody,
	) {
		return {
			data: this.commerce.reviewPartnerApp(orgId, appId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("partners/apps/:appId/keys")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async issuePartnerKey(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("appId", new ParseUUIDPipe()) appId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.commerce.issuePartnerKey(orgId, appId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("partners/apps/:appId/revoke")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.approve")
	async revokePartnerApp(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("appId", new ParseUUIDPipe()) appId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.commerce.revokePartnerApp(orgId, appId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("partners/access-check")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async checkPartnerAccess(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { apiKey: string; scope: string },
	) {
		return { data: this.commerce.checkPartnerAccess(orgId, (body ?? {}) as typeof body) };
	}

	@Get("partners/access-log")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listPartnerAccessLogs(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.commerce.listPartnerAccessLogs(orgId) };
	}

	// ── GRW-11: benchmarks ──────────────────────────────────────────────

	@Post("benchmarks/opt-in")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async optInBenchmark(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { industry: string; sizeBand: string } & ActorBody,
	) {
		return {
			data: this.commerce.optInBenchmark(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("benchmarks/opt-in")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async optOutBenchmark(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.commerce.optOutBenchmark(orgId) };
	}

	@Post("benchmarks/snapshots")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async submitBenchmarkSnapshot(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			period: string;
			revenue: number;
			grossMarginPct: number;
			inventoryTurnover: number;
		},
	) {
		return { data: this.commerce.submitBenchmarkSnapshot(orgId, (body ?? {}) as typeof body) };
	}

	@Get("benchmarks/report")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async benchmarkReport(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("period") period?: string,
	) {
		return {
			data: this.commerce.benchmarkReport(
				orgId,
				period ?? new Date().toISOString().slice(0, 7),
			),
		};
	}

	// ── GRW-12: owner app support ───────────────────────────────────────

	@Get("owner/overview")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async ownerOverview(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.commerce.ownerOverview(orgId) };
	}

	@Post("owner/alert-rules")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async createOwnerAlertRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			metric: OwnerMetric;
			threshold: number;
			direction: "above" | "below";
		} & ActorBody,
	) {
		return {
			data: this.commerce.createOwnerAlertRule(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("owner/alert-rules")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listOwnerAlertRules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.commerce.listOwnerAlertRules(orgId) };
	}

	@Delete("owner/alert-rules/:ruleId")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async deleteOwnerAlertRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
	) {
		return { data: this.commerce.deleteOwnerAlertRule(orgId, ruleId) };
	}

	@Post("owner/alerts/evaluate")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async evaluateOwnerAlerts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.commerce.evaluateOwnerAlerts(orgId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("owner/alerts")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listOwnerAlerts(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.commerce.listOwnerAlerts(orgId) };
	}

	// ── GRW-13: social commerce ─────────────────────────────────────────

	@Post("social/listings")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async createSocialListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			sessionId: string;
			channel: string;
			sku: string;
			title: string;
		} & ActorBody,
	) {
		return {
			data: this.commerce.createSocialListing(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("social/listings/:listingId/variants")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async draftSocialVariants(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listingId", new ParseUUIDPipe()) listingId: string,
		@Body() body: { count?: number } & ActorBody = {},
	) {
		return {
			data: this.commerce.draftSocialVariants(
				orgId,
				listingId,
				{ count: body?.count },
				{ actorId: body?.actorId },
			),
		};
	}

	@Post("social/variants/:variantId/approve")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.approve")
	async approveSocialVariant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("variantId", new ParseUUIDPipe()) variantId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.commerce.approveSocialVariant(orgId, variantId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("social/variants/:variantId/publish")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async publishSocialVariant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("variantId", new ParseUUIDPipe()) variantId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.commerce.publishSocialVariant(orgId, variantId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("social/attributions")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async recordSocialAttribution(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { listingId: string; orderId: string; amount: number },
	) {
		return {
			data: this.commerce.recordSocialAttribution(orgId, (body ?? {}) as typeof body),
		};
	}

	@Get("social/performance")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async socialPerformance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.commerce.socialPerformance(orgId) };
	}

	// ── GRW-14: payments ────────────────────────────────────────────────

	@Post("payments/qr")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async createPaymentQr(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { orderId: string; amount: number } & ActorBody &
			Record<string, unknown>,
	) {
		return {
			data: this.commerce.createPaymentQr(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("payments/installments/quote")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async quoteInstallment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { amount: number; months: number },
	) {
		return { data: this.commerce.quoteInstallment(orgId, (body ?? {}) as typeof body) };
	}

	@Post("payments/reconcile")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.manage")
	async reconcilePayments(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			statement: { reference: string; amount: number; status?: string }[];
		} & ActorBody &
			Record<string, unknown>,
	) {
		return {
			data: this.commerce.reconcilePayments(orgId, (body ?? {}) as typeof body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("payments")
	@SetMetadata(GROWTH_AI_PERMISSION, "growth-ai.read")
	async listPaymentIntents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.commerce.listPaymentIntents(orgId, { page, pageSize }),
		};
	}
}
