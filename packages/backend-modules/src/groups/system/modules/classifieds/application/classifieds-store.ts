import type {
	Listing,
	ListingCategory,
	ListingReport,
	PosterBlock,
} from "../domain/classifieds";

/**
 * Storage contract for classifieds. Everything is keyed by tenant
 * first: a category, listing, report or poster block of another
 * tenant is simply not found (404), never leaked across sites. The
 * in-memory store is registered through registerPersistentStore so
 * listings survive API restarts via the snapshot registry.
 */
export interface ClassifiedsStore {
	insertCategory(category: ListingCategory): void;
	getCategory(tenantId: string, code: string): ListingCategory | undefined;
	listCategories(tenantId: string): ListingCategory[];
	insertListing(listing: Listing): void;
	updateListing(listing: Listing): void;
	getListing(tenantId: string, listingId: string): Listing | undefined;
	listListings(tenantId: string): Listing[];
	insertReport(report: ListingReport): void;
	updateReport(report: ListingReport): void;
	getReport(tenantId: string, reportId: string): ListingReport | undefined;
	listReports(tenantId: string): ListingReport[];
	upsertPosterBlock(block: PosterBlock): void;
	getPosterBlock(tenantId: string, posterId: string): PosterBlock | undefined;
	listPosterBlocks(tenantId: string): PosterBlock[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory ClassifiedsStore keyed by tenant. Returns copies. */
export class InMemoryClassifiedsStore implements ClassifiedsStore {
	private readonly categories = new Map<
		string,
		Map<string, ListingCategory>
	>();
	private readonly listings = new Map<string, Map<string, Listing>>();
	private readonly reports = new Map<string, Map<string, ListingReport>>();
	private readonly posterBlocks = new Map<string, Map<string, PosterBlock>>();

	insertCategory(category: ListingCategory): void {
		const key = tenantKey(category.tenantId);
		const byCode = this.categories.get(key) ?? new Map();
		byCode.set(category.code, clone(category));
		this.categories.set(key, byCode);
	}

	getCategory(tenantId: string, code: string): ListingCategory | undefined {
		const found = this.categories.get(tenantKey(tenantId))?.get(code);
		return found ? clone(found) : undefined;
	}

	listCategories(tenantId: string): ListingCategory[] {
		return [
			...(this.categories.get(tenantKey(tenantId))?.values() ?? []),
		].map(clone);
	}

	insertListing(listing: Listing): void {
		const key = tenantKey(listing.tenantId);
		const byId = this.listings.get(key) ?? new Map();
		byId.set(listing.id, clone(listing));
		this.listings.set(key, byId);
	}

	updateListing(listing: Listing): void {
		this.insertListing(listing);
	}

	getListing(tenantId: string, listingId: string): Listing | undefined {
		const found = this.listings.get(tenantKey(tenantId))?.get(listingId);
		return found ? clone(found) : undefined;
	}

	listListings(tenantId: string): Listing[] {
		return [
			...(this.listings.get(tenantKey(tenantId))?.values() ?? []),
		].map(clone);
	}

	insertReport(report: ListingReport): void {
		const key = tenantKey(report.tenantId);
		const byId = this.reports.get(key) ?? new Map();
		byId.set(report.id, clone(report));
		this.reports.set(key, byId);
	}

	updateReport(report: ListingReport): void {
		this.insertReport(report);
	}

	getReport(tenantId: string, reportId: string): ListingReport | undefined {
		const found = this.reports.get(tenantKey(tenantId))?.get(reportId);
		return found ? clone(found) : undefined;
	}

	listReports(tenantId: string): ListingReport[] {
		return [...(this.reports.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}

	upsertPosterBlock(block: PosterBlock): void {
		const key = tenantKey(block.tenantId);
		const byPoster = this.posterBlocks.get(key) ?? new Map();
		byPoster.set(block.posterId, clone(block));
		this.posterBlocks.set(key, byPoster);
	}

	getPosterBlock(
		tenantId: string,
		posterId: string,
	): PosterBlock | undefined {
		const found = this.posterBlocks.get(tenantKey(tenantId))?.get(posterId);
		return found ? clone(found) : undefined;
	}

	listPosterBlocks(tenantId: string): PosterBlock[] {
		return [
			...(this.posterBlocks.get(tenantKey(tenantId))?.values() ?? []),
		].map(clone);
	}
}
