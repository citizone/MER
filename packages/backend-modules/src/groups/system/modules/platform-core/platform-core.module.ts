import { Module } from "@nestjs/common";
import {
	AuditStore,
	DATABASE,
	registerEntitlementChecker,
	registerPersistentStore,
	createStructuredLogger,
	registerSettingsReader,
} from "@mer/backend-platform";
import { CustomerCrmModule } from "../../../sales/modules/customer-crm/customer-crm.module";
import { CustomerCrmService } from "../../../sales/modules/customer-crm/application/customer-crm.service";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { PlatformAdminModule } from "../platform-admin/platform-admin.module";
import { PlatformAdminService } from "../platform-admin/application/platform-admin.service";
import { InMemoryPlatformCoreStore } from "./application/platform-core-store";
import { PlatformCoreService } from "./application/platform-core.service";
import { PackageEntitlementsService } from "./application/package-entitlements.service";
import { PlatformCoreController } from "./presentation/http/platform-core.controller";
import { PlatformFeatureFlagsController } from "./presentation/http/platform-feature-flags.controller";
import { PackageEntitlementsController } from "./presentation/http/package-entitlements.controller";
import {
	SettingsService,
	type SettingChange,
} from "./application/settings.service";
import { SettingsController } from "./presentation/http/settings.controller";

interface SettingsDatabase {
	query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

const SETTINGS_UPSERT_SQL = `INSERT INTO mer_settings (
	scope_type, scope_id, module, key, value, value_type, version,
	updated_by, updated_at
) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,to_timestamp($9 / 1000.0))
ON CONFLICT (scope_type, scope_id, key) DO UPDATE SET
	module = EXCLUDED.module,
	value = EXCLUDED.value,
	value_type = EXCLUDED.value_type,
	version = EXCLUDED.version,
	updated_by = EXCLUDED.updated_by,
	updated_at = EXCLUDED.updated_at
WHERE mer_settings.version < EXCLUDED.version`;

const SETTINGS_DELETE_SQL = `DELETE FROM mer_settings
WHERE scope_type = $1 AND scope_id = $2 AND key = $3`;

const SETTINGS_HISTORY_SQL = `INSERT INTO mer_settings_history (
	id, scope_type, scope_id, module, key, action, before, after,
	actor_id, version, created_at
) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,to_timestamp($11 / 1000.0))
ON CONFLICT (id) DO NOTHING`;

/**
 * Mirrors setting changes into mer_settings / mer_settings_history
 * (migration 020) when a database is wired. The snapshot store stays
 * the read source; a mirror failure is logged, never fails the
 * request, and the next change re-upserts the current value.
 */
function createSettingsMirror(
	db: SettingsDatabase | undefined,
): ((change: SettingChange) => void) | undefined {
	if (!db || typeof db.query !== "function") return undefined;
	return (change) => {
		const { record, history, effective } = change;
		void (async () => {
			if (record) {
				await db.query(SETTINGS_UPSERT_SQL, [
					record.scopeType,
					record.scopeId,
					record.module,
					record.key,
					JSON.stringify(record.value),
					effective.type,
					record.version,
					record.updatedBy ?? null,
					record.updatedAt,
				]);
			} else {
				await db.query(SETTINGS_DELETE_SQL, [
					history.scopeType,
					history.scopeId,
					history.key,
				]);
			}
			await db.query(SETTINGS_HISTORY_SQL, [
				history.id,
				history.scopeType,
				history.scopeId,
				history.module,
				history.key,
				history.action,
				JSON.stringify(history.before),
				JSON.stringify(history.after),
				history.actorId ?? null,
				history.version,
				history.createdAt,
			]);
		})().catch((error) => {
			createStructuredLogger(undefined, {
				service: "platform-core-settings",
			}).error("settings mirror failed", {
				error: error instanceof Error ? error.message : String(error),
				key: history.key,
			});
		});
	};
}

/**
 * MER Platform Core (PLAT): the framework kernel — module manifest
 * registry, dependency resolution and per-site enable/disable.
 * Manifests derive from the module catalog; enablement state is
 * persistent through the snapshot registry, so toggling a module
 * for a site survives restarts and never touches module data.
 *
 * Platform P0 adds package entitlements + the solution composer:
 * the tenant's package tier resolves from the platform-admin tenant
 * registry (single source of truth), saved solutions with a contact
 * capture a real CRM lead, and the entitlement checker is registered
 * for the session guard (enforced only when the operator sets
 * MER_ENTITLEMENT_ENFORCEMENT=on).
 */
@Module({
	imports: [AuditActivityModule, PlatformAdminModule, CustomerCrmModule],
	controllers: [
		PlatformCoreController,
		PlatformFeatureFlagsController,
		PackageEntitlementsController,
		SettingsController,
	],
	providers: [
		{
			provide: InMemoryPlatformCoreStore,
			useFactory: () =>
				registerPersistentStore(
					"platform-core:InMemoryPlatformCoreStore",
					new InMemoryPlatformCoreStore(),
				),
		},
		{
			provide: PlatformCoreService,
			inject: [InMemoryPlatformCoreStore, AuditStore],
			useFactory: (store: InMemoryPlatformCoreStore, audit: AuditStore) =>
				new PlatformCoreService(store, { audit }),
		},
		{
			provide: PackageEntitlementsService,
			inject: [
				InMemoryPlatformCoreStore,
				AuditStore,
				PlatformAdminService,
				CustomerCrmService,
			],
			useFactory: (
				store: InMemoryPlatformCoreStore,
				audit: AuditStore,
				platformAdmin: PlatformAdminService,
				crm: CustomerCrmService,
			) => {
				const service = new PackageEntitlementsService(store, {
					audit,
					tenantTier: platformAdmin,
					crm,
				});
				registerEntitlementChecker((tenantId, slug) =>
					service.guardDecision(tenantId, slug),
				);
				return service;
			},
		},
		{
			provide: SettingsService,
			inject: [
				InMemoryPlatformCoreStore,
				AuditStore,
				{ token: DATABASE, optional: true },
			],
			useFactory: (
				store: InMemoryPlatformCoreStore,
				audit: AuditStore,
				db?: SettingsDatabase,
			) => {
				const service = new SettingsService(store, {
					audit,
					mirror: createSettingsMirror(db),
				});
				registerSettingsReader(service.reader);
				return service;
			},
		},
	],
	exports: [
		PlatformCoreService,
		PackageEntitlementsService,
		SettingsService,
		InMemoryPlatformCoreStore,
	],
})
export class PlatformCoreModule {}
