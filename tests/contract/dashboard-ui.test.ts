import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Sprint-2 dashboard contract: the admin home leads with KPI + chart +
 * business widgets, the onboarding checklist sits below them
 * (collapsible, dismissible, auto-hidden when complete), and no UUID,
 * onboarding step code, permission name or technical source string is
 * rendered in dashboard components. The sidebar default is the
 * professional Velzon dark navy, not the brand-brown primary.
 */

const read = (path: string): string => readFileSync(path, "utf8");

const DASHBOARD_PAGE =
	"frontend/src/app/(with-layout)/dashboard/page.tsx";
const DASHBOARD_COMPONENTS = [
	DASHBOARD_PAGE,
	"frontend/src/components/mer/onboarding/OnboardingChecklist.tsx",
	"frontend/src/components/mer/executive/WorkQueueWidget.tsx",
	"frontend/src/components/mer/dashboard/RevenueOrdersChart.tsx",
];

const UUID_LITERAL =
	/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

test("dashboard components render no UUIDs or step codes", () => {
	for (const file of DASHBOARD_COMPONENTS) {
		const src = read(file);
		assert.ok(!UUID_LITERAL.test(src), `${file} contains a UUID literal`);
		for (const forbidden of [
			"shortId(",
			"({step.code})",
			"{step.actionPermission}",
			"currentStepCode",
			"draftRef",
			"db:seed",
			"Nguồn: ${",
			".revenue.source}",
			".orders.source}",
		]) {
			assert.ok(
				!src.includes(forbidden),
				`${file} must not render ${forbidden}`,
			);
		}
	}
});

test("dashboard leads with KPI + chart + business, onboarding below", () => {
	const src = read(DASHBOARD_PAGE);
	const pageStart = src.indexOf("export default function DashboardPage");
	assert.ok(pageStart > 0);
	const page = src.slice(pageStart);
	const kpi = page.indexOf("Doanh thu (30 ngày)");
	const chart = page.indexOf("Doanh thu & đơn hàng");
	const recent = page.indexOf("Đơn hàng gần đây");
	const onboarding = page.indexOf("<OnboardingPlacement />");
	const moduleHub = page.indexOf("MENU_GROUP_ORDER.map");
	assert.ok(kpi >= 0 && chart > kpi, "KPI row leads, chart follows");
	assert.ok(recent > chart, "business widgets follow the chart");
	assert.ok(
		onboarding > recent,
		"onboarding checklist is below the business widgets",
	);
	assert.ok(
		moduleHub > onboarding,
		"onboarding sits above the module hub, not at the top",
	);
	assert.ok(
		!page.includes("<OnboardingChecklist"),
		"checklist only renders through the placement wrapper",
	);
});

test("onboarding placement is collapsible, dismissible, auto-hides", () => {
	const src = read(DASHBOARD_PAGE);
	assert.ok(src.includes("<Collapse"), "checklist is collapsible");
	assert.ok(
		src.includes("mer-onboarding-dismissed-at"),
		"dismissal is persisted",
	);
	assert.ok(
		src.includes("flow.nextStep === null"),
		"completion is checked so the wrapper auto-hides",
	);
	assert.ok(src.includes("if (complete !== false) return null"));
	// Chart is wired to the read-only reporting time-series, not a
	// client-side fold over a capped order list.
	const overview = read("frontend/src/lib/mer/overview.ts");
	assert.ok(overview.includes("getSalesTimeSeries"));
	assert.ok(src.includes("data?.series"));
});

test("sidebar default is professional Velzon dark, not brand brown", () => {
	const reducer = read("frontend/src/slices/layouts/reducer.ts");
	assert.ok(
		reducer.includes("leftSidebarType: LAYOUT_SIDEBAR_TYPES.DARK"),
		"fresh login defaults to the dark sidebar",
	);
	const custom = read("frontend/src/assets/scss/custom.scss");
	assert.ok(
		custom.includes('[data-theme="default"][data-sidebar="dark"]'),
		"dark sidebar override is scoped to the default theme",
	);
	assert.ok(
		custom.includes("--vz-vertical-menu-bg: #405189"),
		"dark sidebar uses Velzon navy #405189",
	);
});

test("reporting/BI screens use shared CRUD and show no technical codes", () => {
	for (const file of [
		"frontend/src/components/mer/reporting/ReportingSection.tsx",
		"frontend/src/components/mer/bi/BiSection.tsx",
	]) {
		const src = read(file);
		for (const required of [
			"CrudDataTable",
			"CrudFormModal",
			"DeleteConfirmModal",
			"searchPlaceholder",
			"CrudRowActions",
		]) {
			assert.ok(src.includes(required), `${file} uses ${required}`);
		}
		for (const forbidden of ["DATA-", "BI-08", "shortId(", "db:seed"]) {
			assert.ok(!src.includes(forbidden), `${file} must not show ${forbidden}`);
		}
		assert.ok(!UUID_LITERAL.test(src), `${file} contains a UUID literal`);
	}
});
