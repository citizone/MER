import assert from "node:assert/strict";
import test from "node:test";
import { CustomerCrmService } from "../../../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import type { CrmLead } from "../../../../packages/backend-modules/src/groups/sales/modules/customer-crm/domain/customer";

/**
 * CRM lead chart feeds: leads-created series by day/week/month/
 * quarter/year split by pillar, and breakdown for donut/funnel.
 */

const T = "org-lead-chart";
const at = (iso: string) => Date.parse(`${iso}T09:00:00.000Z`);

function lead(partial: Partial<CrmLead>): CrmLead {
	return {
		id: `lead-${partial.createdAt}-${partial.pillar}`,
		tenantId: T,
		customerId: "cust-1",
		submissionId: `sub-${partial.createdAt}-${partial.pillar}`,
		kind: "contact",
		pillar: "platform",
		sourcePath: "/",
		channel: "web",
		name: "Test",
		phone: "0900000000",
		email: "",
		subject: "",
		message: "",
		status: "new",
		note: "",
		history: [],
		createdAt: at("2026-01-01"),
		updatedAt: at("2026-01-01"),
		...partial,
	};
}

function makeService(): CustomerCrmService {
	const store = new InMemoryCustomerStore();
	store.insertLead(lead({ createdAt: at("2026-01-05"), pillar: "platform", status: "closed" }));
	store.insertLead(lead({ createdAt: at("2026-01-20"), pillar: "tech", status: "new" }));
	store.insertLead(lead({ createdAt: at("2026-03-02"), pillar: "tech", status: "closed", kind: "order" }));
	store.insertLead(lead({ createdAt: at("2026-03-03"), pillar: "market", status: "cancelled", channel: "zalo" }));
	return new CustomerCrmService(store);
}

test("lead series by month split by pillar with conversion totals", () => {
	const result = makeService().getLeadTimeSeries(T, {
		granularity: "month",
		from: "2026-01-01",
		to: "2026-03-31",
	});
	assert.deepEqual(result.categories.map((c) => c.key), ["2026-01", "2026-02", "2026-03"]);
	const byKey = Object.fromEntries(result.series.map((s) => [s.key, s.data]));
	assert.deepEqual(byKey.leads, [2, 0, 2]);
	assert.deepEqual(byKey.platform, [1, 0, 0]);
	assert.deepEqual(byKey.tech, [1, 0, 1]);
	assert.deepEqual(byKey.market, [0, 0, 1]);
	assert.deepEqual(result.totals, {
		leads: 4,
		closed: 2,
		cancelled: 1,
		conversionPercent: 50,
	});
});

test("lead breakdown by status keeps funnel order; kind/channel by volume", () => {
	const service = makeService();
	const byStatus = service.getLeadBreakdown(T, {
		groupBy: "status",
		from: "2026-01-01",
		to: "2026-03-31",
	});
	assert.deepEqual(byStatus.labels, ["new", "closed", "cancelled"]);
	assert.deepEqual(byStatus.series, [1, 2, 1]);
	assert.equal(byStatus.total, 4);
	const byPillar = service.getLeadBreakdown(T, {
		groupBy: "pillar",
		from: "2026-01-01",
		to: "2026-03-31",
		pillar: "tech",
	});
	assert.deepEqual(byPillar.items, [{ key: "tech", value: 2, percent: 100 }]);
});

test("lead chart validation rejects bogus granularity/pillar/status/groupBy", () => {
	const service = makeService();
	const bad = (fn: () => unknown) =>
		assert.throws(fn, (error: unknown) => {
			assert.equal((error as { status?: number }).status, 400);
			return true;
		});
	bad(() => service.getLeadTimeSeries(T, { granularity: "hour" }));
	bad(() => service.getLeadTimeSeries(T, { pillar: "bogus" }));
	bad(() => service.getLeadTimeSeries(T, { status: "bogus" }));
	bad(() => service.getLeadBreakdown(T, { groupBy: "bogus" }));
	bad(() => service.getLeadTimeSeries(T, { from: "2027-02-31" }));
	bad(() =>
		service.getLeadTimeSeries(T, {
			granularity: "day",
			from: "2020-01-01",
			to: "2026-01-01",
		}),
	);
});
