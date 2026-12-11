/**
 * Extension SDK domain (SDK-01/02/03/05/07): the public contract a
 * customer extension is written against — plugin manifest, standard
 * hook catalog, admin extension points and the public API version
 * policy. Extensions customise a site without forking CORE: they
 * declare hooks and admin surfaces in a manifest, install per tenant,
 * and run inside the shared admin (template_admin) and event bus.
 */

export const SLUG_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
/** Permission shape shared with the rest of MER: `module.action`. */
export const PERMISSION_PATTERN =
	/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

// ── SDK-05: public API version policy ────────────────────────────────

export interface DeprecatedApiVersion {
	version: string;
	/** ISO date after which the version stops being accepted. */
	sunsetDate: string;
}

export interface PublicApiPolicy {
	currentVersion: string;
	supportedVersions: string[];
	deprecatedVersions: DeprecatedApiVersion[];
	minExtensionApiVersion: string;
}

/**
 * The version contract extensions are built against. Within one major
 * version the host only adds capability: an extension built for an
 * older minor keeps running, a deprecated minor keeps running with a
 * warning until its sunset date, and a different major (or a minor
 * newer than the host) is refused at registration time instead of
 * failing silently at runtime.
 */
export const PUBLIC_API_POLICY: PublicApiPolicy = {
	currentVersion: "1.2.0",
	supportedVersions: ["1.0.0", "1.1.0", "1.2.0"],
	deprecatedVersions: [{ version: "1.0.0", sunsetDate: "2027-06-30" }],
	minExtensionApiVersion: "1.0.0",
};

export type ApiCompatibilityStatus =
	"compatible" | "deprecated" | "incompatible";

export interface ApiCompatibility {
	status: ApiCompatibilityStatus;
	compatible: boolean;
	extensionApiVersion: string;
	currentVersion: string;
	reason: string;
	sunsetDate?: string;
}

function parseSemver(
	version: string,
): { major: number; minor: number; patch: number } | undefined {
	const match = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(version.trim());
	if (!match) return undefined;
	return {
		major: Number(match[1]),
		minor: Number(match[2]),
		patch: Number(match[3] ?? 0),
	};
}

function compareSemver(
	a: { major: number; minor: number; patch: number },
	b: { major: number; minor: number; patch: number },
): number {
	return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

/**
 * SDK-05 compatibility check for an extension's declared apiVersion
 * against PUBLIC_API_POLICY (or an explicit policy, for tests of a
 * future host). Rules, in order: unparseable version, different
 * major, below the minimum, newer minor than the host — all
 * incompatible; a deprecated minor is compatible with a warning and
 * its sunset date; everything else in range is compatible.
 */
export function checkApiCompatibility(
	extensionApiVersion: unknown,
	policy: PublicApiPolicy = PUBLIC_API_POLICY,
): ApiCompatibility {
	const raw =
		typeof extensionApiVersion === "string"
			? extensionApiVersion.trim()
			: "";
	const base = {
		extensionApiVersion: raw,
		currentVersion: policy.currentVersion,
	};
	const parsed = parseSemver(raw);
	const current = parseSemver(policy.currentVersion)!;
	const minimum = parseSemver(policy.minExtensionApiVersion)!;
	if (!parsed) {
		return {
			...base,
			status: "incompatible",
			compatible: false,
			reason: `apiVersion "${raw}" is not a valid semver (e.g. ${policy.currentVersion})`,
		};
	}
	if (parsed.major !== current.major) {
		return {
			...base,
			status: "incompatible",
			compatible: false,
			reason: `apiVersion ${raw} has a different major version than the current public API ${policy.currentVersion}; the extension must upgrade to major ${current.major} before it can be installed`,
		};
	}
	if (compareSemver(parsed, minimum) < 0) {
		return {
			...base,
			status: "incompatible",
			compatible: false,
			reason: `apiVersion ${raw} is lower than the minimum version ${policy.minExtensionApiVersion} still supported`,
		};
	}
	if (parsed.minor > current.minor) {
		return {
			...base,
			status: "incompatible",
			compatible: false,
			reason: `apiVersion ${raw} is newer than the current public API ${policy.currentVersion}; the extension needs a newer host`,
		};
	}
	const deprecated = policy.deprecatedVersions.find((entry) => {
		const candidate = parseSemver(entry.version);
		return (
			candidate !== undefined &&
			candidate.major === parsed.major &&
			candidate.minor === parsed.minor
		);
	});
	if (deprecated) {
		return {
			...base,
			status: "deprecated",
			compatible: true,
			sunsetDate: deprecated.sunsetDate,
			reason: `apiVersion ${raw} is deprecated; it still runs but support ends after ${deprecated.sunsetDate}; upgrade to ${policy.currentVersion}`,
		};
	}
	return {
		...base,
		status: "compatible",
		compatible: true,
		reason:
			parsed.minor < current.minor
				? `apiVersion ${raw} is older than ${policy.currentVersion} but has the same major version, so it remains compatible`
				: `apiVersion ${raw} is compatible with public API ${policy.currentVersion}`,
	};
}

// ── SDK-01: standard hook catalog ────────────────────────────────────

export interface StandardHook {
	name: string;
	description: string;
	/** before* hooks may return { block: true, reason } to stop the action. */
	blockable: boolean;
}

/**
 * The standard events an extension may subscribe to. Object hooks fire
 * around create/update/delete of a domain object (payload carries
 * objectType + object); domain hooks fire on named business events.
 * Only hooks declared in the plugin manifest can be subscribed.
 */
export const STANDARD_HOOKS: readonly StandardHook[] = [
	{
		name: "beforeCreate",
		description: "Before an object is created; the handler can block creation",
		blockable: true,
	},
	{
		name: "afterCreate",
		description: "After an object has been created",
		blockable: false,
	},
	{
		name: "beforeUpdate",
		description: "Before an object is updated; the handler can block the update",
		blockable: true,
	},
	{
		name: "afterUpdate",
		description: "After an object has been updated",
		blockable: false,
	},
	{
		name: "beforeDelete",
		description: "Before an object is deleted; the handler can block deletion",
		blockable: true,
	},
	{
		name: "afterDelete",
		description: "After an object has been deleted",
		blockable: false,
	},
	{
		name: "orderCreated",
		description: "A new order was created",
		blockable: false,
	},
	{
		name: "orderPaid",
		description: "An order was paid",
		blockable: false,
	},
	{
		name: "entryPublished",
		description: "A CMS content entry was published",
		blockable: false,
	},
	{
		name: "siteProvisioned",
		description: "A customer site is provisioned from a blueprint",
		blockable: false,
	},
] as const;

export const STANDARD_HOOK_NAMES: readonly string[] = STANDARD_HOOKS.map(
	(hook) => hook.name,
);

export function isBlockableHook(name: string): boolean {
	return STANDARD_HOOKS.some((hook) => hook.name === name && hook.blockable);
}

/** What a before* handler returns to stop the pending action. */
export interface HookBlock {
	block: true;
	reason: string;
}

export interface HookContext {
	tenantId: string;
	hook: string;
	pluginCode: string;
}

export type HookHandler = (
	payload: unknown,
	context: HookContext,
) => unknown | HookBlock | Promise<unknown | HookBlock>;

// ── SDK-02/03: plugin manifest + admin extension points ─────────────

export const ADMIN_EXTENSION_TYPES = [
	"menu",
	"screen",
	"action",
	"widget",
] as const;
export type AdminExtensionType = (typeof ADMIN_EXTENSION_TYPES)[number];

/**
 * One admin surface an extension contributes. `component` names a
 * template_admin component/screen the shared admin renders — an
 * extension never ships its own admin shell.
 */
export interface AdminExtension {
	type: AdminExtensionType;
	key: string;
	label: string;
	path?: string;
	component?: string;
	order?: number;
}

export interface PluginManifest {
	code: string;
	name: string;
	version: string;
	/** Public API version the extension was built against (SDK-05). */
	apiVersion: string;
	description?: string;
	hooks: string[];
	adminExtensions: AdminExtension[];
	permissions: string[];
}

/** A registered plugin: the manifest plus registry bookkeeping. */
export interface Plugin extends PluginManifest {
	tenantId: string;
	compatibility: ApiCompatibilityStatus;
	registeredBy?: string;
	createdAt: number;
	updatedAt: number;
}

export type PluginInstallStatus = "installed" | "disabled";

/**
 * Per-tenant installation state. Uninstalling removes this record
 * only — the plugin registration (and any data it wrote) stays, so
 * reinstalling restores the extension as it was.
 */
export interface PluginInstall {
	tenantId: string;
	pluginCode: string;
	status: PluginInstallStatus;
	installedBy?: string;
	installedAt: number;
	updatedAt: number;
}

/** An admin extension as aggregated for one tenant (SDK-02). */
export interface TenantAdminExtension extends AdminExtension {
	pluginCode: string;
}

// ── SDK-07: sample extension ─────────────────────────────────────────

/**
 * Complete sample manifest (see docs/extension-sdk.md): a loyalty
 * badge that reacts to new orders and adds a menu + dashboard widget
 * to the shared admin. Registering and installing it must always work
 * against the current PUBLIC_API_POLICY.
 */
export const SAMPLE_EXTENSION: PluginManifest = {
	code: "sample-loyalty-badge",
	name: "Loyalty badge (sample)",
	version: "1.0.0",
	apiVersion: PUBLIC_API_POLICY.currentVersion,
	description:
		"Sample extension: attach a loyalty badge on new orders and add a widget to the admin dashboard.",
	hooks: ["orderCreated", "afterCreate"],
	adminExtensions: [
		{
			type: "menu",
			key: "loyalty-badge",
			label: "Loyal customers",
			path: "/admin/extensions/loyalty-badge",
			order: 90,
		},
		{
			type: "widget",
			key: "loyalty-badge-summary",
			label: "Loyal customer overview",
			component: "template_admin/widgets/stat-card",
			order: 10,
		},
	],
	permissions: ["customer-crm.read", "pos-sales.read"],
};
