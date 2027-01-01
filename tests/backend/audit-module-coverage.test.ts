import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { MultivendorRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/multivendor/infrastructure/multivendor-repository";
import { NotificationsService } from "../../packages/backend-modules/src/groups/system/modules/notifications/application/notifications.service";
import { InMemoryNotificationsStore } from "../../packages/backend-modules/src/groups/system/modules/notifications/application/notifications-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { WalletPaymentsController } from "../../packages/backend-modules/src/groups/finance/modules/wallet-payments/presentation/http/wallet-payments.controller";

const TENANT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TENANT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ADMIN = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function events(store: AuditStore, tenant: string, action?: string) {
	return store.query(tenant, action ? { action } : {}, { pageSize: 200 })
		.items;
}

test("catalog: price change and stock snapshot log before/after with actor", async () => {
	const audit = new AuditStore();
	const catalog = new ManageProducts(new InMemoryProductRepository());
	catalog.setAuditStore(audit);
	let stock = 40;
	catalog.setStockLookup({
		availableQuantity: async () => stock,
	} as never);

	const product = await catalog.create(
		TENANT_A,
		{
			sku: "AUDIT-LAPTOP-1",
			name: "Laptop kiểm thử audit",
			storefront: { publishStatus: "draft" },
		},
		{ actorId: ADMIN },
	);
	const variant = await catalog.createVariant(
		TENANT_A,
		product.id,
		{ sku: "AUDIT-LAPTOP-1-V1", price: 10_000_000, isDefault: true },
		{ actorId: ADMIN },
	);

	stock = 35;
	await catalog.updateVariant(
		TENANT_A,
		product.id,
		variant.id,
		{ price: 9_500_000 },
		{ actorId: ADMIN },
	);
	const priceEvents = events(
		audit,
		TENANT_A,
		"catalog.variant.price-changed",
	);
	assert.equal(priceEvents.length, 1);
	assert.equal(priceEvents[0].actorId, ADMIN);
	assert.equal(priceEvents[0].objectId, variant.id);
	assert.equal(priceEvents[0].before?.priceVnd, 10_000_000);
	assert.equal(priceEvents[0].after?.priceVnd, 9_500_000);
	// Stock quantity at write time is captured on both sides.
	assert.equal(priceEvents[0].before?.stockQuantity, 35);
	assert.equal(priceEvents[0].after?.stockQuantity, 35);
	assert.ok(
		priceEvents[0].changes.some(
			(change) =>
				change.field === "priceVnd" &&
				change.from === 10_000_000 &&
				change.to === 9_500_000,
		),
	);

	// Publish/unpublish are their own actions with before/after.
	await catalog.update(
		TENANT_A,
		product.id,
		{ storefront: { publishStatus: "published" } },
		{ actorId: ADMIN },
	);
	const published = events(audit, TENANT_A, "catalog.product.published");
	assert.equal(published.length, 1);
	assert.equal(published[0].before?.publishStatus, "draft");
	assert.equal(published[0].after?.publishStatus, "published");

	// Taxonomy (brand) create is audited too.
	const brand = catalog.createTaxonomyItem(
		TENANT_A,
		"brands",
		{ name: "MER Audit Brand" },
		{ actorId: ADMIN },
	);
	const brandEvents = events(audit, TENANT_A, "catalog.brands.created");
	assert.equal(brandEvents.length, 1);
	assert.equal(brandEvents[0].objectId, brand.id);
	assert.equal(brandEvents[0].after?.slug, brand.slug);

	// Tenant isolation: nothing leaked into tenant B.
	assert.equal(events(audit, TENANT_B).length, 0);
});

test("multivendor: KYC decision lands in the shared AuditStore with before/after + reason", async () => {
	const audit = new AuditStore();
	const sellerRow = {
		id: "seller-1",
		tenant_id: TENANT_A,
		code: "SHOP01",
		shop_name: "Shop kiểm thử",
		kyc_status: "pending",
		kyc_note: null,
		commission_percent: 5,
		bank_bin: "970436",
		bank_account_number: "0123456789",
		vacation_mode: false,
	};
	const db = {
		async query(sql: string) {
			if (sql.includes("SELECT * FROM mv_sellers")) {
				return [sellerRow];
			}
			if (sql.includes("UPDATE mv_sellers")) {
				return [
					{
						...sellerRow,
						kyc_status: "approved",
						kyc_note: "Đủ giấy tờ",
					},
				];
			}
			return [];
		},
	};
	const mv = new MultivendorRepository(db as never, audit);
	const decided = await mv.decideKyc(
		TENANT_A,
		"SHOP01",
		"approved",
		"Đủ giấy tờ",
		{
			actorId: ADMIN,
		},
	);
	assert.ok(decided);

	const kyc = events(audit, TENANT_A, "multivendor.seller.kyc-decided");
	assert.equal(kyc.length, 1);
	assert.equal(kyc[0].actorId, ADMIN);
	assert.equal(kyc[0].before?.kycStatus, "pending");
	assert.equal(kyc[0].after?.kycStatus, "approved");
	assert.equal(kyc[0].metadata?.decision, "approved");
	assert.equal(kyc[0].metadata?.reason, "Đủ giấy tờ");
	// Bank account is masked to last 4, never the full number.
	const serialized = JSON.stringify(kyc[0]);
	assert.ok(!serialized.includes("0123456789"));
	assert.ok(serialized.includes("6789"));
});

test("notifications: compose/read/preferences/delete audited, body never logged", () => {
	const audit = new AuditStore();
	const recipient = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
	const service = new NotificationsService(new InMemoryNotificationsStore(), {
		audit,
		accounts: {
			listAccounts: () => [
				{
					id: recipient,
					displayName: "Người nhận kiểm thử",
					kind: "staff",
					status: "active",
					roles: ["staff"],
				},
				{
					id: ADMIN,
					displayName: "Admin kiểm thử",
					kind: "staff",
					status: "active",
					roles: ["admin"],
				},
			],
		},
	});
	const secretBody = "Nội dung nhạy cảm không được vào audit";
	const composed = service.compose(
		TENANT_A,
		{
			recipientUserIds: [recipient],
			tab: "alerts",
			category: "order",
			severity: "info",
			title: "Đơn hàng mới",
			body: secretBody,
			actionUrl: "/dashboard",
		},
		ADMIN,
	);
	assert.equal(composed.created, 1);
	const id = composed.items[0].id;

	service.update(TENANT_A, recipient, id, { read: true });
	service.updatePreferences(TENANT_A, recipient, {
		categories: { order: { inApp: true, email: false } },
	});
	service.remove(TENANT_A, recipient, id);

	const created = events(
		audit,
		TENANT_A,
		"notifications.notification.created",
	);
	assert.equal(created.length, 1);
	assert.equal(created[0].actorId, ADMIN);
	assert.equal(created[0].objectId, id);
	assert.ok(!JSON.stringify(created[0]).includes(secretBody));

	const read = events(
		audit,
		TENANT_A,
		"notifications.notification.read-state-changed",
	);
	assert.equal(read.length, 1);
	assert.equal(read[0].before?.readAt, null);
	assert.ok(read[0].after?.readAt);

	assert.equal(
		events(audit, TENANT_A, "notifications.preferences.updated").length,
		1,
	);
	assert.equal(
		events(audit, TENANT_A, "notifications.notification.deleted").length,
		1,
	);
	assert.equal(events(audit, TENANT_B).length, 0);
});

test("wallet facade: transaction create audited with allowlist only, secrets stripped", async () => {
	const audit = new AuditStore();
	const payments = {
		async createTransaction() {
			return {
				id: "tx-1",
				provider: "momo",
				amount: 250_000,
				status: "pending",
				secretKey: "super-secret-value",
				bankAccount: "9876543210",
				qrPayload: "raw-qr-payload",
			};
		},
		getTransaction() {
			throw new Error("not found");
		},
	};
	const controller = new WalletPaymentsController(
		payments as never,
		audit as never,
	);
	await controller.createSession(TENANT_A, { actorId: ADMIN } as never);

	const created = events(
		audit,
		TENANT_A,
		"wallet-payments.transaction.created",
	);
	assert.equal(created.length, 1);
	assert.equal(created[0].actorId, ADMIN);
	assert.equal(created[0].objectId, "tx-1");
	assert.equal(created[0].after?.amount, 250_000);
	assert.equal(created[0].after?.status, "pending");
	const serialized = JSON.stringify(created[0]);
	assert.ok(!serialized.includes("super-secret-value"));
	assert.ok(!serialized.includes("9876543210"));
	assert.ok(!serialized.includes("raw-qr-payload"));
});

test("user-accounts: grant/revoke traces granter, target, effectiveAt, before/after", () => {
	const audit = new AuditStore();
	const accounts = new UserAccountsService(new InMemoryAccountStore(), audit);
	const { account, inviteToken } = accounts.inviteStaff(TENANT_A, {
		email: "staff@mer.example",
		displayName: "Nhân viên kiểm thử",
		role: "staff",
		invitedBy: ADMIN,
	});
	accounts.acceptInvite(TENANT_A, inviteToken, "MatKhau-KiemThu-2027!");

	accounts.assignRole(TENANT_A, account.id, "admin", ADMIN);
	accounts.assignJobRole(TENANT_A, account.id, "cashier", ADMIN);
	accounts.removeJobRole(TENANT_A, account.id, "cashier", ADMIN);

	const grants = events(audit, TENANT_A, "permission.change");
	assert.equal(grants.length, 3);
	for (const grant of grants) {
		assert.equal(grant.actorId, ADMIN);
		assert.equal(grant.metadata?.grantedBy, ADMIN);
		assert.equal(grant.metadata?.grantedById, ADMIN);
		assert.equal(grant.metadata?.targetId, account.id);
		assert.equal(typeof grant.metadata?.effectiveAt, "number");
		assert.ok(grant.before);
		assert.ok(grant.after);
	}
	const roleGrant = grants.find(
		(grant) => grant.metadata?.change === "role-granted",
	);
	assert.ok(roleGrant);
	assert.deepEqual(roleGrant.before?.roles, ["staff"]);
	assert.ok((roleGrant.after?.roles as string[]).includes("admin"));

	const jobGrant = grants.find(
		(grant) => grant.metadata?.change === "job-role-granted",
	);
	assert.ok(jobGrant);
	assert.deepEqual(jobGrant.before?.jobRoles, []);
	assert.deepEqual(jobGrant.after?.jobRoles, ["cashier"]);

	const jobRevoke = grants.find(
		(grant) => grant.metadata?.change === "job-role-revoked",
	);
	assert.ok(jobRevoke);
	assert.deepEqual(jobRevoke.before?.jobRoles, ["cashier"]);
	assert.deepEqual(jobRevoke.after?.jobRoles, []);

	// No credential material anywhere in the trail.
	const serialized = JSON.stringify(events(audit, TENANT_A));
	assert.ok(!serialized.includes("MatKhau-KiemThu-2027!"));
	assert.ok(!/passwordHash|secretHash|inviteTokenHash/.test(serialized));

	// Tenant isolation for account events too.
	assert.equal(events(audit, TENANT_B).length, 0);
});

test("tenant isolation: same store, tenant A events never appear under B", async () => {
	const audit = new AuditStore();
	const catalog = new ManageProducts(new InMemoryProductRepository());
	catalog.setAuditStore(audit);
	await catalog.create(
		TENANT_A,
		{ sku: "ISO-A-1", name: "Sản phẩm tenant A" },
		{ actorId: ADMIN },
	);
	await catalog.create(
		TENANT_B,
		{ sku: "ISO-B-1", name: "Sản phẩm tenant B" },
		{ actorId: ADMIN },
	);
	const aSkus = events(audit, TENANT_A).map((event) => event.after?.sku);
	const bSkus = events(audit, TENANT_B).map((event) => event.after?.sku);
	assert.ok(aSkus.includes("ISO-A-1"));
	assert.ok(!aSkus.includes("ISO-B-1"));
	assert.ok(bSkus.includes("ISO-B-1"));
	assert.ok(!bSkus.includes("ISO-A-1"));
});
