import { stableHash } from "../domain/platform-seo";
import { branchToGbpShape, type BranchProfile } from "../domain/visibility";
import { toGoogleBusinessProfile } from "../domain/json-ld";

/**
 * Adapter seam for Google Business Profile (PSEO-19). MER is the
 * system of record for branch data; GBP holds a copy on Google's
 * side. The pilot swaps the OAuth-backed GBP client in behind this
 * interface; the bundled mock below keeps the whole sync +
 * consistency flow testable offline. Mock locations live only in
 * the mock's memory and are never presented as a real GBP account.
 */
export interface GbpRemoteLocation {
	remoteLocationId: string;
	locationName: string;
	storeCode?: string;
	addressLines: string[];
	locality: string;
	administrativeArea?: string;
	postalCode?: string;
	countryCode: string;
	primaryPhone?: string;
	openingHours: string[];
	websiteUrl?: string;
}

export interface GbpProvider {
	/** Stable implementation id recorded on every sync record. */
	readonly id: string;
	/**
	 * Pushes one branch profile to GBP. Field problems come back as
	 * per-field errors (the sync is recorded as failed, not thrown).
	 */
	pushLocation(input: { branch: BranchProfile }): {
		remoteLocationId: string;
		errors: { field: string; message: string }[];
	};
	/** Reads the location back as GBP currently holds it. */
	fetchLocation(remoteLocationId: string): GbpRemoteLocation | undefined;
}

/** Deterministic remote id: one GBP location per tenant branch. */
export function gbpRemoteLocationId(
	tenantId: string,
	branchEntityId: string,
): string {
	const hex = stableHash(`${tenantId}:gbp:${branchEntityId}`)
		.toString(16)
		.padStart(8, "0");
	return `locations/mer-${hex}`;
}

/**
 * Deterministic mock GBP: pushing a branch stores exactly the
 * PSEO-08 GBP shape of that profile under its stable remote id, so
 * a later profile edit in MER shows up as drift in the consistency
 * report until the branch is re-synced. GBP-side validation mirrors
 * the real API's hard requirements used here: a primary phone and a
 * postal code must be present.
 */
export class MockGbpProvider implements GbpProvider {
	readonly id = "mock-gbp";
	private readonly locations = new Map<string, GbpRemoteLocation>();

	pushLocation(input: { branch: BranchProfile }): {
		remoteLocationId: string;
		errors: { field: string; message: string }[];
	} {
		const branch = input.branch;
		const remoteLocationId = gbpRemoteLocationId(
			branch.tenantId,
			branch.branchEntityId,
		);
		const errors: { field: string; message: string }[] = [];
		if (!branch.phone)
			errors.push({
				field: "primaryPhone",
				message: "Google Business Profile requires a primary phone",
			});
		if (!branch.address.postalCode)
			errors.push({
				field: "postalCode",
				message: "Google Business Profile requires a postal code",
			});
		if (errors.length > 0) return { remoteLocationId, errors };
		const shape = branchToGbpShape(branch);
		const location: GbpRemoteLocation = {
			remoteLocationId,
			locationName: shape.locationName,
			addressLines: [...shape.addressLines],
			locality: shape.locality,
			countryCode: shape.countryCode,
			openingHours: [...shape.openingHours],
		};
		if (shape.storeCode) location.storeCode = shape.storeCode;
		if (shape.administrativeArea)
			location.administrativeArea = shape.administrativeArea;
		if (shape.postalCode) location.postalCode = shape.postalCode;
		if (shape.primaryPhone) location.primaryPhone = shape.primaryPhone;
		if (shape.websiteUrl) location.websiteUrl = shape.websiteUrl;
		this.locations.set(remoteLocationId, location);
		return { remoteLocationId, errors };
	}

	fetchLocation(remoteLocationId: string): GbpRemoteLocation | undefined {
		return this.locations.get(remoteLocationId);
	}
}

/** Re-exported so callers can type the remote shape via the domain. */
export type GbpShape = ReturnType<typeof toGoogleBusinessProfile>;
