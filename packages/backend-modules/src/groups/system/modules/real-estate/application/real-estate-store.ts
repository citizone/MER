import type {
	Property,
	PropertyListing,
	RealEstateLead,
	RealEstateProject,
} from "../domain/real-estate";

/**
 * Storage contract for real-estate. Everything is keyed by tenant
 * first: a project, property, listing or lead of another tenant is
 * simply not found (404), never leaked across sites. The in-memory
 * store is registered through registerPersistentStore so data survives
 * API restarts via the snapshot registry.
 */
export interface RealEstateStore {
	insertProject(project: RealEstateProject): void;
	updateProject(project: RealEstateProject): void;
	getProject(tenantId: string, code: string): RealEstateProject | undefined;
	listProjects(tenantId: string): RealEstateProject[];
	insertProperty(property: Property): void;
	updateProperty(property: Property): void;
	getProperty(tenantId: string, code: string): Property | undefined;
	listProperties(tenantId: string): Property[];
	insertListing(listing: PropertyListing): void;
	updateListing(listing: PropertyListing): void;
	getListing(
		tenantId: string,
		listingId: string,
	): PropertyListing | undefined;
	listListings(tenantId: string): PropertyListing[];
	insertLead(lead: RealEstateLead): void;
	updateLead(lead: RealEstateLead): void;
	getLead(tenantId: string, leadId: string): RealEstateLead | undefined;
	listLeads(tenantId: string): RealEstateLead[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory RealEstateStore keyed by tenant. Returns copies. */
export class InMemoryRealEstateStore implements RealEstateStore {
	private readonly projects = new Map<
		string,
		Map<string, RealEstateProject>
	>();
	private readonly properties = new Map<string, Map<string, Property>>();
	private readonly listings = new Map<string, Map<string, PropertyListing>>();
	private readonly leads = new Map<string, Map<string, RealEstateLead>>();

	insertProject(project: RealEstateProject): void {
		const key = tenantKey(project.tenantId);
		const byCode = this.projects.get(key) ?? new Map();
		byCode.set(project.code, clone(project));
		this.projects.set(key, byCode);
	}

	updateProject(project: RealEstateProject): void {
		this.insertProject(project);
	}

	getProject(tenantId: string, code: string): RealEstateProject | undefined {
		const found = this.projects.get(tenantKey(tenantId))?.get(code);
		return found ? clone(found) : undefined;
	}

	listProjects(tenantId: string): RealEstateProject[] {
		return [
			...(this.projects.get(tenantKey(tenantId))?.values() ?? []),
		].map(clone);
	}

	insertProperty(property: Property): void {
		const key = tenantKey(property.tenantId);
		const byCode = this.properties.get(key) ?? new Map();
		byCode.set(property.code, clone(property));
		this.properties.set(key, byCode);
	}

	updateProperty(property: Property): void {
		this.insertProperty(property);
	}

	getProperty(tenantId: string, code: string): Property | undefined {
		const found = this.properties.get(tenantKey(tenantId))?.get(code);
		return found ? clone(found) : undefined;
	}

	listProperties(tenantId: string): Property[] {
		return [
			...(this.properties.get(tenantKey(tenantId))?.values() ?? []),
		].map(clone);
	}

	insertListing(listing: PropertyListing): void {
		const key = tenantKey(listing.tenantId);
		const byId = this.listings.get(key) ?? new Map();
		byId.set(listing.id, clone(listing));
		this.listings.set(key, byId);
	}

	updateListing(listing: PropertyListing): void {
		this.insertListing(listing);
	}

	getListing(
		tenantId: string,
		listingId: string,
	): PropertyListing | undefined {
		const found = this.listings.get(tenantKey(tenantId))?.get(listingId);
		return found ? clone(found) : undefined;
	}

	listListings(tenantId: string): PropertyListing[] {
		return [
			...(this.listings.get(tenantKey(tenantId))?.values() ?? []),
		].map(clone);
	}

	insertLead(lead: RealEstateLead): void {
		const key = tenantKey(lead.tenantId);
		const byId = this.leads.get(key) ?? new Map();
		byId.set(lead.id, clone(lead));
		this.leads.set(key, byId);
	}

	updateLead(lead: RealEstateLead): void {
		this.insertLead(lead);
	}

	getLead(tenantId: string, leadId: string): RealEstateLead | undefined {
		const found = this.leads.get(tenantKey(tenantId))?.get(leadId);
		return found ? clone(found) : undefined;
	}

	listLeads(tenantId: string): RealEstateLead[] {
		return [...(this.leads.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}
}
