import type { Plugin, PluginInstall } from "../domain/extension-sdk";

/**
 * Storage contract for extension-sdk. Plugin registrations and
 * per-tenant installs are keyed by tenant first: another tenant's
 * plugin is simply not found (404), never leaked across sites. The
 * in-memory store is registered through registerPersistentStore so
 * registrations/installs survive API restarts via the snapshot
 * registry. Hook handlers are code, not data, so they live in the
 * service process and are re-registered on boot by the extension.
 */
export interface ExtensionSdkStore {
	insertPlugin(plugin: Plugin): void;
	getPlugin(tenantId: string, code: string): Plugin | undefined;
	listPlugins(tenantId: string): Plugin[];
	upsertInstall(install: PluginInstall): void;
	getInstall(tenantId: string, pluginCode: string): PluginInstall | undefined;
	listInstalls(tenantId: string): PluginInstall[];
	deleteInstall(tenantId: string, pluginCode: string): void;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory ExtensionSdkStore keyed by tenant. Returns copies. */
export class InMemoryExtensionSdkStore implements ExtensionSdkStore {
	private readonly plugins = new Map<string, Map<string, Plugin>>();
	private readonly installs = new Map<string, Map<string, PluginInstall>>();

	insertPlugin(plugin: Plugin): void {
		const key = tenantKey(plugin.tenantId);
		const byCode = this.plugins.get(key) ?? new Map();
		byCode.set(plugin.code, clone(plugin));
		this.plugins.set(key, byCode);
	}

	getPlugin(tenantId: string, code: string): Plugin | undefined {
		const found = this.plugins.get(tenantKey(tenantId))?.get(code);
		return found ? clone(found) : undefined;
	}

	listPlugins(tenantId: string): Plugin[] {
		return [...(this.plugins.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}

	upsertInstall(install: PluginInstall): void {
		const key = tenantKey(install.tenantId);
		const byCode = this.installs.get(key) ?? new Map();
		byCode.set(install.pluginCode, clone(install));
		this.installs.set(key, byCode);
	}

	getInstall(
		tenantId: string,
		pluginCode: string,
	): PluginInstall | undefined {
		const found = this.installs.get(tenantKey(tenantId))?.get(pluginCode);
		return found ? clone(found) : undefined;
	}

	listInstalls(tenantId: string): PluginInstall[] {
		return [
			...(this.installs.get(tenantKey(tenantId))?.values() ?? []),
		].map(clone);
	}

	deleteInstall(tenantId: string, pluginCode: string): void {
		this.installs.get(tenantKey(tenantId))?.delete(pluginCode);
	}
}
