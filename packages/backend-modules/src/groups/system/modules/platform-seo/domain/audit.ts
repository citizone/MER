import type {
  EntitySeoData,
  RedirectRule,
  SeoAuditFinding,
  SlugRecord,
  SitemapProviderRegistration,
} from "./platform-seo";
import { analyseRedirect } from "./redirects";
import { stableHash } from "./platform-seo";

/**
 * Site-wide SEO audit + health score (PSEO-15). The audit is a pure
 * function over a snapshot the service assembles from the registries
 * (settings, entities, slugs, redirects, sitemap providers, schema
 * validation results, CWV breaches, indexation records), which keeps
 * the scoring deterministic and unit-testable.
 *
 * Health score formula (documented, fixed):
 *   score = clamp(100 - 10*critical - 4*major - 1*minor, 0, 100)
 * A critical finding is a page Google cannot index or a registry
 * defect (missing title, redirect loop, 5xx); a major finding loses
 * ranking signals (missing description/schema, orphan, broken
 * target, CWV breach); a minor finding is hygiene (thin content,
 * missing image alt, duplicate content).
 */

export interface AuditEntityView {
  entity: EntitySeoData;
  /** Resolved metadata, undefined when resolution failed entirely. */
  metadata?: { title: string; description?: string };
  /** Whether the entity's JSON-LD passed the registry validator. */
  schemaValid: boolean;
  /** Whether any schema template exists for the entity's type. */
  schemaRegistered: boolean;
}

export interface AuditSnapshot {
  entities: AuditEntityView[];
  slugs: SlugRecord[];
  redirects: RedirectRule[];
  providers: SitemapProviderRegistration[];
  cwvBreaches: { path: string; pageType: string; detail: string }[];
  urlErrors: { path: string; statusCode: number; module?: string }[];
}

export function contentHashOf(entity: EntitySeoData): string {
  const basis = `${(entity.title ?? "").trim().toLowerCase()}|${(entity.description ?? "").trim().toLowerCase()}`;
  return stableHash(basis).toString(16);
}

export function wordCountOf(text: string | undefined): number {
  if (!text) return 0;
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

export const THIN_CONTENT_MIN_WORDS = 30;

export function runSiteAudit(snapshot: AuditSnapshot): {
  findings: SeoAuditFinding[];
  healthScore: number;
  counts: { critical: number; major: number; minor: number };
} {
  const findings: SeoAuditFinding[] = [];
  const push = (
    code: string,
    severity: SeoAuditFinding["severity"],
    message: string,
    path?: string,
    module?: string,
  ) => findings.push({ code, severity, message, path, module });

  const entityPaths = new Set(snapshot.entities.map((v) => v.entity.path));
  const slugPaths = new Set(
    snapshot.slugs
      .filter((slug) => slug.status === "active")
      .map((slug) => slug.path),
  );
  const sitemapPaths = new Set(
    snapshot.providers.flatMap((provider) =>
      provider.urls.map((url) => url.path),
    ),
  );
  const inbound = new Map<string, number>();
  for (const view of snapshot.entities) {
    for (const target of view.entity.linksTo) {
      inbound.set(target, (inbound.get(target) ?? 0) + 1);
    }
  }

  // Redirect registry health: chains/loops must not exist (they are
  // rejected at registration; the audit re-verifies defence-in-depth).
  for (const rule of snapshot.redirects) {
    const others = snapshot.redirects.filter((r) => r.id !== rule.id);
    const problem = analyseRedirect(others, rule);
    if (problem) {
      push(
        problem.kind === "loop" ? "redirect-loop" : "redirect-chain",
        "critical",
        problem.detail,
        rule.fromPath,
        rule.module,
      );
    }
    if (rule.statusCode === 301) {
      const targetKnown =
        slugPaths.has(rule.toPath) ||
        entityPaths.has(rule.toPath) ||
        /^https?:\/\//.test(rule.toPath);
      if (!targetKnown) {
        push(
          "broken-redirect-target",
          "major",
          `Redirect ${rule.fromPath} points at ${rule.toPath}, which is not a registered public URL`,
          rule.fromPath,
          rule.module,
        );
      }
    }
  }

  const hashOwners = new Map<string, string>();
  for (const view of snapshot.entities) {
    const { entity } = view;
    if (entity.indexable) {
      if (!view.metadata || view.metadata.title.trim() === "") {
        push(
          "missing-title",
          "critical",
          `Page ${entity.path} resolves no SEO title`,
          entity.path,
          entity.module,
        );
      } else if (!view.metadata.description) {
        push(
          "missing-description",
          "major",
          `Page ${entity.path} resolves no meta description`,
          entity.path,
          entity.module,
        );
      }
      if (!sitemapPaths.has(entity.path)) {
        push(
          "missing-from-sitemap",
          "major",
          `Indexable page ${entity.path} is in no sitemap provider`,
          entity.path,
          entity.module,
        );
      }
      if (entity.path !== "/" && (inbound.get(entity.path) ?? 0) === 0) {
        push(
          "orphan-page",
          "major",
          `Page ${entity.path} has no inbound internal links`,
          entity.path,
          entity.module,
        );
      }
    }
    if (!view.schemaRegistered) {
      push(
        "missing-schema",
        "major",
        `No JSON-LD registry entry for entity type "${entity.entityType}" (${entity.path})`,
        entity.path,
        entity.module,
      );
    } else if (!view.schemaValid) {
      push(
        "invalid-schema",
        "major",
        `JSON-LD for ${entity.path} fails the registry validator`,
        entity.path,
        entity.module,
      );
    }
    if (
      entity.description !== undefined &&
      wordCountOf(entity.description) > 0 &&
      wordCountOf(entity.description) < THIN_CONTENT_MIN_WORDS
    ) {
      push(
        "thin-content",
        "minor",
        `Page ${entity.path} has a thin description (${wordCountOf(entity.description)} words)`,
        entity.path,
        entity.module,
      );
    }
    const hash = contentHashOf(entity);
    const prior = hashOwners.get(hash);
    if (
      prior !== undefined &&
      (entity.title ?? entity.description) !== undefined
    ) {
      push(
        "duplicate-content",
        "minor",
        `Page ${entity.path} duplicates the content of ${prior}`,
        entity.path,
        entity.module,
      );
    } else {
      hashOwners.set(hash, entity.path);
    }
    for (const image of entity.images) {
      if (!image.alt || image.alt.trim() === "") {
        push(
          "missing-image-alt",
          "minor",
          `Image ${image.url} on ${entity.path} has no alt text`,
          entity.path,
          entity.module,
        );
      }
    }
    for (const target of entity.linksTo) {
      if (!entityPaths.has(target) && !slugPaths.has(target)) {
        push(
          "dangling-internal-link",
          "minor",
          `Page ${entity.path} links to unregistered URL ${target}`,
          entity.path,
          entity.module,
        );
      }
    }
    // Hreflang reciprocity (PSEO-10): every declared variant must
    // itself be a registered page, or the cluster is incomplete.
    for (const [variantLocale, variantPath] of Object.entries(
      entity.localePaths,
    )) {
      if (!entityPaths.has(variantPath) && !slugPaths.has(variantPath)) {
        push(
          "hreflang-incomplete",
          "major",
          `Page ${entity.path} declares a ${variantLocale} variant at ${variantPath}, which is not registered`,
          entity.path,
          entity.module,
        );
      }
    }
  }

  for (const breach of snapshot.cwvBreaches) {
    push(
      "cwv-breach",
      "major",
      `Core Web Vitals budget breached on ${breach.path} (${breach.pageType}): ${breach.detail}`,
      breach.path,
    );
  }
  for (const error of snapshot.urlErrors) {
    push(
      error.statusCode >= 500 ? "url-server-error" : "url-not-found",
      error.statusCode >= 500 ? "critical" : "major",
      `Crawler observed HTTP ${error.statusCode} on ${error.path}`,
      error.path,
      error.module,
    );
  }

  const counts = { critical: 0, major: 0, minor: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  const healthScore = Math.max(
    0,
    Math.min(100, 100 - 10 * counts.critical - 4 * counts.major - counts.minor),
  );
  return { findings, healthScore, counts };
}
