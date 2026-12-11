import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import {
	ADMIN_EXTENSION_TYPES,
	PERMISSION_PATTERN,
	PUBLIC_API_POLICY,
	SEMVER_PATTERN,
	SLUG_PATTERN,
	STANDARD_HOOKS,
	STANDARD_HOOK_NAMES,
	checkApiCompatibility,
	isBlockableHook,
	type AdminExtension,
	type AdminExtensionType,
	type ApiCompatibility,
	type HookHandler,
	type Plugin,
	type PluginInstall,
	type PluginManifest,
	type PublicApiPolicy,
	type StandardHook,
	type TenantAdminExtension,
} from "../domain/extension-sdk";
import type { ExtensionSdkStore } from "./extension-sdk-store";

export interface ExtensionSdkServiceDeps {
	audit?: AuditStore;
	/** Policy override for tests of a future host; defaults to the live one. */
	policy?: PublicApiPolicy;
	now?: () => number;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface RegisterPluginInput {
	code?: unknown;
	name?: unknown;
	version?: unknown;
	apiVersion?: unknown;
	description?: unknown;
	hooks?: unknown;
	adminExtensions?: unknown;
	permissions?: unknown;
}

export interface InstalledPlugin {
	plugin: Plugin;
	install: PluginInstall;
}

export interface HookHandlerResult {
	pluginCode: string;
	status: "ok" | "error" | "blocked";
	/** Handler return value (absent for a block, which uses reason). */
	value?: unknown;
	error?: string;
	reason?: string;
}

export interface EmitResult {
	tenantId: string;
	hook: string;
	blocked: boolean;
	blockedBy?: string;
	blockReason?: string;
	results: HookHandlerResult[];
}

interface RegisteredHandler {
	tenantId: string;
	hook: string;
	pluginCode: string;
	handler: HookHandler;
	sequence: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Extension SDK service (SDK-01/02/03/05/07).
 *
 * - SDK-05: the public API policy and compatibility check gate every
 *   plugin registration — an incompatible apiVersion is refused up
 *   front, a deprecated one registers with its status recorded.
 * - SDK-03: plugins register a manifest per tenant, then install /
 *   disable / enable / uninstall per tenant. Uninstall removes only
 *   the install record; the registration stays for reinstall.
 * - SDK-01: code subscribes handlers with on() — only for a plugin
 *   installed and enabled for that tenant and only for hooks the
 *   manifest declared. emit() runs handlers in registration order,
 *   isolates handler errors into the result, and honours a before*
 *   handler's { block: true, reason }.
 * - SDK-02: getAdminExtensions aggregates menu/screen/action/widget
 *   declarations from installed+enabled plugins so the shared admin
 *   builds its surfaces from configuration.
 *
 * Every input is validated at the boundary with ALL field errors
 * reported together (VALIDATION_FAILED + details.fields), and every
 * lookup is tenant-scoped: another tenant's plugin is a 404.
 */
export class ExtensionSdkService {
	private readonly handlers: RegisteredHandler[] = [];
	private handlerSequence = 0;

	constructor(
		private readonly store: ExtensionSdkStore,
		private readonly deps: ExtensionSdkServiceDeps = {},
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	private policy(): PublicApiPolicy {
		return this.deps.policy ?? PUBLIC_API_POLICY;
	}

	// ── SDK-05: policy ───────────────────────────────────────────────

	getPolicy(): PublicApiPolicy {
		return structuredClone(this.policy());
	}

	checkCompatibility(extensionApiVersion: unknown): ApiCompatibility {
		return checkApiCompatibility(extensionApiVersion, this.policy());
	}

	// ── SDK-01: hook catalog ─────────────────────────────────────────

	listHooks(): StandardHook[] {
		return STANDARD_HOOKS.map((hook) => ({ ...hook }));
	}

	// ── SDK-03: plugin registry + install lifecycle ─────────────────

	registerPlugin(
		tenantId: string,
		input: RegisterPluginInput,
		options: CallOptions = {},
	): Plugin {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const manifest = this.validateManifest(input, validator);
		validator.throwIfInvalid();

		if (this.store.getPlugin(tenant, manifest.code)) {
			throw new ApiError(
				"PLUGIN_EXISTS",
				`Plugin ${manifest.code} is already registered in this site`,
				409,
				{ code: manifest.code },
			);
		}
		const now = this.now();
		const plugin: Plugin = {
			...manifest,
			tenantId: tenant,
			compatibility: this.checkCompatibility(manifest.apiVersion).status,
			registeredBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertPlugin(plugin);
		this.audit(
			tenant,
			options,
			"extension-sdk.plugin-registered",
			plugin.code,
			{
				code: plugin.code,
				version: plugin.version,
				apiVersion: plugin.apiVersion,
				compatibility: plugin.compatibility,
			},
		);
		return plugin;
	}

	listPlugins(tenantId: string): Plugin[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listPlugins(tenant)
			.sort((a, b) => a.code.localeCompare(b.code));
	}

	getPlugin(tenantId: string, code: string): Plugin {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const plugin = this.store.getPlugin(
			tenant,
			assertNonEmptyString(code, "code"),
		);
		if (!plugin) {
			throw new ApiError(
				"PLUGIN_NOT_FOUND",
				`Plugin ${code} does not exist in this site`,
				404,
				{ code },
			);
		}
		return plugin;
	}

	installPlugin(
		tenantId: string,
		code: string,
		options: CallOptions = {},
	): InstalledPlugin {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const plugin = this.getPlugin(tenant, code);
		const existing = this.store.getInstall(tenant, plugin.code);
		if (existing) return { plugin, install: existing };
		const now = this.now();
		const install: PluginInstall = {
			tenantId: tenant,
			pluginCode: plugin.code,
			status: "installed",
			installedBy: options.actorId,
			installedAt: now,
			updatedAt: now,
		};
		this.store.upsertInstall(install);
		this.audit(
			tenant,
			options,
			"extension-sdk.plugin-installed",
			plugin.code,
			{
				code: plugin.code,
				version: plugin.version,
			},
		);
		return { plugin, install };
	}

	uninstallPlugin(
		tenantId: string,
		code: string,
		options: CallOptions = {},
	): { plugin: Plugin; uninstalled: boolean } {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const plugin = this.getPlugin(tenant, code);
		const existing = this.store.getInstall(tenant, plugin.code);
		if (!existing) return { plugin, uninstalled: false };
		// Only the install record goes; the registration (and whatever
		// data the plugin wrote) is retained for a later reinstall.
		this.store.deleteInstall(tenant, plugin.code);
		this.audit(
			tenant,
			options,
			"extension-sdk.plugin-uninstalled",
			plugin.code,
			{ code: plugin.code },
		);
		return { plugin, uninstalled: true };
	}

	disablePlugin(
		tenantId: string,
		code: string,
		options: CallOptions = {},
	): InstalledPlugin {
		return this.setInstallStatus(tenantId, code, "disabled", options);
	}

	enablePlugin(
		tenantId: string,
		code: string,
		options: CallOptions = {},
	): InstalledPlugin {
		return this.setInstallStatus(tenantId, code, "installed", options);
	}

	listInstalled(tenantId: string): InstalledPlugin[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listInstalls(tenant)
			.map((install) => ({
				install,
				plugin: this.store.getPlugin(tenant, install.pluginCode)!,
			}))
			.filter((entry) => entry.plugin !== undefined)
			.sort((a, b) => a.plugin.code.localeCompare(b.plugin.code));
	}

	private setInstallStatus(
		tenantId: string,
		code: string,
		status: PluginInstall["status"],
		options: CallOptions,
	): InstalledPlugin {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const plugin = this.getPlugin(tenant, code);
		const existing = this.store.getInstall(tenant, plugin.code);
		if (!existing) {
			throw new ApiError(
				"PLUGIN_NOT_INSTALLED",
				`Plugin ${plugin.code} is not installed for this site`,
				409,
				{ code: plugin.code },
			);
		}
		if (existing.status === status) return { plugin, install: existing };
		const install: PluginInstall = {
			...existing,
			status,
			updatedAt: this.now(),
		};
		this.store.upsertInstall(install);
		this.audit(
			tenant,
			options,
			status === "disabled"
				? "extension-sdk.plugin-disabled"
				: "extension-sdk.plugin-enabled",
			plugin.code,
			{ code: plugin.code },
		);
		return { plugin, install };
	}

	private isInstalledAndEnabled(tenant: string, pluginCode: string): boolean {
		return (
			this.store.getInstall(tenant, pluginCode)?.status === "installed"
		);
	}

	// ── SDK-01: hook subscription + emit ─────────────────────────────

	/**
	 * Subscribes a code handler. The plugin must be installed and
	 * enabled for the tenant and must have declared the hook in its
	 * manifest — an extension cannot listen to events it did not
	 * declare. Returns an unsubscribe function.
	 */
	on(
		tenantId: string,
		hook: string,
		pluginCode: string,
		handler: HookHandler,
	): () => void {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		if (!STANDARD_HOOK_NAMES.includes(hook)) {
			validator.add(
				"hook",
				"UNKNOWN_HOOK",
				`hook must be one of: ${STANDARD_HOOK_NAMES.join(", ")}`,
			);
		}
		if (typeof handler !== "function") {
			validator.add("handler", "INVALID_HANDLER", "handler must be a function");
		}
		validator.throwIfInvalid();

		const plugin = this.getPlugin(tenant, pluginCode);
		if (!plugin.hooks.includes(hook)) {
			throw new ApiError(
				"HOOK_NOT_DECLARED",
				`Plugin ${plugin.code} does not declare hook ${hook} in the manifest`,
				422,
				{ code: plugin.code, hook, declaredHooks: plugin.hooks },
			);
		}
		if (!this.isInstalledAndEnabled(tenant, plugin.code)) {
			throw new ApiError(
				"PLUGIN_NOT_ENABLED",
				`Plugin ${plugin.code} is not installed or is disabled for this site, so it cannot register a handler`,
				409,
				{ code: plugin.code, hook },
			);
		}
		const entry: RegisteredHandler = {
			tenantId: tenant,
			hook,
			pluginCode: plugin.code,
			handler,
			sequence: this.handlerSequence++,
		};
		this.handlers.push(entry);
		return () => {
			const index = this.handlers.indexOf(entry);
			if (index >= 0) this.handlers.splice(index, 1);
		};
	}

	/**
	 * Runs every handler subscribed to the hook for this tenant, in
	 * registration order. Handlers of plugins disabled or uninstalled
	 * since subscribing are skipped. A throwing handler is isolated:
	 * its error lands in the result and the remaining handlers still
	 * run. A before* handler returning { block: true, reason } stops
	 * the chain and marks the emit blocked.
	 */
	async emit(
		tenantId: string,
		hook: string,
		payload: unknown,
	): Promise<EmitResult> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		if (!STANDARD_HOOK_NAMES.includes(hook)) {
			throw new ApiError(
				"UNKNOWN_HOOK",
				`hook must be one of: ${STANDARD_HOOK_NAMES.join(", ")}`,
				400,
				{
					fields: [
						{
							field: "hook",
							code: "UNKNOWN_HOOK",
							message: `hook ${hook} does not have in the standard hook catalog`,
						},
					],
				},
			);
		}
		const result: EmitResult = {
			tenantId: tenant,
			hook,
			blocked: false,
			results: [],
		};
		const chain = this.handlers
			.filter((entry) => entry.tenantId === tenant && entry.hook === hook)
			.sort((a, b) => a.sequence - b.sequence);
		for (const entry of chain) {
			if (!this.isInstalledAndEnabled(tenant, entry.pluginCode)) continue;
			try {
				const value = await entry.handler(payload, {
					tenantId: tenant,
					hook,
					pluginCode: entry.pluginCode,
				});
				if (
					isBlockableHook(hook) &&
					isRecord(value) &&
					value.block === true
				) {
					const reason =
						typeof value.reason === "string" && value.reason.trim()
							? value.reason.trim()
							: `Plugin ${entry.pluginCode} blocked ${hook}`;
					result.results.push({
						pluginCode: entry.pluginCode,
						status: "blocked",
						reason,
					});
					result.blocked = true;
					result.blockedBy = entry.pluginCode;
					result.blockReason = reason;
					break;
				}
				result.results.push({
					pluginCode: entry.pluginCode,
					status: "ok",
					...(value !== undefined ? { value } : {}),
				});
			} catch (error) {
				result.results.push({
					pluginCode: entry.pluginCode,
					status: "error",
					error:
						error instanceof Error ? error.message : String(error),
				});
			}
		}
		return result;
	}

	// ── SDK-02: admin extension aggregation ──────────────────────────

	getAdminExtensions(tenantId: string): TenantAdminExtension[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const typeOrder: Record<AdminExtensionType, number> = {
			menu: 0,
			screen: 1,
			action: 2,
			widget: 3,
		};
		return this.listInstalled(tenant)
			.filter((entry) => entry.install.status === "installed")
			.flatMap((entry) =>
				entry.plugin.adminExtensions.map((extension) => ({
					...extension,
					pluginCode: entry.plugin.code,
				})),
			)
			.sort(
				(a, b) =>
					typeOrder[a.type] - typeOrder[b.type] ||
					(a.order ?? 0) - (b.order ?? 0) ||
					a.key.localeCompare(b.key) ||
					a.pluginCode.localeCompare(b.pluginCode),
			);
	}

	// ── Manifest validation (every field error reported together) ───

	private validateManifest(
		input: RegisterPluginInput,
		validator: FieldValidator,
	): PluginManifest {
		const code = typeof input?.code === "string" ? input.code.trim() : "";
		if (!SLUG_PATTERN.test(code)) {
			validator.add(
				"code",
				"INVALID_SLUG",
				"code must be a slug of lowercase letters, digits and dashes (e.g. loyalty-badge)",
			);
		}
		const name = typeof input?.name === "string" ? input.name.trim() : "";
		if (!name) validator.add("name", "REQUIRED", "name is required");

		const version =
			typeof input?.version === "string" ? input.version.trim() : "";
		if (!SEMVER_PATTERN.test(version)) {
			validator.add(
				"version",
				"INVALID_SEMVER",
				"version must be a semver version (e.g. 1.0.0)",
			);
		}

		const apiVersion =
			typeof input?.apiVersion === "string"
				? input.apiVersion.trim()
				: "";
		if (!apiVersion) {
			validator.add("apiVersion", "REQUIRED", "apiVersion is required");
		} else {
			const compatibility = this.checkCompatibility(apiVersion);
			if (!compatibility.compatible) {
				validator.add(
					"apiVersion",
					"API_INCOMPATIBLE",
					compatibility.reason,
				);
			}
		}

		let description: string | undefined;
		if (input?.description !== undefined && input.description !== null) {
			if (typeof input.description !== "string") {
				validator.add(
					"description",
					"INVALID_TYPE",
					"description must be a string",
				);
			} else if (input.description.trim()) {
				description = input.description.trim();
			}
		}

		const hooks = this.validateHooks(input?.hooks, validator);
		const adminExtensions = this.validateAdminExtensions(
			input?.adminExtensions,
			validator,
		);
		const permissions = this.validatePermissions(
			input?.permissions,
			validator,
		);

		return {
			code,
			name,
			version,
			apiVersion,
			...(description ? { description } : {}),
			hooks,
			adminExtensions,
			permissions,
		};
	}

	private validateHooks(raw: unknown, validator: FieldValidator): string[] {
		if (raw === undefined || raw === null) return [];
		if (!Array.isArray(raw)) {
			validator.add(
				"hooks",
				"INVALID_TYPE",
				"hooks must be an array of hook names",
			);
			return [];
		}
		const hooks: string[] = [];
		raw.forEach((entry, index) => {
			if (
				typeof entry !== "string" ||
				!STANDARD_HOOK_NAMES.includes(entry)
			) {
				validator.add(
					`hooks[${index}]`,
					"UNKNOWN_HOOK",
					`hooks[${index}] must be one of: ${STANDARD_HOOK_NAMES.join(", ")}`,
				);
			} else if (hooks.includes(entry)) {
				validator.add(
					`hooks[${index}]`,
					"DUPLICATE_HOOK",
					`hook ${entry} is declared more than once`,
				);
			} else {
				hooks.push(entry);
			}
		});
		return hooks;
	}

	private validateAdminExtensions(
		raw: unknown,
		validator: FieldValidator,
	): AdminExtension[] {
		if (raw === undefined || raw === null) return [];
		if (!Array.isArray(raw)) {
			validator.add(
				"adminExtensions",
				"INVALID_TYPE",
				"adminExtensions must be an array of admin extension points",
			);
			return [];
		}
		const extensions: AdminExtension[] = [];
		const seen = new Set<string>();
		raw.forEach((entry, index) => {
			const field = `adminExtensions[${index}]`;
			if (!isRecord(entry)) {
				validator.add(field, "INVALID_TYPE", `${field} must be an object`);
				return;
			}
			const type = entry.type as AdminExtensionType;
			if (!ADMIN_EXTENSION_TYPES.includes(type)) {
				validator.add(
					`${field}.type`,
					"INVALID_ENUM",
					`${field}.type must be one of: ${ADMIN_EXTENSION_TYPES.join(", ")}`,
				);
			}
			const key = typeof entry.key === "string" ? entry.key.trim() : "";
			if (!SLUG_PATTERN.test(key)) {
				validator.add(
					`${field}.key`,
					"INVALID_SLUG",
					`${field}.key must be a slug of lowercase letters, digits and dashes`,
				);
			} else if (seen.has(`${type}:${key}`)) {
				validator.add(
					`${field}.key`,
					"DUPLICATE_KEY",
					`extension point ${type}:${key} is declared more than once`,
				);
			} else {
				seen.add(`${type}:${key}`);
			}
			const label =
				typeof entry.label === "string" ? entry.label.trim() : "";
			if (!label) {
				validator.add(
					`${field}.label`,
					"REQUIRED",
					`${field}.label is required`,
				);
			}
			let path: string | undefined;
			if (entry.path !== undefined && entry.path !== null) {
				if (
					typeof entry.path !== "string" ||
					!entry.path.startsWith("/")
				) {
					validator.add(
						`${field}.path`,
						"INVALID_PATH",
						`${field}.path must start with /`,
					);
				} else {
					path = entry.path.trim();
				}
			}
			if (type === "menu" && !path) {
				validator.add(
					`${field}.path`,
					"REQUIRED",
					`${field}.path is required for menu`,
				);
			}
			let component: string | undefined;
			if (entry.component !== undefined && entry.component !== null) {
				if (
					typeof entry.component !== "string" ||
					!entry.component.trim()
				) {
					validator.add(
						`${field}.component`,
						"INVALID_TYPE",
						`${field}.component must be a template_admin component name`,
					);
				} else {
					component = entry.component.trim();
				}
			}
			if ((type === "screen" || type === "widget") && !component) {
				validator.add(
					`${field}.component`,
					"REQUIRED",
					`${field}.component is required for ${type} (component template_admin)`,
				);
			}
			let order: number | undefined;
			if (entry.order !== undefined && entry.order !== null) {
				if (
					typeof entry.order !== "number" ||
					!Number.isFinite(entry.order)
				) {
					validator.add(
						`${field}.order`,
						"INVALID_TYPE",
						`${field}.order must be a number`,
					);
				} else {
					order = entry.order;
				}
			}
			extensions.push({
				type,
				key,
				label,
				...(path ? { path } : {}),
				...(component ? { component } : {}),
				...(order !== undefined ? { order } : {}),
			});
		});
		return extensions;
	}

	private validatePermissions(
		raw: unknown,
		validator: FieldValidator,
	): string[] {
		if (raw === undefined || raw === null) return [];
		if (!Array.isArray(raw)) {
			validator.add(
				"permissions",
				"INVALID_TYPE",
				"permissions must be an array permissions in the form module.hanh-dong",
			);
			return [];
		}
		const permissions: string[] = [];
		raw.forEach((entry, index) => {
			if (typeof entry !== "string" || !PERMISSION_PATTERN.test(entry)) {
				validator.add(
					`permissions[${index}]`,
					"INVALID_PERMISSION",
					`permissions[${index}] must be in the form module.hanh-dong (e.g. customer-crm.read)`,
				);
			} else if (!permissions.includes(entry)) {
				permissions.push(entry);
			}
		});
		return permissions;
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "extension-sdk",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
