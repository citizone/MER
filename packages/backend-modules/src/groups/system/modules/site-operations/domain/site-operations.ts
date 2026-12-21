/**
 * Site Operations (SOPS) domain: operating customer sites provisioned
 * from blueprints — handover checklist before go-live, and CORE/pack
 * upgrade waves that verify tenant customizations stay intact.
 */

export type SiteOperationStatus =
	| "provisioning"
	| "handover"
	| "live"
	| "suspended";

export const SITE_OPERATION_STATUSES: readonly SiteOperationStatus[] = [
	"provisioning",
	"handover",
	"live",
	"suspended",
];

export interface HandoverChecklistItem {
	key: string;
	label: string;
	/**
	 * Locale key (mer.system.handover.*) for `label`; absent on items
	 * persisted before labelKey existed (derived from `key` on read).
	 */
	labelKey?: string;
	done: boolean;
	doneAt?: number;
	doneBy?: string;
	note?: string;
}

/**
 * Standard handover checklist every provisioned customer site must
 * complete before go-live (SOPS-01). Keys are stable identifiers;
 * labels are what the operator sees in admin.
 */
export const HANDOVER_CHECKLIST: readonly {
	key: string;
	label: string;
	labelKey: string;
}[] = [
	{
		key: "domain-tro-ve-he-thong",
		label: "Domain points to the system",
		labelKey: "mer.system.handover.domain",
	},
	{ key: "ssl", label: "SSL issued and active", labelKey: "mer.system.handover.ssl" },
	{
		key: "tai-khoan-admin-khach",
		label: "Customer admin account handed over",
		labelKey: "mer.system.handover.customerAdmin",
	},
	{
		key: "noi-dung-mau-da-ra-soat",
		label: "Sample content reviewed/replaced",
		labelKey: "mer.system.handover.sampleContent",
	},
	{
		key: "theme-theo-figma",
		label: "Theme/interface matches the approved Figma",
		labelKey: "mer.system.handover.themeFigma",
	},
	{
		key: "api-key-frontend",
		label: "Frontend API key issued for the site",
		labelKey: "mer.system.handover.apiKey",
	},
	{
		key: "sao-luu-dau-tien",
		label: "First backup has run",
		labelKey: "mer.system.handover.firstBackup",
	},
	{
		key: "dao-tao-khach",
		label: "Customer trained on operations",
		labelKey: "mer.system.handover.training",
	},
];

/** Locale key for a handover checklist item key, if it is a system item. */
export function handoverLabelKey(key: string): string | undefined {
	return HANDOVER_CHECKLIST.find((item) => item.key === key)?.labelKey;
}

export function freshChecklist(): HandoverChecklistItem[] {
	return HANDOVER_CHECKLIST.map((item) => ({ ...item, done: false }));
}

/** One provisioned customer site under operations management. */
export interface SiteOperation {
	id: string;
	tenantId: string;
	siteId: string;
	siteCode: string;
	blueprintCode: string;
	blueprintVersion: string;
	customerName?: string;
	contactEmail?: string;
	status: SiteOperationStatus;
	checklist: HandoverChecklistItem[];
	createdAt: number;
	updatedAt: number;
	liveAt?: number;
}

export type UpgradeWaveStatus =
	| "planned"
	| "running"
	| "completed"
	| "completed_with_conflicts"
	| "failed";

export type UpgradeSiteStatus = "pending" | "upgraded" | "conflict" | "failed";

export interface UpgradeWaveSite {
	siteId: string;
	siteCode?: string;
	status: UpgradeSiteStatus;
	/** Human-readable outcome / failure reason for the operator. */
	detail?: string;
	/** Core defaults added for this site during the wave. */
	addedDefaults?: { objectType: string; key: string }[];
	/** Core defaults colliding with customer customization (kept). */
	conflicts?: {
		objectType: string;
		key: string;
		coreType: string;
		customerType: string;
	}[];
	/** Customization snapshot verified intact after the merge. */
	customizationsIntact?: boolean;
	differences?: string[];
}

/**
 * A CORE/pack upgrade wave over a batch of customer sites (SOPS-05).
 * `coreDefaults` are the new core field definitions shipped with the
 * target version; `siteDefaults` optionally adds per-site defaults
 * (e.g. blueprint-specific fields) on top of the shared set.
 */
export interface UpgradeWave {
	id: string;
	tenantId: string;
	name: string;
	targetVersion: string;
	status: UpgradeWaveStatus;
	coreDefaults: unknown[];
	siteDefaults: Record<string, unknown[]>;
	sites: UpgradeWaveSite[];
	createdAt: number;
	updatedAt: number;
	ranAt?: number;
}
