import type {
  EntitySeoData,
  SeoFindingSeverity,
  UrlIndexRecord,
} from "./platform-seo";
import { THIN_CONTENT_MIN_WORDS, wordCountOf } from "./audit";

/**
 * Per-page search health + imported search snapshots (PSEO-UP26).
 *
 * The health score is a pure function over facts the service
 * assembles from the module's own registries (metadata, sitemap,
 * schema, links, CWV, indexation) plus the latest IMPORTED search
 * snapshot row for the page. Rank/index data from an external
 * search engine is a seam: rows are imported by the operator /
 * adapter (`source` names where they came from) and are never
 * fabricated here.
 *
 * Score: start at 100, deduct per issue (see DEDUCTIONS), clamp
 * 0..100. Critical issues are things that keep a page out of the
 * index; major issues lose ranking signals; minor issues are
 * hygiene. Every issue carries a concrete fix and a priority
 * (critical=P0, major=P1, minor=P2) for the fix queue.
 */

export interface SearchSnapshotRecord {
  id: string;
  tenantId: string;
  /** Where the row came from, e.g. "search-console-export", "manual". */
  source: string;
  /** Epoch milliseconds the snapshot was captured at the source. */
  capturedAt: number;
  path: string;
  /** Tracked query; undefined = page-level row. */
  query?: string;
  /** Average position; null = not ranking / not reported. */
  position: number | null;
  indexed: boolean;
  impressions?: number;
  clicks?: number;
  importedAt: number;
}

export type SearchHealthAlertType = "deindexed" | "rank-drop" | "rank-lost";

export interface SearchHealthAlert {
  id: string;
  tenantId: string;
  type: SearchHealthAlertType;
  severity: SeoFindingSeverity;
  path: string;
  query?: string;
  previousPosition: number | null;
  currentPosition: number | null;
  previousCapturedAt: number;
  currentCapturedAt: number;
  source: string;
  message: string;
  status: "open" | "acknowledged";
  createdAt: number;
  acknowledgedAt?: number;
}

export interface PageHealthIssue {
  code: string;
  severity: SeoFindingSeverity;
  priority: "P0" | "P1" | "P2";
  message: string;
  fix: string;
  /** Points deducted from the page score for this issue. */
  deduction: number;
}

export interface PageHealth {
  path: string;
  entityType: string;
  entityId: string;
  module: string;
  pageType: string;
  indexable: boolean;
  score: number;
  grade: "good" | "needs-work" | "poor";
  issues: PageHealthIssue[];
  latestSnapshot?: {
    source: string;
    capturedAt: number;
    indexed: boolean;
    position: number | null;
  };
}

export interface SeoFixTask extends PageHealthIssue {
  path: string;
  module: string;
  pageScore: number;
}

export interface PageHealthFacts {
  entity: EntitySeoData;
  /** Resolved metadata; undefined when resolution failed. */
  metadata?: { title: string; description?: string };
  inSitemap: boolean;
  inboundLinkCount: number;
  schemaRegistered: boolean;
  schemaValid: boolean;
  cwvBreachCount: number;
  urlRecord?: UrlIndexRecord;
  latestSnapshot?: SearchSnapshotRecord;
  /** Paths that exist (entities + active slugs) for link checks. */
  knownPaths: ReadonlySet<string>;
}

const PRIORITY: Record<SeoFindingSeverity, PageHealthIssue["priority"]> = {
  critical: "P0",
  major: "P1",
  minor: "P2",
};

export function scorePageHealth(facts: PageHealthFacts): PageHealth {
  const { entity } = facts;
  const issues: PageHealthIssue[] = [];
  const push = (
    code: string,
    severity: SeoFindingSeverity,
    deduction: number,
    message: string,
    fix: string,
  ) =>
    issues.push({
      code,
      severity,
      priority: PRIORITY[severity],
      message,
      fix,
      deduction,
    });

  if (entity.indexable) {
    if (!facts.metadata || facts.metadata.title.trim() === "") {
      push(
        "missing-title",
        "critical",
        30,
        `Page ${entity.path} resolves no SEO title`,
        "Set an entity title or a metadata template that resolves a title",
      );
    } else {
      if (facts.metadata.title.length > 60)
        push(
          "title-too-long",
          "minor",
          3,
          `Title of ${entity.path} is ${facts.metadata.title.length} characters (> 60)`,
          "Shorten the title to at most 60 characters",
        );
      if (!facts.metadata.description)
        push(
          "missing-description",
          "major",
          15,
          `Page ${entity.path} resolves no meta description`,
          "Write a meta description (or template) for this page",
        );
      else if (facts.metadata.description.length > 160)
        push(
          "description-too-long",
          "minor",
          3,
          `Meta description of ${entity.path} is ${facts.metadata.description.length} characters (> 160)`,
          "Shorten the meta description to at most 160 characters",
        );
    }
    if (!facts.inSitemap)
      push(
        "missing-from-sitemap",
        "major",
        15,
        `Indexable page ${entity.path} is in no sitemap provider`,
        "Provision the page (or register its sitemap provider) so it enters the sitemap",
      );
    if (entity.path !== "/" && facts.inboundLinkCount === 0)
      push(
        "orphan-page",
        "major",
        10,
        `Page ${entity.path} has no inbound internal links`,
        "Link to this page from a related page (see link suggestions)",
      );
    if (facts.urlRecord?.statusCode !== null && facts.urlRecord?.statusCode !== undefined && facts.urlRecord.statusCode >= 400)
      push(
        "url-http-error",
        "critical",
        30,
        `Crawler observed HTTP ${facts.urlRecord.statusCode} on ${entity.path}`,
        "Fix the page so it serves HTTP 200, or retire/redirect the URL",
      );
    else if (facts.urlRecord?.indexStatus === "not-indexed")
      push(
        "not-indexed",
        "critical",
        20,
        `Indexation monitor reports ${entity.path} as not indexed`,
        "Check robots/canonical for this page and request re-crawl",
      );
    if (facts.latestSnapshot && !facts.latestSnapshot.indexed)
      push(
        "deindexed",
        "critical",
        25,
        `Latest imported snapshot (${facts.latestSnapshot.source}) reports ${entity.path} as not indexed`,
        "Investigate the deindexing (robots, noindex, canonical, manual action) and request re-indexing",
      );
  }
  if (!facts.schemaRegistered)
    push(
      "missing-schema",
      "major",
      15,
      `No JSON-LD registry entry for entity type "${entity.entityType}" (${entity.path})`,
      "Register a schema template for this entity type or provision the page",
    );
  else if (!facts.schemaValid)
    push(
      "invalid-schema",
      "major",
      15,
      `JSON-LD for ${entity.path} fails the registry validator`,
      "Fill the required schema fields for this page",
    );
  if (facts.cwvBreachCount > 0)
    push(
      "cwv-breach",
      "major",
      10,
      `Core Web Vitals budget breached on ${entity.path} (${facts.cwvBreachCount} measurement(s))`,
      "Bring LCP/INP/CLS within the page-type budget",
    );
  const words = wordCountOf(entity.description);
  if (words > 0 && words < THIN_CONTENT_MIN_WORDS)
    push(
      "thin-content",
      "minor",
      5,
      `Page ${entity.path} has a thin description (${words} words)`,
      `Expand the description to at least ${THIN_CONTENT_MIN_WORDS} words`,
    );
  const missingAlt = entity.images.filter(
    (image) => !image.alt || image.alt.trim() === "",
  ).length;
  if (missingAlt > 0)
    push(
      "missing-image-alt",
      "minor",
      Math.min(6, missingAlt * 2),
      `${missingAlt} image(s) on ${entity.path} have no alt text`,
      "Add descriptive alt text to every image",
    );
  const dangling = entity.linksTo.filter(
    (target) => !facts.knownPaths.has(target),
  );
  if (dangling.length > 0)
    push(
      "dangling-internal-link",
      "minor",
      Math.min(9, dangling.length * 3),
      `Page ${entity.path} links to unregistered URL(s): ${dangling.join(", ")}`,
      "Point the links at registered pages or register the targets",
    );

  const deduction = issues.reduce((sum, issue) => sum + issue.deduction, 0);
  const score = Math.max(0, Math.min(100, 100 - deduction));
  return {
    path: entity.path,
    entityType: entity.entityType,
    entityId: entity.entityId,
    module: entity.module,
    pageType: entity.pageType,
    indexable: entity.indexable,
    score,
    grade: score >= 80 ? "good" : score >= 50 ? "needs-work" : "poor",
    issues,
    latestSnapshot: facts.latestSnapshot
      ? {
          source: facts.latestSnapshot.source,
          capturedAt: facts.latestSnapshot.capturedAt,
          indexed: facts.latestSnapshot.indexed,
          position: facts.latestSnapshot.position,
        }
      : undefined,
  };
}
