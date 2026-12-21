import { stableHash } from "../domain/platform-seo";
import { SERP_FEATURES, type SerpFeature } from "../domain/visibility";

/**
 * Adapter seam for Search Console appearance data (PSEO-22): which
 * SERP features (sitelinks, local pack, rich results, grouped
 * results, searchbox) each page held per day. The pilot (PSEO-NC05)
 * swaps in the OAuth-backed Search Console client behind this
 * interface; the bundled mock is deterministic (hash-derived from
 * property + page + feature + date) and its rows are always
 * labelled mock data, never real Search Console evidence.
 */
export interface SerpAppearanceRow {
	date: string;
	page: string;
	query: string;
	feature: SerpFeature;
	present: boolean;
	clicks: number;
	impressions: number;
	position: number;
}

export interface SerpProvider {
	/** Stable implementation id recorded on sync results. */
	readonly id: string;
	fetchAppearance(input: {
		property: string;
		domain: string;
		fromDate: string;
		toDate: string;
		pages: readonly string[];
	}): SerpAppearanceRow[];
}

function eachDate(fromDate: string, toDate: string): string[] {
	const dates: string[] = [];
	const start = Date.parse(`${fromDate}T00:00:00Z`);
	const end = Date.parse(`${toDate}T00:00:00Z`);
	if (Number.isNaN(start) || Number.isNaN(end) || end < start) return dates;
	for (let t = start; t <= end; t += 86_400_000) {
		dates.push(new Date(t).toISOString().slice(0, 10));
	}
	return dates;
}

/** Presence bias per feature (share of days, out of 10). */
const FEATURE_BIAS: Record<SerpFeature, number> = {
	sitelinks: 6,
	"local-pack": 5,
	"rich-results": 7,
	"grouped-results": 4,
	searchbox: 3,
};

function queryFor(page: string): string {
	if (page === "/") return "mer shop";
	const segment = page
		.split("/")
		.filter((part) => part.length > 0)
		.pop();
	return (segment ?? "mer shop").replace(/-/g, " ");
}

export class MockSerpProvider implements SerpProvider {
	readonly id = "mock-serp";

	fetchAppearance(input: {
		property: string;
		domain: string;
		fromDate: string;
		toDate: string;
		pages: readonly string[];
	}): SerpAppearanceRow[] {
		const rows: SerpAppearanceRow[] = [];
		for (const date of eachDate(input.fromDate, input.toDate)) {
			for (const page of input.pages) {
				for (const feature of SERP_FEATURES) {
					const seed = stableHash(
						`${input.property}:${page}:${feature}:${date}`,
					);
					const present = seed % 10 < FEATURE_BIAS[feature];
					rows.push({
						date,
						page,
						query: queryFor(page),
						feature,
						present,
						clicks: present ? seed % 50 : 0,
						impressions: present ? 100 + (seed % 400) : seed % 20,
						position: present ? 1 + (seed % 30) / 10 : 0,
					});
				}
			}
		}
		return rows;
	}
}
