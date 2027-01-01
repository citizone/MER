import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { SupplierPortalService } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal.service";
import { InMemorySupplierPortalStore } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/application/supplier-portal-store";

/**
 * Muse 006 work 005: CRM/POS/supplier-portal audit events carry
 * module + result and before/after on transitions (lead, consent,
 * purchase/return, account deactivation, document status), with
 * PII kept out of snapshots.
 */

function events(store: AuditStore, tenant: string, action: string) {
	return store.query(tenant, { action }, { pageSize: 200 }).items;
}

test("crm: lead/consent/purchase audit before/after without PII", () => {
	const audit = new AuditStore();
	const tenant = randomUUID();
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), { audit });
	const customer = crm.createCustomer(tenant, {
		type: "individual",
		name: "Nguyễn Văn An",
		phone: "0901234567",
	});
	const lead = crm.captureLead(tenant, {
		submissionId: "sub-1",
		pillar: "tech",
		kind: "quote",
		name: "Trần Thị B",
		phone: "0912345678",
	});
	crm.updateLead(tenant, lead.id, { status: "contacted", note: "Đã gọi" });
	const leadEvent = events(audit, tenant, "crm.lead-updated")[0]!;
	assert.equal(leadEvent.module, "customer-crm");
	assert.equal(leadEvent.result, "allowed");
	assert.equal(leadEvent.before?.status, "new");
	assert.equal(leadEvent.after?.status, "contacted");

	crm.updateCustomerConsent(tenant, customer.id, {
		channels: ["zalo"],
		source: "pos",
	});
	const consent = events(audit, tenant, "crm.customer-consent-updated")[0]!;
	assert.deepEqual(consent.before?.channels, []);
	assert.deepEqual(consent.after?.channels, ["zalo"]);

	crm.recordPurchase(tenant, {
		customerId: customer.id,
		orderId: "order-1",
		total: 1_000_000,
	});
	const purchase = events(audit, tenant, "crm.purchase-recorded")[0]!;
	assert.equal(purchase.before?.spendCurrentYear, 0);
	assert.equal(purchase.after?.spendCurrentYear, 1_000_000);
	assert.equal(purchase.after?.total, 1_000_000);

	crm.recordReturn(tenant, {
		customerId: customer.id,
		returnId: "return-1",
		orderId: "order-1",
		refundTotal: 400_000,
	});
	const returned = events(audit, tenant, "crm.purchase-returned")[0]!;
	assert.equal(returned.before?.spendCurrentYear, 1_000_000);
	assert.equal(returned.after?.spendCurrentYear, 600_000);

	const trail = JSON.stringify(
		audit.query(tenant, {}, { pageSize: 200 }).items,
	);
	assert.ok(!trail.includes("0901234567"), "customer phone stays out");
	assert.ok(!trail.includes("Đã gọi"), "lead note text stays out");
});

test("pos: shift events carry module/result", () => {
	const audit = new AuditStore();
	const tenant = randomUUID();
	const pos = new PosSalesService(new InMemoryPosStore(), { audit });
	const shift = pos.openShift(tenant, {
		cashierId: "cashier-1",
		openingCash: 500_000,
	});
	const opened = events(audit, tenant, "pos.shift-opened")[0]!;
	assert.equal(opened.module, "pos-sales");
	assert.equal(opened.result, "allowed");
	assert.equal(opened.objectId, shift.id);
});

test("supplier-portal: deactivation and document status audit before/after", () => {
	const audit = new AuditStore();
	const tenant = randomUUID();
	const portal = new SupplierPortalService(
		new InMemorySupplierPortalStore(),
		{
			audit,
			purchasing: { getSupplier: () => ({ id: "supplier-1" }) } as never,
			finance: undefined as never,
		},
	);
	const account = portal.createAccount(tenant, {
		userId: "user-1",
		supplierId: "supplier-1",
	});
	const document = portal.uploadDocument(tenant, "user-1", {
		kind: "invoice",
		fileName: "hoa-don.pdf",
		contentType: "application/pdf",
		sizeBytes: 12_345,
	});
	portal.updateDocumentStatus(tenant, document.id, {
		status: "verified",
		note: "Khớp PO",
	});
	const verified = events(
		audit,
		tenant,
		"supplier-portal.document-verified",
	)[0]!;
	assert.equal(verified.module, "supplier-portal");
	assert.equal(verified.before?.status, "uploaded");
	assert.equal(verified.after?.status, "verified");

	portal.deactivateAccount(tenant, account.id);
	const deactivated = events(
		audit,
		tenant,
		"supplier-portal.account-deactivated",
	)[0]!;
	assert.equal(deactivated.before?.active, true);
	assert.equal(deactivated.after?.active, false);
});
