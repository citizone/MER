import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../../../packages/backend-platform/src/api-standard";
import { CustomerDeliveryService } from "../../../../packages/backend-modules/src/groups/system/modules/customer-delivery/application/customer-delivery.service";
import { InMemoryCustomerDeliveryStore } from "../../../../packages/backend-modules/src/groups/system/modules/customer-delivery/application/customer-delivery-store";
import { DataMigrationService } from "../../../../packages/backend-modules/src/groups/system/modules/data-migration/application/data-migration.service";
import { InMemoryDataMigrationStore } from "../../../../packages/backend-modules/src/groups/system/modules/data-migration/application/data-migration-store";
import { FrontendDeliveryKitService } from "../../../../packages/backend-modules/src/groups/system/modules/frontend-delivery-kit/application/frontend-delivery-kit.service";
import { InMemoryFrontendDeliveryKitStore } from "../../../../packages/backend-modules/src/groups/system/modules/frontend-delivery-kit/application/frontend-delivery-kit-store";
import { ProductInsightsService } from "../../../../packages/backend-modules/src/groups/system/modules/product-insights/application/product-insights.service";
import { InMemoryProductInsightsStore } from "../../../../packages/backend-modules/src/groups/system/modules/product-insights/application/product-insights-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function makeMigration() {
	const svc = new DataMigrationService(new InMemoryDataMigrationStore());
	const job = svc.create(TENANT, "jobs", {
		name: "KiotViet products",
		sourceSystem: "kiotviet",
		entityType: "products",
	});
	for (const mapping of [
		{ sourceField: "Ma hang", targetField: "code", transform: "trim", required: true },
		{ sourceField: "Ten hang", targetField: "name", transform: "trim", required: true },
		{ sourceField: "Gia ban", targetField: "price", transform: "number", required: true },
		{ sourceField: "Ngay tao", targetField: "createdDate", transform: "date" },
	]) {
		svc.create(TENANT, "mappings", { jobId: job.id, ...mapping });
	}
	return { svc, job };
}

const ROWS = [
	{ "Ma hang": " SP01 ", "Ten hang": "Cà phê", "Gia ban": "1.500.000", "Ngay tao": "31/12/2026" },
	{ "Ma hang": "SP02", "Ten hang": "Trà", "Gia ban": "250000,5" },
	{ "Ma hang": "", "Ten hang": "Thiếu mã", "Gia ban": "1000" },
	{ "Ma hang": "SP01", "Ten hang": "Trùng mã", "Gia ban": "2000" },
	{ "Ma hang": "SP03", "Ten hang": "Giá lỗi", "Gia ban": "abc" },
];

test("data-migration: dry-run validates/transforms without importing", () => {
	const { svc, job } = makeMigration();
	const result = svc.importRows(TENANT, job.id, { mode: "dry-run", rows: ROWS });
	assert.equal(result.totalRows, 5);
	assert.equal(result.validRows, 2);
	assert.equal(result.errorRows, 3);
	assert.equal(result.rows[0]?.code, "SP01");
	assert.equal(result.rows[0]?.price, 1_500_000);
	assert.equal(result.rows[0]?.createdDate, "2026-12-31");
	assert.equal(result.rows[1]?.price, 250000.5);
	assert.ok(result.errors.some((e) => e.code === "REQUIRED"));
	assert.ok(result.errors.some((e) => e.code === "DUPLICATE_IN_BATCH"));
	assert.ok(result.errors.some((e) => e.code === "INVALID_NUMBER"));
	assert.equal(result.job.status, "dry-run");
	assert.equal(result.job.importedRows, 0);
	assert.equal(result.run.mode, "dry-run");
});

test("data-migration: import folds counts, idempotent retry, rollback", () => {
	const { svc, job } = makeMigration();
	const first = svc.importRows(
		TENANT,
		job.id,
		{ mode: "import", rows: ROWS },
		{ idempotencyKey: "import-1" },
	);
	assert.equal(first.job.status, "completed");
	assert.equal(first.job.importedRows, 2);
	assert.equal(first.job.failedRows, 3);

	const retry = svc.importRows(
		TENANT,
		job.id,
		{ mode: "import", rows: ROWS },
		{ idempotencyKey: "import-1" },
	);
	assert.equal(retry.run.id, first.run.id);
	assert.equal(retry.job.importedRows, 2, "no double counting");

	const rolled = svc.rollbackJob(TENANT, job.id);
	assert.equal(rolled.job.status, "rolled-back");
	assert.equal(rolled.job.importedRows, 0);
	assert.equal(rolled.run.mode, "rollback");
	assert.throws(
		() => svc.rollbackJob(TENANT, job.id),
		(error: unknown) =>
			error instanceof ApiError && error.code === "JOB_NOT_COMPLETED",
	);
});

test("data-migration: guards — mappings required, row cap, dangerous keys, tenant isolation", () => {
	const svc = new DataMigrationService(new InMemoryDataMigrationStore());
	const bare = svc.create(TENANT, "jobs", { name: "No mappings" });
	assert.throws(
		() => svc.importRows(TENANT, bare.id, { rows: [{ a: 1 }] }),
		(error: unknown) =>
			error instanceof ApiError && error.code === "MAPPINGS_REQUIRED",
	);
	const { svc: svc2, job } = makeMigration();
	assert.throws(
		() =>
			svc2.importRows(TENANT, job.id, {
				rows: Array.from({ length: 1001 }, () => ({ "Ma hang": "X" })),
			}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "PAYLOAD_TOO_LARGE",
	);
	const proto = svc2.importRows(TENANT, job.id, {
		rows: [JSON.parse('{"__proto__":{"polluted":true},"Ma hang":"SP9","Ten hang":"X","Gia ban":"1"}')],
	});
	assert.equal(proto.validRows, 0);
	assert.ok(proto.errors.some((e) => e.code === "DANGEROUS_KEY"));
	assert.equal(
		(Object.prototype as Record<string, unknown>).polluted,
		undefined,
	);
	assert.throws(
		() => svc2.importRows(OTHER, job.id, { rows: ROWS }),
		(error: unknown) => error instanceof ApiError && error.status === 404,
	);
});

test("product-insights: compute captures snapshot, raises deduped insight on target miss", () => {
	const svc = new ProductInsightsService(
		new InMemoryProductInsightsStore(),
	);
	const metric = svc.create(TENANT, "metrics", {
		code: "orders-per-day",
		name: "Orders per day",
		unit: "count",
		direction: "higher-better",
		targetValue: 100,
	});
	svc.create(TENANT, "snapshots", {
		metricId: metric.id,
		periodLabel: "2026-12-30",
		value: 120,
		source: "system",
	});
	const computed = svc.computeMetric(TENANT, metric.id, {
		value: 60,
		periodLabel: "2026-12-31",
	});
	assert.equal(computed.latest?.value, 60);
	assert.equal(computed.deltaPercent, -50);
	assert.equal(computed.targetGapPercent, -40);
	assert.equal(computed.insight?.severity, "critical");
	assert.equal(computed.insight?.status, "open");

	const again = svc.computeMetric(TENANT, metric.id, {});
	assert.equal(again.insight?.id, computed.insight?.id, "no duplicate insight");

	const healthy = svc.create(TENANT, "metrics", {
		code: "uptime",
		name: "Uptime",
		unit: "percent",
		direction: "higher-better",
		targetValue: 99,
	});
	const ok = svc.computeMetric(TENANT, healthy.id, { value: 99.9 });
	assert.equal(ok.insight, undefined);
	assert.throws(
		() => svc.computeMetric(TENANT, metric.id, { value: "60" }),
		(error: unknown) => error instanceof ApiError && error.status === 400,
	);
});

test("customer-delivery: handover checklist idempotent, complete gate enforced", () => {
	const svc = new CustomerDeliveryService(
		new InMemoryCustomerDeliveryStore(),
	);
	const project = svc.create(TENANT, "projects", {
		name: "MER go-live",
		customerName: "Chuỗi bán lẻ A",
		packageTier: "growth",
	});
	const milestone = svc.create(TENANT, "milestones", {
		projectId: project.id,
		title: "UAT",
		status: "in-progress",
	});
	const checklist = svc.handoverChecklist(TENANT, project.id);
	assert.equal(checklist.handovers.length, 4);
	assert.equal(checklist.ready, false);
	const again = svc.handoverChecklist(TENANT, project.id);
	assert.equal(again.handovers.length, 4, "checklist creation is idempotent");

	assert.throws(
		() => svc.completeProject(TENANT, project.id),
		(error: unknown) =>
			error instanceof ApiError && error.code === "PROJECT_NOT_READY",
	);

	svc.update(TENANT, "milestones", milestone.id, { status: "done" });
	for (const handover of checklist.handovers) {
		svc.update(TENANT, "handovers", handover.id, { status: "done" });
	}
	const completed = svc.completeProject(TENANT, project.id);
	assert.equal(completed.status, "completed");
	assert.equal(svc.handoverChecklist(TENANT, project.id).readinessPercent, 100);
});

test("frontend-delivery-kit: export manifest with honest readiness", () => {
	const svc = new FrontendDeliveryKitService(
		new InMemoryFrontendDeliveryKitStore(),
	);
	const kit = svc.create(TENANT, "kits", {
		name: "Storefront kit",
		framework: "nuxt",
	});
	const empty = svc.exportKit(TENANT, kit.id);
	assert.equal(empty.readiness.percent, 0);
	svc.create(TENANT, "pages", {
		kitId: kit.id,
		name: "Home",
		routePath: "/",
		status: "done",
	});
	svc.create(TENANT, "pages", {
		kitId: kit.id,
		name: "Cart",
		routePath: "/gio-hang",
		status: "qa",
	});
	svc.create(TENANT, "components", {
		kitId: kit.id,
		name: "Header",
		category: "layout",
		status: "done",
	});
	const exported = svc.exportKit(TENANT, kit.id);
	assert.equal(exported.manifestVersion, "v1");
	assert.equal(exported.readiness.pagesTotal, 2);
	assert.equal(exported.readiness.componentsDone, 1);
	assert.equal(exported.readiness.percent, 67);
	assert.throws(
		() => svc.exportKit(OTHER, kit.id),
		(error: unknown) => error instanceof ApiError && error.status === 404,
	);
});
