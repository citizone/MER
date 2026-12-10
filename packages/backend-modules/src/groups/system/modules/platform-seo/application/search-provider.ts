import { stableHash } from "../domain/platform-seo";

/**
 * Adapter seam for Google's search surfaces (PSEO-01/13/14). The
 * platform integrates Search Console and GA4 through this port: the
 * deterministic mock below stands in for the real API client so the
 * whole foundation is testable offline; the pilot (PSEO-NC05) swaps
 * in the OAuth-backed client behind the same interface. Nothing in
 * the service knows which implementation is wired. Domain ownership
 * is NOT part of this seam: it is proven by real DNS TXT lookup in
 * PlatformSeoService.verifyDomain.
 */
export interface SearchProvider {
  /** Daily Search Console + GA4 metrics for one property. */
  fetchDailyMetrics(input: {
    property: string;
    ga4PropertyId?: string;
    fromDate: string;
    toDate: string;
  }): {
    date: string;
    clicks: number;
    impressions: number;
    position: number;
    sessions: number;
  }[];
  /** Simulated crawler visit: bot hits observed for one URL. */
  crawlVisit(input: { url: string; at: number }): { botHits: number };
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

/**
 * Deterministic mock provider: the same property and date range
 * always yield the same metrics (hash-derived) and crawl hits are a
 * stable function of the URL. It never touches the network —
 * staging and contract tests run fully offline.
 */
export class MockSearchProvider implements SearchProvider {

  fetchDailyMetrics(input: {
    property: string;
    ga4PropertyId?: string;
    fromDate: string;
    toDate: string;
  }): {
    date: string;
    clicks: number;
    impressions: number;
    position: number;
    sessions: number;
  }[] {
    return eachDate(input.fromDate, input.toDate).map((date) => {
      const seed = stableHash(`${input.property}:${date}`);
      const impressions = 100 + (seed % 900);
      const clicks = Math.floor(impressions * (0.02 + (seed % 9) / 100));
      return {
        date,
        clicks,
        impressions,
        position: 3 + (seed % 40) / 10,
        sessions: Math.floor(clicks * 1.4) + (seed % 17),
      };
    });
  }

  crawlVisit(input: { url: string; at: number }): { botHits: number } {
    const day = new Date(input.at).toISOString().slice(0, 10);
    return { botHits: 1 + (stableHash(`${input.url}:${day}`) % 5) };
  }
}
