import assert from "node:assert/strict";
import test from "node:test";
import {
	AuditStore,
	verifyAuditChain,
} from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PlatformCoreService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core.service";
import { PackageEntitlementsService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/package-entitlements.service";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import type { ModuleManifest } from "../../packages/backend-modules/src/groups/system/modules/platform-core/domain/platform-core";
import { ContentCmsService } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms.service";
import { InMemoryContentCmsStore } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms-store";
import { ClassifiedsService } from "../../packages/backend-modules/src/groups/system/modules/classifieds/application/classifieds.service";
import { InMemoryClassifiedsStore } from "../../packages/backend-modules/src/groups/system/modules/classifieds/application/classifieds-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ACTOR = { actorId: "staff-1" };

function event(audit: AuditStore, action: string, tenant = TENANT) {
	const found = audit.query(tenant, { action }, { pageSize: 200 }).items[0];
	assert.ok(found, `audit event ${action} exists for ${tenant}`);
	return found;
}

function assertNoSecret(audit: AuditStore, secret: string, tenant = TENANT) {
	const all = audit.query(tenant, {}, { pageSize: 200 }).items;
	assert.ok(
		!JSON.stringify(all).includes(secret),
		`secret must not appear anywhere in the audit trail`,
	);
}

test("omnichannel: channel/price/policy/preorder/order/fee before-after, pickup code never logged", async () => {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
	const omni = new OmnichannelService(new InMemoryOmnichannelStore(), {
		audit,
		outbox,
		inventory,
		accounting,
		crm,
		masterPrices: { resolveMasterPrice: async () => 95_000 },
	});
	const warehouse = inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "SKU-TEE",
		quantity: 20,
	});
	const channel = omni.createChannel(
		TENANT,
		{
			type: "marketplace",
			name: "Sàn A",
			warehouseId: warehouse.id,
			stockBuffer: 2,
		},
		ACTOR,
	);
	const created = event(audit, "omni.channel-created");
	assert.equal(created.module, "omnichannel");
	assert.equal(created.actorId, "staff-1");
	assert.equal(created.after?.stockBuffer, 2);
	assert.equal(created.after?.active, true);

	omni.updateChannel(
		TENANT,
		channel.id,
		{ name: "Sàn A mới", stockBuffer: 5, active: false },
		ACTOR,
	);
	const updated = event(audit, "omni.channel-updated");
	assert.equal(updated.before?.name, "Sàn A");
	assert.equal(updated.after?.name, "Sàn A mới");
	assert.equal(updated.before?.stockBuffer, 2);
	assert.equal(updated.after?.stockBuffer, 5);
	assert.equal(updated.before?.active, true);
	assert.equal(updated.after?.active, false);
	omni.updateChannel(TENANT, channel.id, { active: true }, ACTOR);

	omni.setChannelPrice(TENANT, channel.id, { sku: "SKU-TEE", price: 90_000 }, ACTOR);
	omni.setChannelPrice(TENANT, channel.id, { sku: "SKU-TEE", price: 99_000 }, ACTOR);
	const priceSet = event(audit, "omnichannel.channel-price-set");
	assert.equal(priceSet.before?.price, 90_000);
	assert.equal(priceSet.after?.price, 99_000);

	omni.setPriceSyncPolicy(
		TENANT,
		{ mode: "apply-master", driftThresholdPercent: 1 },
		ACTOR,
	);
	const policy = event(audit, "omnichannel.price-sync-policy-set");
	assert.equal(policy.before?.mode, "report-only");
	assert.equal(policy.after?.mode, "apply-master");
	assert.equal(policy.before?.driftThresholdPercent, 0);
	assert.equal(policy.after?.driftThresholdPercent, 1);

	const run = await omni.runPriceSync(TENANT, {}, ACTOR);
	assert.equal(run.corrected, 1);
	const corrected = event(audit, "omnichannel.channel-price-corrected");
	assert.equal(corrected.before?.price, 99_000);
	assert.equal(corrected.after?.price, 95_000);
	assert.equal(event(audit, "omnichannel.price-sync-run").after?.corrected, 1);

	const customer = crm.createCustomer(TENANT, {
		type: "individual",
		name: "Khách đặt trước",
	});
	const preOrder = omni.createPreOrder(
		TENANT,
		{
			customerId: customer.id,
			warehouseId: warehouse.id,
			sku: "SKU-TEE",
			quantity: 1,
			unitPrice: 95_000,
		},
		ACTOR,
	);
	assert.equal(preOrder.status, "ready-for-pickup");
	const reserved = event(audit, "omni.preorder-reserved");
	assert.equal(reserved.before?.status, "pending");
	assert.equal(reserved.after?.status, "ready-for-pickup");
	omni.confirmPickup(
		TENANT,
		preOrder.id,
		{ pickupCode: preOrder.pickupCode },
		ACTOR,
	);
	const pickedUp = event(audit, "omni.preorder-picked-up");
	assert.equal(pickedUp.before?.status, "ready-for-pickup");
	assert.equal(pickedUp.after?.status, "picked-up");
	// The pickup code is a customer credential: never in the trail.
	assertNoSecret(audit, preOrder.pickupCode);

	const spare = omni.createPreOrder(
		TENANT,
		{
			customerId: customer.id,
			warehouseId: warehouse.id,
			sku: "SKU-TEE",
			quantity: 1,
			unitPrice: 95_000,
			fulfillment: "delivery",
		},
		ACTOR,
	);
	omni.cancelPreOrder(TENANT, spare.id, ACTOR);
	const cancelled = event(audit, "omni.preorder-cancelled");
	assert.equal(cancelled.before?.status, "reserved");
	assert.equal(cancelled.after?.status, "cancelled");

	const { order } = omni.importOrder(
		TENANT,
		{
			channelId: channel.id,
			externalOrderId: "EXT-1",
			customerId: customer.id,
			lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 95_000 }],
		},
		ACTOR,
	);
	const imported = event(audit, "omni.order-imported");
	assert.equal(imported.after?.total, order.total);
	assert.equal(imported.after?.status, "imported");

	omni.importChannelFeeStatement(
		TENANT,
		{
			channelId: channel.id,
			rows: [
				{
					externalOrderId: "EXT-1",
					feeAmount: 5_000,
					payoutAmount: order.total - 5_000,
				},
			],
		},
		ACTOR,
	);
	const fees = event(audit, "omnichannel.fee-statement-imported");
	assert.equal(fees.after?.matched, 1);
	assert.equal(fees.after?.totalFees, 5_000);

	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
	const all = audit.query(TENANT, {}, { pageSize: 200 }).items;
	assert.equal(verifyAuditChain([...all].reverse()), true);
});

function packManifest(): ModuleManifest {
	return {
		slug: "future-pack",
		name: "Future Pack",
		version: "1.0.0",
		group: "H",
		tier: "industry",
		core: false,
		packageTiers: ["starter", "growth", "business", "enterprise"],
		dependencies: [{ slug: "platform-core", versionRange: "^1.0.0" }],
		permissions: ["future-pack.read", "future-pack.manage"],
		routePrefixes: ["/orgs/:orgId/future-pack"],
		migrations: ["001-create-tables"],
		seeders: ["seed-defaults"],
		events: [],
		configKeys: ["displayName", "apiToken", "companyId"],
	};
}

test("platform-core: enable/disable, lifecycle, config secret masking, flags before-after", () => {
	const audit = new AuditStore();
	const core = new PlatformCoreService(new InMemoryPlatformCoreStore(), {
		audit,
		manifests: [packManifest()],
	});
	const registered = event(audit, "platform.module-registered", "platform");
	assert.equal(registered.module, "platform-core");
	assert.equal(registered.after?.version, "1.0.0");

	core.enableModules(TENANT, ["future-pack"], ACTOR);
	const enabled = event(audit, "platform.module-enabled");
	assert.equal(enabled.before?.enabled, false);
	assert.equal(enabled.after?.enabled, true);
	assert.equal(enabled.actorId, "staff-1");
	assert.equal(enabled.grantedById, "staff-1");
	core.disableModule(TENANT, "future-pack", ACTOR);
	const disabled = event(audit, "platform.module-disabled");
	assert.equal(disabled.before?.enabled, true);
	assert.equal(disabled.after?.enabled, false);

	core.installModule(TENANT, "future-pack", ACTOR);
	const installed = event(audit, "platform.module-install");
	assert.equal(installed.before?.status, "uninstalled");
	assert.equal(installed.before?.version, null);
	assert.equal(installed.after?.status, "installed");
	assert.equal(installed.after?.version, "1.0.0");
	core.upgradeModule(TENANT, "future-pack", {
		...ACTOR,
		version: "1.1.0",
	});
	const upgraded = event(audit, "platform.module-upgrade");
	assert.equal(upgraded.before?.version, "1.0.0");
	assert.equal(upgraded.after?.version, "1.1.0");
	core.rollbackModule(TENANT, "future-pack", ACTOR);
	const rolledBack = event(audit, "platform.module-rollback");
	assert.equal(rolledBack.before?.version, "1.1.0");
	assert.equal(rolledBack.after?.version, "1.0.0");
	core.uninstallModule(TENANT, "future-pack", ACTOR);
	const uninstalled = event(audit, "platform.module-uninstall");
	assert.equal(uninstalled.before?.status, "installed");
	assert.equal(uninstalled.after?.status, "uninstalled");

	core.registerConfigSchema(
		{
			moduleSlug: "future-pack",
			fields: [
				{ key: "displayName", label: "Tên", type: "text", required: true },
				{ key: "apiToken", label: "Token", type: "text" },
				{ key: "companyId", label: "Công ty", type: "text" },
			],
		},
		ACTOR,
	);
	assert.ok(
		event(audit, "platform.module-config-schema-registered", "platform"),
	);
	core.setConfig(
		TENANT,
		"future-pack",
		{ displayName: "Cửa hàng A", apiToken: "sk-live-SECRET-123" },
		ACTOR,
	);
	core.setConfig(
		TENANT,
		"future-pack",
		{ displayName: "Cửa hàng B", apiToken: "sk-live-SECRET-456" },
		ACTOR,
	);
	const config = event(audit, "platform.module-config-updated");
	const beforeValues = config.before?.values as Record<string, unknown>;
	const afterValues = config.after?.values as Record<string, unknown>;
	assert.equal(beforeValues.displayName, "Cửa hàng A");
	assert.equal(afterValues.displayName, "Cửa hàng B");
	assert.equal(beforeValues.apiToken, "[REDACTED]");
	assert.equal(afterValues.apiToken, "[REDACTED]");
	assertNoSecret(audit, "sk-live-SECRET-123");
	assertNoSecret(audit, "sk-live-SECRET-456");

	core.createFlag(
		{ key: "new-checkout", description: "Checkout mới", rolloutPercent: 10 },
		ACTOR,
	);
	core.updateFlag(
		"new-checkout",
		{ rolloutPercent: 50, tenantOverrides: { [TENANT]: true } },
		ACTOR,
	);
	const flag = event(audit, "platform.feature-flag-updated", "platform");
	assert.equal(flag.before?.rolloutPercent, 10);
	assert.equal(flag.after?.rolloutPercent, 50);
	assert.equal(flag.before?.overrideCount, 0);
	assert.equal(flag.after?.overrideCount, 1);
	assert.equal(flag.actorId, "staff-1");

	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
});

test("package-entitlements: tier/quota/grant/revoke before-after with grantedBy, solution delete", () => {
	const audit = new AuditStore();
	const store = new InMemoryPlatformCoreStore();
	const service = new PackageEntitlementsService(store, {
		audit,
		tenantTier: { tenantPackageTier: () => "starter" },
	});
	const before = service.effective(TENANT);
	const inside = before.modules.find((m) => m.reason === "package" && !m.core)!;
	const quotaBefore = before.quotas.activeUsers;

	service.update(
		TENANT,
		{
			moduleOverrides: { [inside.slug]: false },
			quotaOverrides: { activeUsers: 42 },
		},
		{ actorId: "admin-9" },
	);
	const revoked = event(audit, "entitlements.updated");
	assert.equal(revoked.module, "platform-core");
	assert.equal(revoked.actorId, "admin-9");
	assert.equal(revoked.grantedById, "admin-9");
	assert.equal(revoked.before?.packageTier, "starter");
	assert.equal(revoked.after?.packageTier, "starter");
	assert.equal(revoked.before?.packageTierSource, "platform-registry");
	// Revoking a module also revokes its dependents: the trail lists
	// the whole cascade, starting with the module itself.
	assert.ok(
		(revoked.after?.revokedModules as string[]).includes(inside.slug),
	);
	assert.equal(
		(revoked.before?.quotas as Record<string, unknown>).activeUsers,
		quotaBefore,
	);
	assert.equal(
		(revoked.after?.quotas as Record<string, unknown>).activeUsers,
		42,
	);
	assert.equal(revoked.before?.version, 0);
	assert.equal(revoked.after?.version, 1);

	// Clearing the overrides grants the module back, by the same actor.
	service.update(TENANT, {}, { actorId: "admin-9" });
	const granted = event(audit, "entitlements.updated");
	assert.ok(
		(granted.after?.grantedModules as string[]).includes(inside.slug),
	);
	assert.equal(granted.after?.version, 2);

	const saved = service.saveSolution(
		TENANT,
		{
			name: "Giải pháp chuỗi",
			industryPackCode: "retail-electronics",
			scale: "small-chain",
			branches: 3,
			users: 15,
		},
		ACTOR,
	);
	const savedEvent = event(audit, "solution.saved");
	assert.equal(savedEvent.after?.recommendedTier, saved.solution.recommendedTier);
	assert.equal(savedEvent.after?.branches, 3);
	service.deleteSolution(TENANT, saved.id, ACTOR);
	const deleted = event(audit, "solution.deleted");
	assert.equal(deleted.before?.name, "Giải pháp chuỗi");
	assert.equal(deleted.after?.deleted, true);
	assert.equal(deleted.after?.name, "Giải pháp chuỗi");

	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
});

test("content-cms: entry/category/tag create-update-delete-transition before-after, secret field masked", () => {
	const audit = new AuditStore();
	const cms = new ContentCmsService(new InMemoryContentCmsStore(), { audit });
	cms.createContentType(
		TENANT,
		{
			code: "bai-viet",
			name: "Bài viết",
			fields: [
				{ key: "noi-dung", label: "Nội dung", type: "richtext", required: true },
				{ key: "api-token", label: "Token", type: "text" },
			],
		},
		ACTOR,
	);
	assert.equal(event(audit, "cms.content-type-created").module, "content-cms");

	const category = cms.createBlogCategory(TENANT, { name: "Kinh doanh" }, ACTOR);
	cms.updateBlogCategory(TENANT, category.id, { name: "Kinh doanh số" }, ACTOR);
	const categoryUpdated = event(audit, "cms.blog-category-updated");
	assert.equal(categoryUpdated.before?.name, "Kinh doanh");
	assert.equal(categoryUpdated.after?.name, "Kinh doanh số");

	const tag = cms.createBlogTag(TENANT, { name: "Xu hướng" }, ACTOR);
	cms.updateBlogTag(TENANT, tag.id, { name: "Xu hướng 2027" }, ACTOR);
	const tagUpdated = event(audit, "cms.blog-tag-updated");
	assert.equal(tagUpdated.before?.name, "Xu hướng");
	assert.equal(tagUpdated.after?.name, "Xu hướng 2027");

	const entry = cms.createEntry(
		TENANT,
		{
			typeCode: "bai-viet",
			slug: "bai-dau-tien",
			title: "Bài đầu tiên",
			fields: { "noi-dung": "Nội dung gốc", "api-token": "cms-SECRET-789" },
			categoryIds: [category.id],
			tagIds: [tag.id],
		},
		ACTOR,
	);
	cms.updateEntry(
		TENANT,
		entry.id,
		{ title: "Bài đầu tiên (sửa)", fields: { "noi-dung": "Nội dung mới" } },
		ACTOR,
	);
	const entryUpdated = event(audit, "cms.entry-updated");
	assert.equal(entryUpdated.before?.title, "Bài đầu tiên");
	assert.equal(entryUpdated.after?.title, "Bài đầu tiên (sửa)");
	assert.equal(
		(entryUpdated.before?.fields as Record<string, unknown>)["noi-dung"],
		"Nội dung gốc",
	);
	assert.equal(
		(entryUpdated.after?.fields as Record<string, unknown>)["api-token"],
		"[REDACTED]",
	);
	assertNoSecret(audit, "cms-SECRET-789");

	cms.transitionEntry(TENANT, entry.id, "in_review", ACTOR);
	cms.transitionEntry(TENANT, entry.id, "published", ACTOR);
	const published = event(audit, "cms.entry-transitioned");
	assert.equal(published.before?.status, "in_review");
	assert.equal(published.after?.status, "published");
	assert.equal(published.after?.publishedBy, "staff-1");
	assert.equal(published.actorId, "staff-1");

	cms.deleteBlogCategory(TENANT, category.id, ACTOR);
	const categoryDeleted = event(audit, "cms.blog-category-deleted");
	assert.equal(categoryDeleted.before?.name, "Kinh doanh số");
	assert.equal(categoryDeleted.after?.deleted, true);
	assert.equal(categoryDeleted.after?.unassignedEntryCount, 1);
	cms.deleteBlogTag(TENANT, tag.id, ACTOR);
	const tagDeleted = event(audit, "cms.blog-tag-deleted");
	assert.equal(tagDeleted.before?.name, "Xu hướng 2027");
	assert.equal(tagDeleted.after?.deleted, true);

	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
	const all = audit.query(TENANT, {}, { pageSize: 200 }).items;
	assert.equal(verifyAuditChain([...all].reverse()), true);
});

test("classifieds: listing lifecycle/report/block before-after, phone + secret attribute masked", () => {
	const audit = new AuditStore();
	let now = 1_700_000_000_000;
	const service = new ClassifiedsService(new InMemoryClassifiedsStore(), {
		audit,
		now: () => now,
	});
	service.createCategory(
		TENANT,
		{
			code: "xe-may",
			name: "Xe máy",
			attributes: [
				{
					key: "hang",
					label: "Hãng",
					type: "select",
					required: true,
					options: ["honda", "yamaha"],
				},
				{ key: "api-token", label: "Token", type: "text", required: false },
			],
		},
		ACTOR,
	);
	assert.equal(event(audit, "classifieds.category-created").module, "classifieds");

	const listing = service.createListing(
		TENANT,
		{
			categoryCode: "xe-may",
			title: "Bán Honda Wave 2022",
			description: "Xe đi ít, giấy tờ đầy đủ.",
			priceVnd: 18_500_000,
			province: "Hà Nội",
			images: ["https://cdn.example.vn/wave.jpg"],
			attributes: { hang: "honda", "api-token": "cls-SECRET-000" },
			posterId: "poster-1",
			posterPhone: "0901234567",
		},
		ACTOR,
	);
	const created = event(audit, "classifieds.listing-created");
	assert.equal(created.after?.status, "pending");
	assert.equal(created.after?.posterPhoneMasked, "***567");
	assert.equal(
		(created.after?.attributes as Record<string, unknown>)["api-token"],
		"[REDACTED]",
	);
	assertNoSecret(audit, "cls-SECRET-000");
	assertNoSecret(audit, "0901234567");

	service.approveListing(TENANT, listing.id, ACTOR);
	const approved = event(audit, "classifieds.listing-approved");
	assert.equal(approved.before?.status, "pending");
	assert.equal(approved.after?.status, "approved");
	assert.equal(approved.after?.approvedBy, "staff-1");

	service.hideListing(TENANT, listing.id, ACTOR);
	assert.equal(event(audit, "classifieds.listing-hidden").before?.status, "approved");
	service.showListing(TENANT, listing.id, ACTOR);
	assert.equal(event(audit, "classifieds.listing-shown").before?.status, "hidden");

	service.updateListing(
		TENANT,
		listing.id,
		{ priceVnd: 17_900_000 },
		ACTOR,
	);
	const listingUpdated = event(audit, "classifieds.listing-updated");
	assert.equal(listingUpdated.before?.priceVnd, 18_500_000);
	assert.equal(listingUpdated.after?.priceVnd, 17_900_000);
	assert.equal(listingUpdated.before?.status, "approved");
	assert.equal(listingUpdated.after?.status, "pending");

	service.rejectListing(TENANT, listing.id, { reason: "Thiếu giấy tờ" }, ACTOR);
	const rejected = event(audit, "classifieds.listing-rejected");
	assert.equal(rejected.before?.status, "pending");
	assert.equal(rejected.after?.status, "rejected");
	assert.equal(rejected.after?.rejectReason, "Thiếu giấy tờ");

	const report = service.createReport(
		TENANT,
		{ listingId: listing.id, reporterId: "reporter-1", reason: "Giá ảo" },
		ACTOR,
	);
	service.resolveReport(TENANT, report.id, { status: "resolved" }, ACTOR);
	const resolved = event(audit, "classifieds.report-resolved");
	assert.equal(resolved.before?.status, "open");
	assert.equal(resolved.after?.status, "resolved");
	assert.equal(resolved.after?.resolvedBy, "staff-1");

	service.blockPoster(TENANT, "poster-1", { reason: "Spam" }, ACTOR);
	const blocked = event(audit, "classifieds.poster-blocked");
	assert.equal(blocked.before?.blocked, false);
	assert.equal(blocked.after?.blocked, true);
	assert.equal(blocked.after?.blockedBy, "staff-1");
	service.unblockPoster(TENANT, "poster-1", ACTOR);
	const unblocked = event(audit, "classifieds.poster-unblocked");
	assert.equal(unblocked.before?.blocked, true);
	assert.equal(unblocked.after?.blocked, false);

	// Expiry materialization is a mutation too: before approved → expired.
	const expiring = service.createListing(
		TENANT,
		{
			categoryCode: "xe-may",
			title: "Bán Yamaha Sirius",
			description: "Máy êm.",
			priceVnd: 12_000_000,
			province: "Hà Nội",
			images: [],
			attributes: { hang: "yamaha" },
			posterId: "poster-2",
			posterPhone: "0912345678",
		},
		ACTOR,
	);
	service.approveListing(TENANT, expiring.id, ACTOR);
	now += 25 * 60 * 60 * 1000;
	service.refreshListing(TENANT, expiring.id, ACTOR);
	const refreshed = event(audit, "classifieds.listing-refreshed");
	assert.ok(
		(refreshed.after?.refreshedAt as number) >
			(refreshed.before?.refreshedAt as number),
	);
	service.renewListing(TENANT, expiring.id, ACTOR);
	const renewed = event(audit, "classifieds.listing-renewed");
	assert.ok(
		(renewed.after?.expiresAt as number) >
			(renewed.before?.expiresAt as number),
	);
	now += 62 * 24 * 60 * 60 * 1000;
	service.getListing(TENANT, expiring.id);
	const expired = event(audit, "classifieds.listing-expired");
	assert.equal(expired.before?.status, "approved");
	assert.equal(expired.after?.status, "expired");
	assert.equal(expired.actorId, "system");

	assert.equal(audit.query(OTHER, {}, { pageSize: 200 }).total, 0);
	const all = audit.query(TENANT, {}, { pageSize: 200 }).items;
	assert.equal(verifyAuditChain([...all].reverse()), true);
});
