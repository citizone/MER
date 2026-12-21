import type {
	AiIncident,
	AiModelRegistration,
	AiUsageRecord,
	PendingAction,
	PromptTemplate,
	SeasonalEvent,
	TenantAiPolicy,
} from "../domain/growth-ai";
import type {
	DemandForecastRun,
	RoutePlan,
	TransferRecommendation,
} from "../domain/forecast";
import type {
	CustomerInsight,
	InboxMessage,
	SocialAttribution,
	SocialContentVariant,
	SocialListing,
} from "../domain/engagement";
import type {
	BenchmarkOptIn,
	BenchmarkSnapshot,
	GrowthDocumentDraft,
	OfflineConflict,
	OfflineSyncBatch,
	OwnerAlert,
	OwnerAlertRule,
	PartnerAccessLog,
	PartnerApiKey,
	PartnerApp,
	PaymentIntent,
	PaymentReconciliation,
	PricingSimulation,
	ReconciliationRun,
	TaxAlert,
} from "../domain/commerce";

/**
 * Storage contract for growth-ai. The module owns only its own
 * artefacts (AI registry, drafts, proposals, sync ledgers, partner
 * and benchmark data); business data stays with the owning modules
 * and is read through their services. The same interface is what a
 * persistent (PostgreSQL) implementation must honour — records are
 * only ever visible to their own tenant.
 */
export interface GrowthAiStore {
	// NC01 registry / prompts / usage
	insertModel(model: AiModelRegistration): void;
	updateModel(model: AiModelRegistration): void;
	listModels(tenantId: string): AiModelRegistration[];
	findModelByKey(
		tenantId: string,
		key: string,
	): AiModelRegistration | undefined;
	insertPrompt(prompt: PromptTemplate): void;
	listPrompts(tenantId: string): PromptTemplate[];
	insertUsage(record: AiUsageRecord): void;
	listUsage(tenantId: string): AiUsageRecord[];
	// NC02 actions
	insertAction(action: PendingAction): void;
	updateAction(action: PendingAction): void;
	listActions(tenantId: string): PendingAction[];
	findAction(tenantId: string, actionId: string): PendingAction | undefined;
	// NC03 policy / incidents
	getPolicy(tenantId: string): TenantAiPolicy | undefined;
	setPolicy(policy: TenantAiPolicy): void;
	insertIncident(incident: AiIncident): void;
	listIncidents(tenantId: string): AiIncident[];
	// GRW-01 seasonal events + forecasts
	insertSeasonalEvent(event: SeasonalEvent): void;
	listSeasonalEvents(tenantId: string): SeasonalEvent[];
	deleteSeasonalEvent(tenantId: string, eventId: string): boolean;
	insertForecastRun(run: DemandForecastRun): void;
	findForecastRun(
		tenantId: string,
		runId: string,
	): DemandForecastRun | undefined;
	listForecastRuns(tenantId: string): DemandForecastRun[];
	// GRW-03 inbox
	insertInboxMessage(message: InboxMessage): void;
	updateInboxMessage(message: InboxMessage): void;
	listInboxMessages(tenantId: string): InboxMessage[];
	findInboxMessage(
		tenantId: string,
		messageId: string,
	): InboxMessage | undefined;
	// GRW-09 insights
	replaceInsights(tenantId: string, insights: CustomerInsight[]): void;
	listInsights(tenantId: string): CustomerInsight[];
	// GRW-04 document drafts
	insertDocumentDraft(draft: GrowthDocumentDraft): void;
	updateDocumentDraft(draft: GrowthDocumentDraft): void;
	listDocumentDrafts(tenantId: string): GrowthDocumentDraft[];
	findDocumentDraft(
		tenantId: string,
		draftId: string,
	): GrowthDocumentDraft | undefined;
	// GRW-05 pricing
	insertSimulation(simulation: PricingSimulation): void;
	listSimulations(tenantId: string): PricingSimulation[];
	// GRW-06 offline sync
	insertOfflineBatch(batch: OfflineSyncBatch): void;
	listOfflineBatches(tenantId: string): OfflineSyncBatch[];
	hasSeenOfflineTx(tenantId: string, clientTxId: string): boolean;
	rememberOfflineTx(tenantId: string, clientTxId: string): void;
	insertOfflineConflict(conflict: OfflineConflict): void;
	updateOfflineConflict(conflict: OfflineConflict): void;
	listOfflineConflicts(tenantId: string): OfflineConflict[];
	findOfflineConflict(
		tenantId: string,
		conflictId: string,
	): OfflineConflict | undefined;
	// GRW-07 transfers + routes
	insertTransferRecommendation(rec: TransferRecommendation): void;
	updateTransferRecommendation(rec: TransferRecommendation): void;
	listTransferRecommendations(tenantId: string): TransferRecommendation[];
	insertRoutePlan(plan: RoutePlan): void;
	listRoutePlans(tenantId: string): RoutePlan[];
	// GRW-08 reconciliation + tax
	insertReconciliationRun(run: ReconciliationRun): void;
	listReconciliationRuns(tenantId: string): ReconciliationRun[];
	insertTaxAlert(alert: TaxAlert): void;
	listTaxAlerts(tenantId: string): TaxAlert[];
	// GRW-10 partners
	insertPartnerApp(app: PartnerApp): void;
	updatePartnerApp(app: PartnerApp): void;
	listPartnerApps(tenantId: string): PartnerApp[];
	findPartnerApp(tenantId: string, appId: string): PartnerApp | undefined;
	insertPartnerKey(key: PartnerApiKey): void;
	updatePartnerKey(key: PartnerApiKey): void;
	listPartnerKeys(tenantId: string): PartnerApiKey[];
	findPartnerKeyByHash(
		tenantId: string,
		keyHash: string,
	): PartnerApiKey | undefined;
	insertAccessLog(log: PartnerAccessLog): void;
	listAccessLogs(tenantId: string): PartnerAccessLog[];
	// GRW-11 benchmarks
	setBenchmarkOptIn(optIn: BenchmarkOptIn): void;
	getBenchmarkOptIn(tenantId: string): BenchmarkOptIn | undefined;
	deleteBenchmarkOptIn(tenantId: string): void;
	insertBenchmarkSnapshot(snapshot: BenchmarkSnapshot): void;
	listBenchmarkSnapshots(): BenchmarkSnapshot[];
	listBenchmarkOptIns(): BenchmarkOptIn[];
	// GRW-12 owner
	insertOwnerRule(rule: OwnerAlertRule): void;
	listOwnerRules(tenantId: string): OwnerAlertRule[];
	deleteOwnerRule(tenantId: string, ruleId: string): boolean;
	insertOwnerAlert(alert: OwnerAlert): void;
	listOwnerAlerts(tenantId: string): OwnerAlert[];
	// GRW-13 social
	insertSocialListing(listing: SocialListing): void;
	listSocialListings(tenantId: string): SocialListing[];
	findSocialListing(
		tenantId: string,
		listingId: string,
	): SocialListing | undefined;
	insertSocialVariant(variant: SocialContentVariant): void;
	updateSocialVariant(variant: SocialContentVariant): void;
	listSocialVariants(tenantId: string): SocialContentVariant[];
	findSocialVariant(
		tenantId: string,
		variantId: string,
	): SocialContentVariant | undefined;
	insertSocialAttribution(attribution: SocialAttribution): void;
	listSocialAttributions(tenantId: string): SocialAttribution[];
	// GRW-14 payments
	insertPaymentIntent(intent: PaymentIntent): void;
	updatePaymentIntent(intent: PaymentIntent): void;
	listPaymentIntents(tenantId: string): PaymentIntent[];
	findPaymentIntent(
		tenantId: string,
		intentId: string,
	): PaymentIntent | undefined;
	insertPaymentReconciliation(rec: PaymentReconciliation): void;
	listPaymentReconciliations(tenantId: string): PaymentReconciliation[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory GrowthAiStore keyed by tenant. */
export class InMemoryGrowthAiStore implements GrowthAiStore {
	private readonly models = new Map<string, AiModelRegistration[]>();
	private readonly prompts = new Map<string, PromptTemplate[]>();
	private readonly usage = new Map<string, AiUsageRecord[]>();
	private readonly actions = new Map<string, PendingAction[]>();
	private readonly policies = new Map<string, TenantAiPolicy>();
	private readonly incidents = new Map<string, AiIncident[]>();
	private readonly seasonalEvents = new Map<string, SeasonalEvent[]>();
	private readonly forecastRuns = new Map<string, DemandForecastRun[]>();
	private readonly inboxMessages = new Map<string, InboxMessage[]>();
	private readonly insights = new Map<string, CustomerInsight[]>();
	private readonly documentDrafts = new Map<string, GrowthDocumentDraft[]>();
	private readonly simulations = new Map<string, PricingSimulation[]>();
	private readonly offlineBatches = new Map<string, OfflineSyncBatch[]>();
	private readonly offlineSeen = new Map<string, Set<string>>();
	private readonly offlineConflicts = new Map<string, OfflineConflict[]>();
	private readonly transferRecs = new Map<string, TransferRecommendation[]>();
	private readonly routePlans = new Map<string, RoutePlan[]>();
	private readonly reconciliationRuns = new Map<
		string,
		ReconciliationRun[]
	>();
	private readonly taxAlerts = new Map<string, TaxAlert[]>();
	private readonly partnerApps = new Map<string, PartnerApp[]>();
	private readonly partnerKeys = new Map<string, PartnerApiKey[]>();
	private readonly accessLogs = new Map<string, PartnerAccessLog[]>();
	private readonly benchmarkOptIns = new Map<string, BenchmarkOptIn>();
	private readonly benchmarkSnapshots: BenchmarkSnapshot[] = [];
	private readonly ownerRules = new Map<string, OwnerAlertRule[]>();
	private readonly ownerAlerts = new Map<string, OwnerAlert[]>();
	private readonly socialListings = new Map<string, SocialListing[]>();
	private readonly socialVariants = new Map<string, SocialContentVariant[]>();
	private readonly socialAttributions = new Map<
		string,
		SocialAttribution[]
	>();
	private readonly paymentIntents = new Map<string, PaymentIntent[]>();
	private readonly paymentRecs = new Map<string, PaymentReconciliation[]>();

	private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
		const key = tenantKey(tenantId);
		const list = map.get(key) ?? [];
		list.push(row);
		map.set(key, list);
	}

	private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
		return [...(map.get(tenantKey(tenantId)) ?? [])];
	}

	private replace<T extends { id: string }>(
		map: Map<string, T[]>,
		tenantId: string,
		id: string,
		row: T,
	): void {
		const list = map.get(tenantKey(tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === id);
		if (index >= 0) list[index] = row;
	}

	// NC01
	insertModel(model: AiModelRegistration): void {
		this.push(this.models, model.tenantId, model);
	}
	updateModel(model: AiModelRegistration): void {
		this.replace(this.models, model.tenantId, model.id, model);
	}
	listModels(tenantId: string): AiModelRegistration[] {
		return this.all(this.models, tenantId);
	}
	findModelByKey(
		tenantId: string,
		key: string,
	): AiModelRegistration | undefined {
		return this.listModels(tenantId).find((m) => m.key === key);
	}
	insertPrompt(prompt: PromptTemplate): void {
		this.push(this.prompts, prompt.tenantId, prompt);
	}
	listPrompts(tenantId: string): PromptTemplate[] {
		return this.all(this.prompts, tenantId);
	}
	insertUsage(record: AiUsageRecord): void {
		this.push(this.usage, record.tenantId, record);
	}
	listUsage(tenantId: string): AiUsageRecord[] {
		return this.all(this.usage, tenantId);
	}
	// NC02
	insertAction(action: PendingAction): void {
		this.push(this.actions, action.tenantId, action);
	}
	updateAction(action: PendingAction): void {
		this.replace(this.actions, action.tenantId, action.id, action);
	}
	listActions(tenantId: string): PendingAction[] {
		return this.all(this.actions, tenantId);
	}
	findAction(tenantId: string, actionId: string): PendingAction | undefined {
		return this.listActions(tenantId).find((a) => a.id === actionId);
	}
	// NC03
	getPolicy(tenantId: string): TenantAiPolicy | undefined {
		return this.policies.get(tenantKey(tenantId));
	}
	setPolicy(policy: TenantAiPolicy): void {
		this.policies.set(tenantKey(policy.tenantId), policy);
	}
	insertIncident(incident: AiIncident): void {
		this.push(this.incidents, incident.tenantId, incident);
	}
	listIncidents(tenantId: string): AiIncident[] {
		return this.all(this.incidents, tenantId);
	}
	// GRW-01
	insertSeasonalEvent(event: SeasonalEvent): void {
		this.push(this.seasonalEvents, event.tenantId, event);
	}
	listSeasonalEvents(tenantId: string): SeasonalEvent[] {
		return this.all(this.seasonalEvents, tenantId);
	}
	deleteSeasonalEvent(tenantId: string, eventId: string): boolean {
		const key = tenantKey(tenantId);
		const list = this.seasonalEvents.get(key) ?? [];
		const next = list.filter((e) => e.id !== eventId);
		if (next.length === list.length) return false;
		this.seasonalEvents.set(key, next);
		return true;
	}
	insertForecastRun(run: DemandForecastRun): void {
		this.push(this.forecastRuns, run.tenantId, run);
	}
	findForecastRun(
		tenantId: string,
		runId: string,
	): DemandForecastRun | undefined {
		return this.all(this.forecastRuns, tenantId).find(
			(r) => r.id === runId,
		);
	}
	listForecastRuns(tenantId: string): DemandForecastRun[] {
		return this.all(this.forecastRuns, tenantId);
	}
	// GRW-03
	insertInboxMessage(message: InboxMessage): void {
		this.push(this.inboxMessages, message.tenantId, message);
	}
	updateInboxMessage(message: InboxMessage): void {
		this.replace(this.inboxMessages, message.tenantId, message.id, message);
	}
	listInboxMessages(tenantId: string): InboxMessage[] {
		return this.all(this.inboxMessages, tenantId);
	}
	findInboxMessage(
		tenantId: string,
		messageId: string,
	): InboxMessage | undefined {
		return this.listInboxMessages(tenantId).find((m) => m.id === messageId);
	}
	// GRW-09
	replaceInsights(tenantId: string, insights: CustomerInsight[]): void {
		this.insights.set(tenantKey(tenantId), [...insights]);
	}
	listInsights(tenantId: string): CustomerInsight[] {
		return this.all(this.insights, tenantId);
	}
	// GRW-04
	insertDocumentDraft(draft: GrowthDocumentDraft): void {
		this.push(this.documentDrafts, draft.tenantId, draft);
	}
	updateDocumentDraft(draft: GrowthDocumentDraft): void {
		this.replace(this.documentDrafts, draft.tenantId, draft.id, draft);
	}
	listDocumentDrafts(tenantId: string): GrowthDocumentDraft[] {
		return this.all(this.documentDrafts, tenantId);
	}
	findDocumentDraft(
		tenantId: string,
		draftId: string,
	): GrowthDocumentDraft | undefined {
		return this.listDocumentDrafts(tenantId).find((d) => d.id === draftId);
	}
	// GRW-05
	insertSimulation(simulation: PricingSimulation): void {
		this.push(this.simulations, simulation.tenantId, simulation);
	}
	listSimulations(tenantId: string): PricingSimulation[] {
		return this.all(this.simulations, tenantId);
	}
	// GRW-06
	insertOfflineBatch(batch: OfflineSyncBatch): void {
		this.push(this.offlineBatches, batch.tenantId, batch);
	}
	listOfflineBatches(tenantId: string): OfflineSyncBatch[] {
		return this.all(this.offlineBatches, tenantId);
	}
	hasSeenOfflineTx(tenantId: string, clientTxId: string): boolean {
		return (
			this.offlineSeen.get(tenantKey(tenantId))?.has(clientTxId) ?? false
		);
	}
	rememberOfflineTx(tenantId: string, clientTxId: string): void {
		const key = tenantKey(tenantId);
		const set = this.offlineSeen.get(key) ?? new Set<string>();
		set.add(clientTxId);
		this.offlineSeen.set(key, set);
	}
	insertOfflineConflict(conflict: OfflineConflict): void {
		this.push(this.offlineConflicts, conflict.tenantId, conflict);
	}
	updateOfflineConflict(conflict: OfflineConflict): void {
		this.replace(
			this.offlineConflicts,
			conflict.tenantId,
			conflict.id,
			conflict,
		);
	}
	listOfflineConflicts(tenantId: string): OfflineConflict[] {
		return this.all(this.offlineConflicts, tenantId);
	}
	findOfflineConflict(
		tenantId: string,
		conflictId: string,
	): OfflineConflict | undefined {
		return this.listOfflineConflicts(tenantId).find(
			(c) => c.id === conflictId,
		);
	}
	// GRW-07
	insertTransferRecommendation(rec: TransferRecommendation): void {
		this.push(this.transferRecs, rec.tenantId, rec);
	}
	updateTransferRecommendation(rec: TransferRecommendation): void {
		this.replace(this.transferRecs, rec.tenantId, rec.id, rec);
	}
	listTransferRecommendations(tenantId: string): TransferRecommendation[] {
		return this.all(this.transferRecs, tenantId);
	}
	insertRoutePlan(plan: RoutePlan): void {
		this.push(this.routePlans, plan.tenantId, plan);
	}
	listRoutePlans(tenantId: string): RoutePlan[] {
		return this.all(this.routePlans, tenantId);
	}
	// GRW-08
	insertReconciliationRun(run: ReconciliationRun): void {
		this.push(this.reconciliationRuns, run.tenantId, run);
	}
	listReconciliationRuns(tenantId: string): ReconciliationRun[] {
		return this.all(this.reconciliationRuns, tenantId);
	}
	insertTaxAlert(alert: TaxAlert): void {
		this.push(this.taxAlerts, alert.tenantId, alert);
	}
	listTaxAlerts(tenantId: string): TaxAlert[] {
		return this.all(this.taxAlerts, tenantId);
	}
	// GRW-10
	insertPartnerApp(app: PartnerApp): void {
		this.push(this.partnerApps, app.tenantId, app);
	}
	updatePartnerApp(app: PartnerApp): void {
		this.replace(this.partnerApps, app.tenantId, app.id, app);
	}
	listPartnerApps(tenantId: string): PartnerApp[] {
		return this.all(this.partnerApps, tenantId);
	}
	findPartnerApp(tenantId: string, appId: string): PartnerApp | undefined {
		return this.listPartnerApps(tenantId).find((a) => a.id === appId);
	}
	insertPartnerKey(key: PartnerApiKey): void {
		this.push(this.partnerKeys, key.tenantId, key);
	}
	updatePartnerKey(key: PartnerApiKey): void {
		this.replace(this.partnerKeys, key.tenantId, key.id, key);
	}
	listPartnerKeys(tenantId: string): PartnerApiKey[] {
		return this.all(this.partnerKeys, tenantId);
	}
	findPartnerKeyByHash(
		tenantId: string,
		keyHash: string,
	): PartnerApiKey | undefined {
		return this.listPartnerKeys(tenantId).find(
			(k) => k.keyHash === keyHash,
		);
	}
	insertAccessLog(log: PartnerAccessLog): void {
		this.push(this.accessLogs, log.tenantId, log);
	}
	listAccessLogs(tenantId: string): PartnerAccessLog[] {
		return this.all(this.accessLogs, tenantId);
	}
	// GRW-11 — benchmarks are the one cross-tenant surface by design:
	// snapshots/opt-ins are listed across tenants ONLY to build the
	// anonymised aggregate; the report never exposes tenant ids.
	setBenchmarkOptIn(optIn: BenchmarkOptIn): void {
		this.benchmarkOptIns.set(tenantKey(optIn.tenantId), optIn);
	}
	getBenchmarkOptIn(tenantId: string): BenchmarkOptIn | undefined {
		return this.benchmarkOptIns.get(tenantKey(tenantId));
	}
	deleteBenchmarkOptIn(tenantId: string): void {
		this.benchmarkOptIns.delete(tenantKey(tenantId));
	}
	insertBenchmarkSnapshot(snapshot: BenchmarkSnapshot): void {
		const key = tenantKey(snapshot.tenantId);
		const index = this.benchmarkSnapshots.findIndex(
			(s) =>
				tenantKey(s.tenantId) === key && s.period === snapshot.period,
		);
		if (index >= 0) this.benchmarkSnapshots[index] = snapshot;
		else this.benchmarkSnapshots.push(snapshot);
	}
	listBenchmarkSnapshots(): BenchmarkSnapshot[] {
		return [...this.benchmarkSnapshots];
	}
	listBenchmarkOptIns(): BenchmarkOptIn[] {
		return [...this.benchmarkOptIns.values()];
	}
	// GRW-12
	insertOwnerRule(rule: OwnerAlertRule): void {
		this.push(this.ownerRules, rule.tenantId, rule);
	}
	listOwnerRules(tenantId: string): OwnerAlertRule[] {
		return this.all(this.ownerRules, tenantId);
	}
	deleteOwnerRule(tenantId: string, ruleId: string): boolean {
		const key = tenantKey(tenantId);
		const list = this.ownerRules.get(key) ?? [];
		const next = list.filter((r) => r.id !== ruleId);
		if (next.length === list.length) return false;
		this.ownerRules.set(key, next);
		return true;
	}
	insertOwnerAlert(alert: OwnerAlert): void {
		this.push(this.ownerAlerts, alert.tenantId, alert);
	}
	listOwnerAlerts(tenantId: string): OwnerAlert[] {
		return this.all(this.ownerAlerts, tenantId);
	}
	// GRW-13
	insertSocialListing(listing: SocialListing): void {
		this.push(this.socialListings, listing.tenantId, listing);
	}
	listSocialListings(tenantId: string): SocialListing[] {
		return this.all(this.socialListings, tenantId);
	}
	findSocialListing(
		tenantId: string,
		listingId: string,
	): SocialListing | undefined {
		return this.listSocialListings(tenantId).find(
			(l) => l.id === listingId,
		);
	}
	insertSocialVariant(variant: SocialContentVariant): void {
		this.push(this.socialVariants, variant.tenantId, variant);
	}
	updateSocialVariant(variant: SocialContentVariant): void {
		this.replace(
			this.socialVariants,
			variant.tenantId,
			variant.id,
			variant,
		);
	}
	listSocialVariants(tenantId: string): SocialContentVariant[] {
		return this.all(this.socialVariants, tenantId);
	}
	findSocialVariant(
		tenantId: string,
		variantId: string,
	): SocialContentVariant | undefined {
		return this.listSocialVariants(tenantId).find(
			(v) => v.id === variantId,
		);
	}
	insertSocialAttribution(attribution: SocialAttribution): void {
		this.push(this.socialAttributions, attribution.tenantId, attribution);
	}
	listSocialAttributions(tenantId: string): SocialAttribution[] {
		return this.all(this.socialAttributions, tenantId);
	}
	// GRW-14
	insertPaymentIntent(intent: PaymentIntent): void {
		this.push(this.paymentIntents, intent.tenantId, intent);
	}
	updatePaymentIntent(intent: PaymentIntent): void {
		this.replace(this.paymentIntents, intent.tenantId, intent.id, intent);
	}
	listPaymentIntents(tenantId: string): PaymentIntent[] {
		return this.all(this.paymentIntents, tenantId);
	}
	findPaymentIntent(
		tenantId: string,
		intentId: string,
	): PaymentIntent | undefined {
		return this.listPaymentIntents(tenantId).find((p) => p.id === intentId);
	}
	insertPaymentReconciliation(rec: PaymentReconciliation): void {
		this.push(this.paymentRecs, rec.tenantId, rec);
	}
	listPaymentReconciliations(tenantId: string): PaymentReconciliation[] {
		return this.all(this.paymentRecs, tenantId);
	}
}
