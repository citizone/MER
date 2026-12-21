import { Module } from "@nestjs/common";
import {
	AuditStore,
	registerEntitlementChecker,
	registerPersistentStore,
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
	],
	exports: [
		PlatformCoreService,
		PackageEntitlementsService,
		InMemoryPlatformCoreStore,
	],
})
export class PlatformCoreModule {}
