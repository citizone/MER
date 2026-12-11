import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ReportingAlertsService } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts.service";
import { InMemoryReportingAlertsStore } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts-store";
import { MockReportingNotifier } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-notifier";
import { BiBudgetingService } from "../../packages/backend-modules/src/groups/operations/modules/bi-budgeting/application/bi-budgeting.service";
import { InMemoryBiBudgetingStore } from "../../packages/backend-modules/src/groups/operations/modules/bi-budgeting/application/bi-budgeting-store";
import { ExecutiveWorkspaceService } from "../../packages/backend-modules/src/groups/operations/modules/executive-workspace/application/executive-workspace.service";
import { InMemoryExecutiveWorkspaceStore } from "../../packages/backend-modules/src/groups/operations/modules/executive-workspace/application/executive-workspace-store";
import { INDUSTRY_TEMPLATES } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/domain/platform-admin";
import { HANDOVER_CHECKLIST } from "../../packages/backend-modules/src/groups/system/modules/site-operations/domain/site-operations";
import {
	localizeBriefingLine,
	localizeSystemMessage,
	localizeSystemName,
} from "../../frontend/src/lib/mer/systemLabels";

/**
 * Backend-returned system strings (briefings, seeded report/KPI names,
 * templates, checklists, notifications) carry mer.system.* locale
 * keys + params so clients render them in the selected language,
 * while user-entered data stays verbatim. Legacy verbatim fields are
 * unchanged (additive API).
 */

const en = JSON.parse(
	readFileSync("frontend/src/components/Common/locales/en.json", "utf8"),
) as Record<string, string>;
const vi = JSON.parse(
	readFileSync("frontend/src/components/Common/locales/vi.json", "utf8"),
) as Record<string, string>;

/** Minimal react-i18next stand-in: {{v0}} interpolation, key fallback. */
function translator(dict: Record<string, string>) {
	return (key: string, params: Record<string, string | number> = {}) => {
		const template = dict[key];
		if (!template) return key;
		return template.replace(/\{\{(\w+)\}\}/g, (_m, name: string) =>
			String(params[name] ?? ""),
		);
	};
}
const tEn = translator(en);
const tVi = translator(vi);

test("every mer.system.* key referenced by backend/seed code exists in en+vi", () => {
	const files = execFileSync(
		"git",
		["ls-files", "packages/backend-modules/src", "apps/api/src/seed"],
		{ encoding: "utf8" },
	)
		.split("\n")
		.filter((f) => f.endsWith(".ts"));
	const referenced = new Set<string>();
	for (const file of files) {
		const source = readFileSync(file, "utf8");
		for (const match of source.matchAll(/"(mer\.system\.[\w.]+)"/g)) {
			referenced.add(match[1]!);
		}
	}
	assert.ok(referenced.size >= 70, `only ${referenced.size} keys referenced`);
	for (const key of referenced) {
		assert.ok(en[key], `missing en key ${key}`);
		assert.ok(vi[key], `missing vi key ${key}`);
		const placeholders = (s: string) =>
			[...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
		assert.deepEqual(
			placeholders(en[key]!),
			placeholders(vi[key]!),
			`placeholder mismatch ${key}`,
		);
	}
});

test("executive briefing lines render in en and vi, legacy lines kept", () => {
	const executive = new ExecutiveWorkspaceService(
		new InMemoryExecutiveWorkspaceStore(),
		{},
	);
	const briefing = executive.getBriefing("org-1");
	assert.equal(briefing.lineItems.length, briefing.lines.length);
	assert.deepEqual(
		briefing.lineItems.map((line) => line.text),
		briefing.lines,
	);
	for (const line of briefing.lineItems) {
		const renderedEn = localizeBriefingLine(tEn, line);
		const renderedVi = localizeBriefingLine(tVi, line);
		assert.notEqual(renderedEn, line.key);
		assert.notEqual(renderedVi, line.key);
		assert.ok(!renderedEn.includes("{{"), renderedEn);
		assert.ok(!renderedVi.includes("{{"), renderedVi);
	}
	const revenue = briefing.lineItems[0]!;
	assert.equal(revenue.key, "mer.system.briefing.revenue30d");
	assert.match(localizeBriefingLine(tEn, revenue), /^Revenue \(30 days\):/);
	assert.match(localizeBriefingLine(tVi, revenue), /^Doanh thu \(30 ngày\):/);

	const digest = executive.getExecutiveDigest("org-1");
	assert.deepEqual(digest.lineItems, briefing.lineItems);

	const ask = executive.askMetrics("org-1", { question: "Doanh thu?" });
	assert.equal(ask.answerKey, "mer.system.ask.revenue");
	assert.match(
		localizeSystemMessage(tVi, ask.answerKey, ask.answerParams, ask.answer),
		/^Doanh thu 30 ngày:/,
	);
	assert.match(
		localizeSystemMessage(tEn, ask.answerKey, ask.answerParams, ask.answer),
		/^Revenue in 30 days:/,
	);
});

test("seeded reporting names localise; user names stay verbatim", () => {
	const store = new InMemoryReportingAlertsStore();
	const reporting = new ReportingAlertsService(store, {});

	// Seeded definition: key derived from the stable code at create.
	const seeded = reporting.createDefinition("org-1", {
		code: "SALES-TOTAL",
		name: "Doanh thu bán hàng",
		category: "sales",
		metric: "sales.total",
	});
	assert.equal(seeded.nameKey, "mer.system.seeded.salesRevenueReport");
	assert.equal(localizeSystemName(tEn, seeded), "Sales revenue");
	assert.equal(localizeSystemName(tVi, seeded), "Doanh thu bán hàng");

	// User-entered definition: no key, verbatim in both languages.
	const user = reporting.createDefinition("org-1", {
		code: "MY-REPORT",
		name: "Báo cáo của tôi",
		category: "sales",
		metric: "sales.total",
	});
	assert.equal(user.nameKey, undefined);
	assert.equal(localizeSystemName(tEn, user), "Báo cáo của tôi");
	assert.equal(localizeSystemName(tVi, user), "Báo cáo của tôi");

	// Legacy row seeded before nameKey existed: derived on read.
	store.insertDefinition({
		id: "legacy-1",
		tenantId: "org-1",
		code: "SEED-EXT-SALES",
		name: "Seed mở rộng · Doanh thu",
		category: "sales",
		metric: "sales.total",
		windowDays: 30,
		dashboard: true,
		active: true,
		createdAt: 1,
		updatedAt: 1,
	});
	const legacy = reporting.getDefinition("org-1", "legacy-1");
	assert.equal(legacy.nameKey, "mer.system.seeded.seedExtRevenue");
	assert.equal(localizeSystemName(tEn, legacy), "Extended seed · Revenue");

	// Renaming a seeded record to user text clears the key.
	const renamed = reporting.updateDefinition("org-1", seeded.id, {
		name: "Doanh thu của shop",
	});
	assert.equal(renamed.nameKey, undefined);
	assert.equal(localizeSystemName(tEn, renamed), "Doanh thu của shop");

	// Seeded schedule/rule names (no stable code) derive from the name.
	const schedule = reporting.createSchedule("org-1", {
		definitionId: user.id,
		name: "Seed mở rộng · Báo cáo tuần",
		frequency: "weekly",
		channel: "email",
		recipients: ["a@example.vn"],
	});
	assert.equal(schedule.nameKey, "mer.system.seeded.seedExtWeeklyReport");
	const rule = reporting.createRule("org-1", {
		name: "Cảnh báo sắp hết hàng",
		metric: "inventory.lowStockCount",
		threshold: 1,
	});
	assert.equal(rule.nameKey, "mer.system.seeded.lowStockAlertRule");
	assert.equal(localizeSystemName(tEn, rule), "Low-stock alert");

	// Arbitrary locale keys cannot be attached to a record.
	assert.throws(
		() =>
			reporting.createDefinition("org-1", {
				code: "EVIL",
				name: "x",
				nameKey: "mer.executive.severity",
				category: "sales",
				metric: "sales.total",
			}),
		/nameKey must be a mer\.system\.\* locale key/,
	);
});

test("scheduled-report notification carries subject key + verbatim name param", () => {
	const notifier = new MockReportingNotifier();
	const reporting = new ReportingAlertsService(
		new InMemoryReportingAlertsStore(),
		{ notifier },
	);
	const definition = reporting.createDefinition("org-1", {
		code: "SALES-TOTAL",
		name: "Doanh thu bán hàng",
		category: "sales",
		metric: "sales.total",
	});
	reporting.createSchedule("org-1", {
		definitionId: definition.id,
		name: "Báo cáo tuần của tôi",
		frequency: "weekly",
		channel: "email",
		recipients: ["a@example.vn"],
		nextRunAt: Date.now() - 1000,
	});
	reporting.runDueSchedules("org-1");
	assert.equal(notifier.sent.length, 1);
	const delivery = notifier.sent[0]!;
	assert.equal(
		delivery.subjectKey,
		"mer.system.notification.scheduledReportSubject",
	);
	// The user-entered schedule name inside the param is never translated.
	assert.equal(
		localizeSystemMessage(
			tVi,
			delivery.subjectKey,
			delivery.subjectParams,
			delivery.subject,
		),
		"Báo cáo theo lịch: Báo cáo tuần của tôi",
	);
	assert.equal(
		localizeSystemMessage(
			tEn,
			delivery.subjectKey,
			delivery.subjectParams,
			delivery.subject,
		),
		"Scheduled report: Báo cáo tuần của tôi",
	);
});

test("seeded BI KPI/budget/scenario/widget/category names localise", () => {
	const bi = new BiBudgetingService(new InMemoryBiBudgetingStore(), {});

	const kpi = bi.createKpi("org-1", {
		key: "doanh-thu",
		name: "Doanh thu",
		kind: "sales.total",
	});
	assert.equal(kpi.nameKey, "mer.system.seeded.revenueKpi");
	assert.equal(localizeSystemName(tEn, kpi), "Revenue");
	assert.equal(localizeSystemName(tVi, kpi), "Doanh thu");

	// Same display name under a user-chosen key stays verbatim.
	const userKpi = bi.createKpi("org-1", {
		key: "my-revenue",
		name: "Doanh thu",
		kind: "sales.total",
	});
	assert.equal(userKpi.nameKey, undefined);
	assert.equal(localizeSystemName(tEn, userKpi), "Doanh thu");

	const budget = bi.createBudget("org-1", {
		name: "Seed mở rộng · Ngân sách năm",
		period: "2026-12",
	});
	assert.equal(budget.nameKey, "mer.system.seeded.seedExtAnnualBudget");
	const withLine = bi.addBudgetLine("org-1", budget.id, {
		accountCode: "632",
		category: "Giá vốn",
		amount: 1000,
	});
	assert.equal(
		withLine.lines[0]?.categoryKey,
		"mer.system.seeded.categoryCostOfGoods",
	);
	assert.equal(localizeSystemName(tEn, withLine.lines[0]!), "Cost of goods");

	const scenario = bi.createScenario("org-1", {
		budgetId: budget.id,
		name: "Seed mở rộng · Kịch bản tăng trưởng",
		revenueGrowthPct: 20,
	});
	assert.equal(scenario.nameKey, "mer.system.seeded.seedExtGrowthScenario");

	const widget = bi.createWidget("org-1", {
		role: "owner",
		type: "kpi",
		title: "Seed mở rộng · Widget doanh thu",
		kpiKey: "doanh-thu",
	});
	assert.equal(widget.titleKey, "mer.system.seeded.seedExtRevenueWidget");
	assert.equal(
		localizeSystemName(tEn, widget),
		"Extended seed · Revenue widget",
	);
	assert.equal(
		bi.listWidgets("org-1")[0]?.titleKey,
		"mer.system.seeded.seedExtRevenueWidget",
	);
});

test("industry templates and handover checklist carry label keys", () => {
	assert.ok(INDUSTRY_TEMPLATES.length >= 7);
	for (const template of INDUSTRY_TEMPLATES) {
		assert.ok(en[template.nameKey], template.nameKey);
		assert.ok(vi[template.nameKey], template.nameKey);
		assert.equal(vi[template.nameKey], template.name);
		assert.ok(en[template.descriptionKey], template.descriptionKey);
		assert.equal(vi[template.descriptionKey], template.description);
		for (const step of template.setupChecklist) {
			assert.equal(vi[step.labelKey], step.label);
			assert.ok(en[step.labelKey], step.labelKey);
		}
	}
	for (const item of HANDOVER_CHECKLIST) {
		assert.equal(en[item.labelKey], item.label);
		assert.ok(vi[item.labelKey], item.labelKey);
		assert.notEqual(vi[item.labelKey], item.label);
	}
});
