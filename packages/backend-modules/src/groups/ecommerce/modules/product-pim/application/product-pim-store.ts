import type {
	AttributeSet,
	ChannelProfile,
	ChannelRuleSet,
	ChannelSkuMapping,
	PriceList,
	ProductProfile,
	ProductVariant,
	ProfileVersion,
	PublishBatch,
} from "../domain/product-pim";

/**
 * Storage contract for the product-pim module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour.
 */
export interface ProductPimStore {
	insertAttributeSet(set: AttributeSet): void;
	updateAttributeSet(set: AttributeSet): void;
	listAttributeSets(tenantId: string): AttributeSet[];
	findAttributeSet(tenantId: string, setId: string): AttributeSet | undefined;
	insertProfile(profile: ProductProfile): void;
	updateProfile(profile: ProductProfile): void;
	listProfiles(tenantId: string): ProductProfile[];
	findProfile(
		tenantId: string,
		profileId: string,
	): ProductProfile | undefined;
	findProfileByProduct(
		tenantId: string,
		productId: string,
	): ProductProfile | undefined;
	// PIM-03: channel layers, version history, channel SKU mappings.
	insertChannelProfile(profile: ChannelProfile): void;
	updateChannelProfile(profile: ChannelProfile): void;
	listChannelProfiles(tenantId: string, profileId: string): ChannelProfile[];
	findChannelProfile(
		tenantId: string,
		profileId: string,
		channel: string,
	): ChannelProfile | undefined;
	insertProfileVersion(version: ProfileVersion): void;
	listProfileVersions(tenantId: string, profileId: string): ProfileVersion[];
	insertSkuMapping(mapping: ChannelSkuMapping): void;
	updateSkuMapping(mapping: ChannelSkuMapping): void;
	listSkuMappings(tenantId: string): ChannelSkuMapping[];
	// PIM-04: price lists.
	insertPriceList(list: PriceList): void;
	updatePriceList(list: PriceList): void;
	deletePriceList(tenantId: string, listId: string): boolean;
	listPriceLists(tenantId: string): PriceList[];
	findPriceList(tenantId: string, listId: string): PriceList | undefined;
	// PIM-05: channel rule sets + publish batches.
	insertRuleSet(ruleSet: ChannelRuleSet): void;
	updateRuleSet(ruleSet: ChannelRuleSet): void;
	listRuleSets(tenantId: string): ChannelRuleSet[];
	findRuleSet(tenantId: string, channel: string): ChannelRuleSet | undefined;
	insertPublishBatch(batch: PublishBatch): void;
	updatePublishBatch(batch: PublishBatch): void;
	listPublishBatches(tenantId: string): PublishBatch[];
	findPublishBatch(
		tenantId: string,
		batchId: string,
	): PublishBatch | undefined;
	/** Next per-tenant publish batch sequence (1-based). */
	nextPublishSequence(tenantId: string): number;
	// PIM-UP26: variants / combos / unit conversions.
	insertVariant(variant: ProductVariant): void;
	updateVariant(variant: ProductVariant): void;
	listVariants(tenantId: string): ProductVariant[];
	findVariant(
		tenantId: string,
		variantId: string,
	): ProductVariant | undefined;
	findVariantBySku(tenantId: string, sku: string): ProductVariant | undefined;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory ProductPimStore keyed by tenant. */
export class InMemoryProductPimStore implements ProductPimStore {
	private readonly attributeSets = new Map<string, AttributeSet[]>();
	private readonly profiles = new Map<string, ProductProfile[]>();
	private readonly channelProfiles = new Map<string, ChannelProfile[]>();
	private readonly profileVersions = new Map<string, ProfileVersion[]>();
	private readonly skuMappings = new Map<string, ChannelSkuMapping[]>();
	private readonly priceLists = new Map<string, PriceList[]>();
	private readonly ruleSets = new Map<string, ChannelRuleSet[]>();
	private readonly publishBatches = new Map<string, PublishBatch[]>();
	private readonly publishSequences = new Map<string, number>();
	private readonly variants = new Map<string, ProductVariant[]>();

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

	insertAttributeSet(set: AttributeSet): void {
		this.push(this.attributeSets, set.tenantId, set);
	}
	updateAttributeSet(set: AttributeSet): void {
		this.replace(this.attributeSets, set.tenantId, set);
	}
	listAttributeSets(tenantId: string): AttributeSet[] {
		return this.all(this.attributeSets, tenantId);
	}
	findAttributeSet(
		tenantId: string,
		setId: string,
	): AttributeSet | undefined {
		return this.listAttributeSets(tenantId).find((set) => set.id === setId);
	}

	insertProfile(profile: ProductProfile): void {
		this.push(this.profiles, profile.tenantId, profile);
	}
	updateProfile(profile: ProductProfile): void {
		this.replace(this.profiles, profile.tenantId, profile);
	}
	listProfiles(tenantId: string): ProductProfile[] {
		return this.all(this.profiles, tenantId);
	}
	findProfile(
		tenantId: string,
		profileId: string,
	): ProductProfile | undefined {
		return this.listProfiles(tenantId).find(
			(profile) => profile.id === profileId,
		);
	}
	findProfileByProduct(
		tenantId: string,
		productId: string,
	): ProductProfile | undefined {
		return this.listProfiles(tenantId).find(
			(profile) => profile.productId === productId,
		);
	}

	insertChannelProfile(profile: ChannelProfile): void {
		this.push(this.channelProfiles, profile.tenantId, profile);
	}
	updateChannelProfile(profile: ChannelProfile): void {
		this.replace(this.channelProfiles, profile.tenantId, profile);
	}
	listChannelProfiles(tenantId: string, profileId: string): ChannelProfile[] {
		return this.all(this.channelProfiles, tenantId).filter(
			(profile) => profile.profileId === profileId,
		);
	}
	findChannelProfile(
		tenantId: string,
		profileId: string,
		channel: string,
	): ChannelProfile | undefined {
		return this.listChannelProfiles(tenantId, profileId).find(
			(profile) => profile.channel === channel,
		);
	}

	insertProfileVersion(version: ProfileVersion): void {
		this.push(this.profileVersions, version.tenantId, version);
	}
	listProfileVersions(tenantId: string, profileId: string): ProfileVersion[] {
		return this.all(this.profileVersions, tenantId)
			.filter((version) => version.profileId === profileId)
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	insertSkuMapping(mapping: ChannelSkuMapping): void {
		this.push(this.skuMappings, mapping.tenantId, mapping);
	}
	updateSkuMapping(mapping: ChannelSkuMapping): void {
		this.replace(this.skuMappings, mapping.tenantId, mapping);
	}
	listSkuMappings(tenantId: string): ChannelSkuMapping[] {
		return this.all(this.skuMappings, tenantId);
	}

	insertPriceList(list: PriceList): void {
		this.push(this.priceLists, list.tenantId, list);
	}
	updatePriceList(list: PriceList): void {
		this.replace(this.priceLists, list.tenantId, list);
	}
	deletePriceList(tenantId: string, listId: string): boolean {
		const key = tenantKey(tenantId);
		const list = this.priceLists.get(key) ?? [];
		const next = list.filter((entry) => entry.id !== listId);
		if (next.length === list.length) return false;
		this.priceLists.set(key, next);
		return true;
	}
	listPriceLists(tenantId: string): PriceList[] {
		return this.all(this.priceLists, tenantId);
	}
	findPriceList(tenantId: string, listId: string): PriceList | undefined {
		return this.listPriceLists(tenantId).find((list) => list.id === listId);
	}

	insertRuleSet(ruleSet: ChannelRuleSet): void {
		this.push(this.ruleSets, ruleSet.tenantId, ruleSet);
	}
	updateRuleSet(ruleSet: ChannelRuleSet): void {
		this.replace(this.ruleSets, ruleSet.tenantId, ruleSet);
	}
	listRuleSets(tenantId: string): ChannelRuleSet[] {
		return this.all(this.ruleSets, tenantId);
	}
	findRuleSet(tenantId: string, channel: string): ChannelRuleSet | undefined {
		return this.listRuleSets(tenantId).find(
			(ruleSet) => ruleSet.channel === channel,
		);
	}

	insertPublishBatch(batch: PublishBatch): void {
		this.push(this.publishBatches, batch.tenantId, batch);
	}
	updatePublishBatch(batch: PublishBatch): void {
		this.replace(this.publishBatches, batch.tenantId, batch);
	}
	listPublishBatches(tenantId: string): PublishBatch[] {
		return this.all(this.publishBatches, tenantId);
	}
	findPublishBatch(
		tenantId: string,
		batchId: string,
	): PublishBatch | undefined {
		return this.listPublishBatches(tenantId).find(
			(batch) => batch.id === batchId,
		);
	}
	nextPublishSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.publishSequences.get(key) ?? 0) + 1;
		this.publishSequences.set(key, next);
		return next;
	}
	insertVariant(variant: ProductVariant): void {
		this.push(this.variants, variant.tenantId, variant);
	}
	updateVariant(variant: ProductVariant): void {
		this.replace(this.variants, variant.tenantId, variant);
	}
	listVariants(tenantId: string): ProductVariant[] {
		return this.all(this.variants, tenantId);
	}
	findVariant(
		tenantId: string,
		variantId: string,
	): ProductVariant | undefined {
		return this.listVariants(tenantId).find(
			(variant) => variant.id === variantId,
		);
	}
	findVariantBySku(
		tenantId: string,
		sku: string,
	): ProductVariant | undefined {
		const normalized = sku.trim().toUpperCase();
		return this.listVariants(tenantId).find(
			(variant) => variant.sku === normalized,
		);
	}
}
