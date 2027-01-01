import assert from "node:assert/strict";
import test from "node:test";
import { FinanceReceivablesService } from "../../../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import type {
	FinanceDocument,
	FinancePayment,
} from "../../../../packages/backend-modules/src/groups/finance/modules/finance-receivables/domain/finance-receivables";

/**
 * Cashflow chart feeds: cash in/out/net from real payments plus
 * receivable/payable issued, by day/week/month/quarter/year.
 */

const T = "org-cashflow-chart";
const at = (iso: string) => Date.parse(`${iso}T09:00:00.000Z`);

function payment(partial: Partial<FinancePayment>): FinancePayment {
	return {
		id: `pay-${partial.createdAt}-${partial.direction}`,
		tenantId: T,
		direction: "in",
		counterpartyId: "cust-1",
		method: "bank-transfer",
		amount: 0,
		allocations: [],
		correlationId: "corr-1",
		createdAt: at("2026-01-01"),
		...partial,
	};
}

function document(partial: Partial<FinanceDocument>): FinanceDocument {
	return {
		id: `doc-${partial.issueDate}-${partial.direction}`,
		tenantId: T,
		direction: "receivable",
		sourceType: "b2b-invoice",
		sourceId: "src-1",
		counterpartyId: "cust-1",
		issueDate: at("2026-01-01"),
		dueDate: at("2026-02-01"),
		subtotal: 0,
		vatAmount: 0,
		total: 0,
		paidAmount: 0,
		status: "open",
		createdAt: at("2026-01-01"),
		...partial,
	};
}

function makeService(): FinanceReceivablesService {
	const store = new InMemoryFinanceReceivablesStore();
	store.insertPayment(payment({ createdAt: at("2026-01-05"), direction: "in", amount: 1_000_000 }));
	store.insertPayment(payment({ createdAt: at("2026-01-20"), direction: "out", amount: 400_000, method: "cash", counterpartyId: "sup-1" }));
	store.insertPayment(payment({ createdAt: at("2026-03-02"), direction: "in", amount: 500_000 }));
	store.insertDocument(document({ issueDate: at("2026-01-03"), direction: "receivable", total: 2_000_000 }));
	store.insertDocument(document({ issueDate: at("2026-03-01"), direction: "payable", total: 700_000, counterpartyId: "sup-1" }));
	store.insertDocument(document({ issueDate: at("2026-03-04"), direction: "receivable", total: 999_000, status: "void" }));
	return new FinanceReceivablesService(store, {
		accounting: {} as never,
	});
}

test("cashflow series by month: in/out/net + issued AR/AP, void excluded", () => {
	const result = makeService().getCashflowTimeSeries(T, {
		granularity: "month",
		from: "2026-01-01",
		to: "2026-03-31",
	});
	assert.deepEqual(result.categories.map((c) => c.key), ["2026-01", "2026-02", "2026-03"]);
	const byKey = Object.fromEntries(result.series.map((s) => [s.key, s.data]));
	assert.deepEqual(byKey.cashIn, [1_000_000, 0, 500_000]);
	assert.deepEqual(byKey.cashOut, [400_000, 0, 0]);
	assert.deepEqual(byKey.netCash, [600_000, 0, 500_000]);
	assert.deepEqual(byKey.receivableIssued, [2_000_000, 0, 0]);
	assert.deepEqual(byKey.payableIssued, [0, 0, 700_000]);
	assert.equal(result.totals.netCash, 1_100_000);
});

test("cashflow breakdown by method/direction and counterparty filter", () => {
	const service = makeService();
	const byMethod = service.getCashflowBreakdown(T, {
		groupBy: "paymentMethod",
		from: "2026-01-01",
		to: "2026-03-31",
	});
	assert.deepEqual(byMethod.labels, ["cash", "bank-transfer"]);
	assert.deepEqual(byMethod.series, [400_000, 1_500_000]);
	const byDirection = service.getCashflowBreakdown(T, {
		groupBy: "direction",
		from: "2026-01-01",
		to: "2026-03-31",
	});
	assert.deepEqual(byDirection.series, [2_000_000, 700_000]);
	const supplier = service.getCashflowTimeSeries(T, {
		granularity: "year",
		from: "2026-01-01",
		to: "2026-12-31",
		counterpartyId: "sup-1",
	});
	assert.equal(supplier.totals.cashOut, 400_000);
	assert.equal(supplier.totals.cashIn, 0);
	assert.equal(supplier.totals.payableIssued, 700_000);
});

test("cashflow chart validation rejects bogus granularity/method/groupBy", () => {
	const service = makeService();
	const bad = (fn: () => unknown) =>
		assert.throws(fn, (error: unknown) => {
			assert.equal((error as { status?: number }).status, 400);
			return true;
		});
	bad(() => service.getCashflowTimeSeries(T, { granularity: "hour" }));
	bad(() => service.getCashflowTimeSeries(T, { method: "card" }));
	bad(() => service.getCashflowBreakdown(T, { groupBy: "bogus" }));
	bad(() => service.getCashflowTimeSeries(T, { from: "2027-02-31" }));
	bad(() =>
		service.getCashflowTimeSeries(T, {
			granularity: "day",
			from: "2020-01-01",
			to: "2026-01-01",
		}),
	);
});
