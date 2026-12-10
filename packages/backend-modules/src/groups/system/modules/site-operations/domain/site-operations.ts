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
export const HANDOVER_CHECKLIST: readonly { key: string; label: string }[] = [
	{ key: "domain-tro-ve-he-thong", label: "Domain đã trỏ về hệ thống" },
	{ key: "ssl", label: "SSL đã cấp và hoạt động" },
	{ key: "tai-khoan-admin-khach", label: "Tài khoản admin khách đã bàn giao" },
	{ key: "noi-dung-mau-da-ra-soat", label: "Nội dung mẫu đã rà soát/thay thế" },
	{ key: "theme-theo-figma", label: "Theme/giao diện khớp Figma đã duyệt" },
	{ key: "api-key-frontend", label: "API key frontend đã cấp cho site" },
	{ key: "sao-luu-dau-tien", label: "Sao lưu đầu tiên đã chạy" },
	{ key: "dao-tao-khach", label: "Đã đào tạo khách vận hành" },
];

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
