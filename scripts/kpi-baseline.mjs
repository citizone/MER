#!/usr/bin/env node
/**
 * MER KPI baseline capture (REL-05) — reads the reporting-alerts
 * metric feed for one org and prints a dated baseline table that can
 * be attached to the release gate evidence before a pilot starts,
 * then re-run after the pilot for comparison.
 *
 * Usage:
 *   MER_ORG_ID=<uuid> MER_API_TOKEN=<session token> \
 *     node scripts/kpi-baseline.mjs [windowDays]
 *   API_URL=https://api.mercms.shop/api/v1   (default)
 *
 * The token is read from the environment and never printed. The
 * baseline is only as real as the org's data: run it against the
 * pilot org, not an empty demo org.
 */
const API_URL = (process.env.API_URL || "https://api.mercms.shop/api/v1").replace(/\/$/, "");
const ORG_ID = process.env.MER_ORG_ID || "";
const TOKEN = process.env.MER_API_TOKEN || "";
const WINDOW_DAYS = process.argv[2] || "30";

async function main() {
	if (!ORG_ID || !TOKEN) {
		console.error("MER_ORG_ID and MER_API_TOKEN must be set.");
		process.exit(1);
	}
	const response = await fetch(
		`${API_URL}/orgs/${ORG_ID}/reporting/metrics?windowDays=${encodeURIComponent(WINDOW_DAYS)}`,
		{ headers: { authorization: `Bearer ${TOKEN}` } },
	);
	const payload = await response.json().catch(() => null);
	const metrics = payload?.data ?? payload;
	if (response.status !== 200 || !Array.isArray(metrics)) {
		console.error(`KPI baseline failed: metrics read returned ${response.status}.`);
		process.exit(1);
	}
	console.log(
		`KPI baseline — org ${ORG_ID}, window ${WINDOW_DAYS} days, captured ${new Date().toISOString()}`,
	);
	for (const metric of metrics) {
		console.log(`${metric.metric}\t${metric.value}`);
	}
}

main().catch((error) => {
	console.error(
		`KPI baseline failed: ${error instanceof Error ? error.message : String(error)}`,
	);
	process.exit(1);
});
