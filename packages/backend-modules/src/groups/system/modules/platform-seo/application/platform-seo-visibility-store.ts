import type {
	BranchProfile,
	GbpSyncRecord,
	RegionPage,
	RegionSelection,
	SearchActionConfig,
	SerpFeatureRecord,
	TopicCluster,
} from "../domain/visibility";

/**
 * Storage contract for the search-visibility extension
 * (PSEO-16..22). It stores only the extension's own registries —
 * searchbox config, branch local profiles, GBP sync records, region
 * pages + visitor selections, topic clusters and SERP appearance
 * records. Business data stays with the owning modules (branches
 * are referenced by `branchEntityId`); a PostgreSQL implementation
 * can replace the in-memory one behind this interface.
 */
export interface PlatformSeoVisibilityStore {
	getSearchActionConfig(tenantId: string): SearchActionConfig | undefined;
	saveSearchActionConfig(config: SearchActionConfig): void;
	saveBranch(branch: BranchProfile): void;
	findBranch(tenantId: string, branchId: string): BranchProfile | undefined;
	findBranchByEntityId(
		tenantId: string,
		branchEntityId: string,
	): BranchProfile | undefined;
	listBranches(tenantId: string): BranchProfile[];
	saveGbpRecord(record: GbpSyncRecord): void;
	findGbpRecord(
		tenantId: string,
		branchId: string,
	): GbpSyncRecord | undefined;
	listGbpRecords(tenantId: string): GbpSyncRecord[];
	saveRegionPage(page: RegionPage): void;
	findRegionPage(
		tenantId: string,
		regionCode: string,
	): RegionPage | undefined;
	listRegionPages(tenantId: string): RegionPage[];
	saveRegionSelection(selection: RegionSelection): void;
	findRegionSelection(
		tenantId: string,
		visitorId: string,
	): RegionSelection | undefined;
	saveCluster(cluster: TopicCluster): void;
	findCluster(tenantId: string, clusterId: string): TopicCluster | undefined;
	listClusters(tenantId: string): TopicCluster[];
	saveSerpRecords(records: SerpFeatureRecord[]): void;
	listSerpRecords(tenantId: string): SerpFeatureRecord[];
}

export class InMemoryPlatformSeoVisibilityStore implements PlatformSeoVisibilityStore {
	private readonly searchActionConfigs = new Map<
		string,
		SearchActionConfig
	>();
	private readonly branches = new Map<string, BranchProfile>();
	private readonly gbpRecords = new Map<string, GbpSyncRecord>();
	private readonly regionPages = new Map<string, RegionPage>();
	private readonly regionSelections = new Map<string, RegionSelection>();
	private readonly clusters = new Map<string, TopicCluster>();
	private readonly serpRecords = new Map<string, SerpFeatureRecord>();

	getSearchActionConfig(tenantId: string): SearchActionConfig | undefined {
		return this.searchActionConfigs.get(tenantId);
	}

	saveSearchActionConfig(config: SearchActionConfig): void {
		this.searchActionConfigs.set(config.tenantId, config);
	}

	saveBranch(branch: BranchProfile): void {
		this.branches.set(branch.id, branch);
	}

	findBranch(tenantId: string, branchId: string): BranchProfile | undefined {
		const branch = this.branches.get(branchId);
		return branch && branch.tenantId === tenantId ? branch : undefined;
	}

	findBranchByEntityId(
		tenantId: string,
		branchEntityId: string,
	): BranchProfile | undefined {
		return [...this.branches.values()].find(
			(branch) =>
				branch.tenantId === tenantId &&
				branch.branchEntityId === branchEntityId,
		);
	}

	listBranches(tenantId: string): BranchProfile[] {
		return [...this.branches.values()]
			.filter((branch) => branch.tenantId === tenantId)
			.sort((a, b) => a.path.localeCompare(b.path));
	}

	saveGbpRecord(record: GbpSyncRecord): void {
		this.gbpRecords.set(`${record.tenantId}:${record.branchId}`, record);
	}

	findGbpRecord(
		tenantId: string,
		branchId: string,
	): GbpSyncRecord | undefined {
		return this.gbpRecords.get(`${tenantId}:${branchId}`);
	}

	listGbpRecords(tenantId: string): GbpSyncRecord[] {
		return [...this.gbpRecords.values()].filter(
			(record) => record.tenantId === tenantId,
		);
	}

	saveRegionPage(page: RegionPage): void {
		this.regionPages.set(`${page.tenantId}:${page.regionCode}`, page);
	}

	findRegionPage(
		tenantId: string,
		regionCode: string,
	): RegionPage | undefined {
		return this.regionPages.get(`${tenantId}:${regionCode}`);
	}

	listRegionPages(tenantId: string): RegionPage[] {
		return [...this.regionPages.values()]
			.filter((page) => page.tenantId === tenantId)
			.sort((a, b) => a.regionCode.localeCompare(b.regionCode));
	}

	saveRegionSelection(selection: RegionSelection): void {
		this.regionSelections.set(
			`${selection.tenantId}:${selection.visitorId}`,
			selection,
		);
	}

	findRegionSelection(
		tenantId: string,
		visitorId: string,
	): RegionSelection | undefined {
		return this.regionSelections.get(`${tenantId}:${visitorId}`);
	}

	saveCluster(cluster: TopicCluster): void {
		this.clusters.set(cluster.id, cluster);
	}

	findCluster(tenantId: string, clusterId: string): TopicCluster | undefined {
		const cluster = this.clusters.get(clusterId);
		return cluster && cluster.tenantId === tenantId ? cluster : undefined;
	}

	listClusters(tenantId: string): TopicCluster[] {
		return [...this.clusters.values()]
			.filter((cluster) => cluster.tenantId === tenantId)
			.sort((a, b) => a.name.localeCompare(b.name));
	}

	saveSerpRecords(records: SerpFeatureRecord[]): void {
		for (const record of records) {
			this.serpRecords.set(
				`${record.tenantId}:${record.domain}:${record.date}:${record.page}:${record.feature}`,
				record,
			);
		}
	}

	listSerpRecords(tenantId: string): SerpFeatureRecord[] {
		return [...this.serpRecords.values()]
			.filter((record) => record.tenantId === tenantId)
			.sort(
				(a, b) =>
					a.date.localeCompare(b.date) ||
					a.page.localeCompare(b.page) ||
					a.feature.localeCompare(b.feature),
			);
	}
}
