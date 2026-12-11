import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Dashboard contract: the admin home is the CEO dashboard (KPI cards,
 * revenue composition, revenue/orders time series, channel/store mix,
 * cost structure, order summary, action queue, ratio strip — real API
 * data only), the retained work-queue and open-alerts widgets sit
 * below it, and the onboarding checklist below them (collapsible,
 * dismissible, auto-hidden when complete). No UUID, onboarding step
 * code, permission name or technical source string is rendered in
 * dashboard components. The sidebar default is the professional
 * Velzon dark navy, not the brand-brown primary.
 */

const read = (path: string): string => readFileSync(path, "utf8");

const DASHBOARD_PAGE =
	"frontend/src/app/(with-layout)/dashboard/page.tsx";
const DASHBOARD_COMPONENTS = [
	DASHBOARD_PAGE,
	"frontend/src/components/mer/onboarding/OnboardingChecklist.tsx",
	"frontend/src/components/mer/executive/WorkQueueWidget.tsx",
	"frontend/src/components/mer/dashboard/RevenueOrdersChart.tsx",
	"frontend/src/components/mer/ceo/CeoDashboard.tsx",
	"frontend/src/components/mer/ceo/charts.tsx",
	"frontend/src/components/mer/ceo/format.ts",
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

test("dashboard leads with CEO dashboard, retained widgets below", () => {
	const src = read(DASHBOARD_PAGE);
	const pageStart = src.indexOf("export default function DashboardPage");
	assert.ok(pageStart > 0);
	const page = src.slice(pageStart);
	const ceo = page.indexOf("<CeoDashboard />");
	const workQueue = page.indexOf("<WorkQueueWidget />");
	const alerts = page.indexOf("<OpenAlertsWidget />");
	const onboarding = page.indexOf("<OnboardingPlacement />");
	assert.ok(ceo >= 0, "CEO dashboard leads the admin home");
	assert.ok(workQueue > ceo, "work queue retained below CEO dashboard");
	assert.ok(alerts > workQueue, "open alerts retained below work queue");
	assert.ok(
		onboarding > alerts,
		"onboarding checklist is below the business widgets",
	);
	assert.ok(
		!page.includes("<OnboardingChecklist"),
		"checklist only renders through the placement wrapper",
	);
	// CEO sections all present, wired to the executive CEO endpoint.
	const ceoSrc = read("frontend/src/components/mer/ceo/CeoDashboard.tsx");
	for (const section of [
		"mer.dashboard.title",
		"mer.ceo.revenueComposition",
		"mer.ceo.revenueOrdersByDay",
		"mer.ceo.revenueByChannel",
		"mer.ceo.revenueByStore",
		"mer.ceo.costStructure",
		"mer.ceo.orderSummary",
		"mer.ceo.actionQueue",
	]) {
		assert.ok(ceoSrc.includes(section), `CEO dashboard has ${section}`);
	}
	const ceoApi = read("frontend/src/components/mer/ceo/api.ts");
	const ceoLib = read("frontend/src/lib/mer/ceoDashboard.ts");
	assert.ok(
		ceoApi.includes("@/lib/mer/ceoDashboard") &&
			ceoLib.includes("/executive/ceo-dashboard"),
		"CEO dashboard reads the executive CEO endpoint",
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
