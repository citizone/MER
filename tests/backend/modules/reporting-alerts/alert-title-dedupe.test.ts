import assert from "node:assert/strict";
import test from "node:test";
import { ExecutiveWorkspaceService } from "../../../../packages/backend-modules/src/groups/operations/modules/executive-workspace/application/executive-workspace.service";
import { InMemoryExecutiveWorkspaceStore } from "../../../../packages/backend-modules/src/groups/operations/modules/executive-workspace/application/executive-workspace-store";
import { ReportingAlertsService } from "../../../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts.service";
import { InMemoryReportingAlertsStore } from "../../../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts-store";
import { MockReportingNotifier } from "../../../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-notifier";
import type { AlertInstance } from "../../../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/domain/reporting-alerts";
import type { CatalogInventoryService } from "../../../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";

/**
 * Alert titles must never render the raw metric/severity tokens, and
 * the work queue must not multiply one breach per duplicate rule.
 * Regression: admin "my work queue" showed
 * `inventory.lowStockCount = 171 (limit 0)` three times + `(limit 1)`
 * because titleParams.v0 was the raw metric and three seeded rules
 * watch the same metric+threshold.
 */

const T = "org-alert-title";

function makeStack(lowStockSkus: number) {
	const store = new InMemoryReportingAlertsStore();
	const notifier = new MockReportingNotifier();
	const state = { lowStockSkus };
	const inventory = {
		listBalances: () => {
			const items = Array.from(
				{ length: state.lowStockSkus },
				(_, i) => ({
					warehouseId: "wh-1",
					sku: `SKU-${i}`,
					available: 0,
					lowStockThreshold: 5,
				}),
			);
			return { items, total: items.length };
		},
	} as unknown as CatalogInventoryService;
	const reporting = new ReportingAlertsService(store, {
		inventory,
		notifier,
	});
	const executive = new ExecutiveWorkspaceService(
		new InMemoryExecutiveWorkspaceStore(),
		{ reporting },
	);
	return { store, notifier, reporting, executive, state };
}

function lowStockRule(
	reporting: ReportingAlertsService,
	name: string,
	threshold: number,
	extra: Record<string, unknown> = {},
) {
	return reporting.createRule(T, {
		name,
		metric: "inventory.lowStockCount",
		windowDays: 30,
		operator: "gte",
		threshold,
		severity: "warning",
		channel: "in-app",
		cooldownMinutes: 60,
		...extra,
	});
}

test("evaluate repeatedly at the same value keeps one open instance with a localised title", () => {
	const { reporting, notifier } = makeStack(171);
	const rule = lowStockRule(reporting, "Cảnh báo sắp hết hàng", 1, {
		nameKey: "mer.system.seeded.lowStockAlertRule",
	});

	const first = reporting.evaluateAlerts(T, {});
	reporting.evaluateAlerts(T, {});
	const third = reporting.evaluateAlerts(T, {});

	assert.equal(first.instances.length, 1);
	assert.equal(third.instances[0]!.id, first.instances[0]!.id);
	const listed = reporting.listInstances(T, {});
	assert.equal(listed.total, 1, "one open instance per rule+metric");
	const instance = listed.items[0]!;
	assert.equal(instance.status, "open");
	assert.equal(instance.occurrenceCount, 3);
	assert.equal(instance.ruleId, rule.id);

	// Title descriptor: key + label-key param, no technical token.
	assert.equal(instance.titleKey, "mer.system.inbox.alertTitle");
	assert.equal(
		instance.titleParams.v0,
		"mer.dashboard.metric.inventory.lowStockCount",
	);
	assert.equal(instance.titleParams.v1, 171);
	assert.equal(instance.titleParams.v2, 1);
	assert.equal(instance.titleParams.metric, "inventory.lowStockCount");
	assert.equal(
		instance.metricKey,
		"mer.dashboard.metric.inventory.lowStockCount",
	);
	assert.equal(instance.severityKey, "mer.dashboard.severity.warning");
	assert.equal(instance.ruleName, "Cảnh báo sắp hết hàng");
	assert.equal(instance.ruleNameKey, "mer.system.seeded.lowStockAlertRule");
	assert.ok(
		!instance.title.includes("inventory.lowStockCount"),
		`legacy title must not show the metric key: ${instance.title}`,
	);

	// Notification: subject/body params carry label keys, not raw tokens.
	assert.equal(notifier.sent.length, 1, "cooldown suppresses re-notify");
	const sent = notifier.sent[0]!;
	assert.equal(sent.subjectKey, "mer.system.notification.alertSubject");
	assert.equal(sent.subjectParams?.v0, "mer.system.seeded.lowStockAlertRule");
	assert.equal(sent.bodyKey, "mer.system.notification.alertBody");
	assert.equal(
		sent.bodyParams?.v0,
		"mer.dashboard.metric.inventory.lowStockCount",
	);
	assert.equal(sent.bodyParams?.v4, "mer.dashboard.severity.warning");
	assert.equal(
		sent.metricKey,
		"mer.dashboard.metric.inventory.lowStockCount",
	);
	assert.equal(sent.severityKey, "mer.dashboard.severity.warning");
	assert.ok(!sent.body.includes("inventory.lowStockCount"));
	assert.ok(!sent.body.includes("severity warning"));
});

test("value change folds into the same instance with history; resolve + breach reopens it", () => {
	const { reporting, state } = makeStack(10);
	lowStockRule(reporting, "Low stock", 1);
	const first = reporting.evaluateAlerts(T, {}).instances[0]!;

	state.lowStockSkus = 25;
	const changed = reporting.evaluateAlerts(T, {}).instances[0]!;
	assert.equal(changed.id, first.id, "same grouped instance");
	assert.equal(changed.value, 25);
	assert.equal(changed.titleParams.v1, 25);
	assert.ok(changed.history.length > first.history.length);
	assert.equal(reporting.listInstances(T, {}).total, 1);

	reporting.resolveInstance(T, first.id, {});
	const reopened = reporting.evaluateAlerts(T, {}).instances[0]!;
	assert.equal(reopened.id, first.id);
	assert.equal(reopened.status, "open");
	assert.equal(reopened.reopenedCount, 1);
	assert.ok(reopened.history.some((entry) => entry.action === "resolved"));
	assert.ok(reopened.history.some((entry) => entry.action === "reopened"));
});

test("rule scope edit does not spawn a second open instance for the same rule", () => {
	const { reporting } = makeStack(7);
	const rule = lowStockRule(reporting, "Low stock", 0);
	const first = reporting.evaluateAlerts(T, {}).instances[0]!;
	reporting.updateRule(T, rule.id, { warehouseId: "wh-1" });
	const second = reporting.evaluateAlerts(T, {}).instances[0]!;
	assert.equal(second.id, first.id);
	assert.equal(reporting.listInstances(T, {}).total, 1);
});

test("duplicate rules (seeded limit 0 x3 + limit 1) collapse in the work queue, not in records", () => {
	const { reporting, executive } = makeStack(171);
	lowStockRule(reporting, "Seed mở rộng · Cảnh báo tồn kho", 0);
	lowStockRule(reporting, "Seed mở rộng · Cảnh báo tồn kho 2", 0);
	lowStockRule(reporting, "Seed mở rộng · Cảnh báo tồn kho 3", 0);
	lowStockRule(reporting, "Cảnh báo sắp hết hàng", 1);
	reporting.evaluateAlerts(T, {});
	reporting.evaluateAlerts(T, {});

	// Records stay per rule (own lifecycle/cooldown/recipients).
	assert.equal(reporting.listInstances(T, {}).total, 4);

	// Queue: one row per metric+value+limit.
	const queue = executive
		.listActionItems(T, {})
		.filter((item) => item.kind === "alert");
	assert.equal(queue.length, 2, JSON.stringify(queue.map((i) => i.title)));
	const limit0 = queue.find((item) => item.titleParams?.v2 === 0)!;
	const limit1 = queue.find((item) => item.titleParams?.v2 === 1)!;
	assert.equal(limit0.duplicateCount, 2);
	assert.equal(limit0.instanceIds?.length, 3);
	assert.equal(limit1.duplicateCount, 0);
	for (const item of queue) {
		assert.equal(item.titleKey, "mer.system.inbox.alertTitle");
		assert.equal(
			item.titleParams?.v0,
			"mer.dashboard.metric.inventory.lowStockCount",
		);
		assert.equal(item.titleParams?.v1, 171);
		assert.equal(
			item.metricKey,
			"mer.dashboard.metric.inventory.lowStockCount",
		);
		assert.equal(item.severityKey, "mer.dashboard.severity.warning");
		assert.ok(!item.title.includes("inventory.lowStockCount"), item.title);
		assert.ok(item.ruleNameKey?.startsWith("mer.system.seeded."));
	}

	// Briefing + overview agree with the queue; params are label keys.
	const briefing = executive.getBriefing(T, {});
	assert.equal(briefing.openAlerts.length, 2);
	assert.equal(
		briefing.openAlerts.find((a) => a.limit === 0)?.duplicateCount,
		2,
	);
	const attention = briefing.lineItems.filter(
		(line) => line.key === "mer.system.briefing.alertAttention",
	);
	assert.equal(attention.length, 2);
	for (const line of attention) {
		assert.equal(
			line.params.v0,
			"mer.dashboard.metric.inventory.lowStockCount",
		);
		assert.equal(line.params.v3, "mer.dashboard.severity.warning");
		assert.ok(!line.text.includes("inventory.lowStockCount"), line.text);
		assert.ok(!line.text.includes("severity warning"), line.text);
	}
	assert.equal(
		executive.getOverview(T, {}).inventoryAlerts.openAlertInstances,
		2,
	);
	const inbox = executive.prioritizedInbox(T, {});
	assert.equal(inbox.items.filter((item) => item.kind === "alert").length, 2);
});

test("legacy instance row (metric/value/limit only, rule gone) still yields key + params", () => {
	const { store, reporting, executive } = makeStack(0);
	const legacy: AlertInstance = {
		id: "legacy-instance-1",
		tenantId: T,
		ruleId: "deleted-rule",
		dedupeKey: "deleted-rule:*:*",
		metric: "inventory.lowStockCount",
		value: 171,
		limit: 0,
		status: "open",
		severity: "critical",
		occurrenceCount: 5,
		firstSeenAt: 1_700_000_000_000,
		lastSeenAt: 1_700_000_100_000,
		lastTriggeredAt: 1_700_000_100_000,
		reopenedCount: 0,
		escalationLevel: 0,
		sourceRefs: [],
		history: [{ at: 1_700_000_000_000, action: "triggered" }],
		createdAt: 1_700_000_000_000,
		updatedAt: 1_700_000_100_000,
	};
	store.insertInstance(legacy);

	const view = reporting.getInstance(T, legacy.id);
	assert.equal(view.titleKey, "mer.system.inbox.alertTitle");
	assert.equal(
		view.titleParams.v0,
		"mer.dashboard.metric.inventory.lowStockCount",
	);
	assert.equal(view.titleParams.v1, 171);
	assert.equal(view.titleParams.v2, 0);
	assert.equal(view.severityKey, "mer.dashboard.severity.critical");
	assert.equal(view.ruleName, undefined);
	assert.ok(!view.title.includes("inventory.lowStockCount"));

	const queue = executive
		.listActionItems(T, {})
		.filter((item) => item.kind === "alert");
	assert.equal(queue.length, 1);
	assert.equal(queue[0]!.titleKey, "mer.system.inbox.alertTitle");
	assert.equal(
		queue[0]!.titleParams?.v0,
		"mer.dashboard.metric.inventory.lowStockCount",
	);
	assert.ok(!queue[0]!.title.includes("inventory.lowStockCount"));
});
