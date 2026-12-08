# modules-platform-seo (Platform SEO & Google Search Foundation)

**Group:** system (G — platform & integrations) · **Notion:** modules-platform-seo · **REST base:** `/api/v1/orgs/:orgId/seo`

## Mission

The shared SEO foundation for the WHOLE project, built to Google's
published standards: every public surface of every module resolves
its metadata, canonical, redirects, sitemap entries and structured
data through here. It is deliberately distinct from
modules-product-seo, which owns product/catalogue/tag content SEO
and the Merchant feed and registers into this foundation like any
other module (PSEO-NC02).

> Route-shape note: the Notion module page sketches the surface as
> `/api/v1/seo/...`; the repo's org-scope convention (ARCH-03 +
> module-groups contract) puts tenant surfaces under
> `/api/v1/orgs/:orgId/seo/...`, with the same segment names
> (settings, metadata, redirects, sitemaps, schema, audits,
> indexation, search-console).

## Scope

- **Settings (PSEO-01)**: per-tenant site identity, locales and
  domains. Each domain gets a deterministic DNS TXT verification
  token (`mer-seo-site-verification=…`, FNV-1a of tenant + domain);
  verification flips the domain to `verified` only when the
  presented token matches, through the SearchProvider seam.
- **Metadata framework (PSEO-02)**: one title/description template
  per page type (home, product, category, tag, article, service,
  landing, job, store-location, faq, event, page) with `{name}`,
  `{brand}`, `{price}`, `{category}`, `{site}` interpolation,
  160-char description clamp, and a resolve endpoint returning the
  full meta set — title, description, canonical, robots, Open
  Graph, Twitter card and hreflang alternates. A page that resolves
  an empty title is refused (422): no page ships without metadata.
- **Rendering + HTTP status (PSEO-03)**: the serving contract —
  crawlers get prerendered HTML, active slug → 200, redirect → 301,
  retired slug / 410 rule → 410 Gone, unknown → 404; soft-404s are
  forbidden. `rendering/evaluate` returns the decision for a path +
  user agent.
- **Slug + redirect registry (PSEO-04)**: one registry for all
  modules. Slug conflicts are 409; redirect chains and loops are
  rejected at registration with the reason (a target that is itself
  a redirect source, a self-loop, or a cycle) — Google treats both
  as crawl waste.
- **Sitemap aggregation (PSEO-05)**: modules register providers
  (their public URL sets); the foundation merges them into one
  sitemap index per domain, one child file per provider type, split
  at the 50,000-URL protocol limit, with Google image-extension
  entries. robots.txt is generated from the same settings so the
  two can never disagree about the host.
- **JSON-LD registry (PSEO-06)**: registry entries for
  Organization, LocalBusiness, WebSite (+ SearchAction),
  BreadcrumbList, ItemList, Article, JobPosting, FAQPage, Service
  and Event declare the fields Google requires; the validator
  reports every problem (missing field, wrong @type, bad URL/date)
  and the render endpoint refuses to emit invalid schema (422
  `SCHEMA_INVALID`). Product structured data stays with
  product-seo. Rendered types: organization/website from settings,
  store from the local profile, breadcrumb from a registered
  entity's path, everything else from the entity's registered
  schema fields.
- **Entity projections (PSEO-NC02)**: owning modules push public
  projections (ids + public fields only) via `POST /seo/entities`;
  platform-seo never reads another module's store. Products are
  the one pull case: they resolve through ProductSeoService's
  public surface when no projection was registered.
- **Non-product / local / image SEO (PSEO-07..09)**: landing,
  service, article, job and store-location page types are
  first-class template citizens; the local business profile feeds
  the LocalBusiness JSON-LD (address, geo, opening hours, sameAs)
  and the Google Business Profile shape; image entries ride the
  sitemap image extension and the audit flags images without alt
  text.
- **Hreflang (PSEO-10)**: entities declare locale variants;
  resolution emits the alternate set plus `x-default`, and the
  audit flags variants that are not themselves registered
  (incomplete clusters).
- **Core Web Vitals (PSEO-11)**: per-page-type budgets defaulting
  to Google's good thresholds (LCP 2500 ms, INP 200 ms, CLS 0.1);
  measurements are recorded against budgets and breaches are
  listed for the audit and the gate.
- **Internal linking (PSEO-12)**: deterministic suggestions —
  topical token overlap, same-module affinity, sparse-outbound
  sources, orphan boost — plus a link-graph snapshot (inbound /
  outbound per page).
- **Crawl + indexation (PSEO-13)**: a URL registry with index
  status; a re-crawl (provider seam, deterministic) re-resolves
  each URL's HTTP decision, compares content hashes for change
  detection and refreshes issue flags (http-error, redirect,
  noindex, thin-content, content-changed).
- **Search Console + GA4 (PSEO-14)**: per-domain property config
  (GSC property, GA4 property id) and daily metrics sync through
  the SearchProvider adapter seam. The bundled provider is a
  deterministic mock; the OAuth-backed Google client belongs to
  the pilot (PSEO-NC05), and mock rows are always labelled as
  such — never presented as real Search Console data.
- **Site-wide audit + SEO Gate (PSEO-15)**: an audit run checks
  every registry — missing title/description, broken redirect
  targets, chains/loops, orphan pages, thin/duplicate content,
  missing or invalid schema, missing image alt, incomplete
  hreflang, CWV breaches, crawler-observed HTTP errors — and
  scores the site with the fixed formula
  `score = clamp(100 − 10·critical − 4·major − 1·minor, 0, 100)`.
  The gate endpoint compares the latest run with the tenant's
  thresholds (default: score ≥ 80, 0 critical, 0 CWV breaches)
  and returns pass/fail with reasons; `releaseId` links the
  verdict to a release-progress gate by ID only.

## Search visibility extension (Phase-2 Batch 14, PSEO-16..22)

- **Sitelinks readiness (PSEO-16)**: a per-domain report over the
  PSEO-04 registry. Every sitelink-candidate page type (home,
  category, landing, service, store-location, page, faq, event,
  job, article) is scored on six preconditions — reachable within
  2 clicks of home (BFS over the declared internal links), not an
  orphan, indexable, complete metadata, present in a sitemap
  provider, and a unique canonical title (the anchor-text source).
  The site score is the mean of the page scores; the report states
  plainly that Google alone decides sitelinks.
- **Sitelink searchbox (PSEO-17)**: per-tenant WebSite +
  SearchAction configuration (search path, query parameter, target
  template that must carry `{search_term_string}` exactly once),
  rendered as JSON-LD and validated three ways — the PSEO-06
  registry validation, the PSEO-03 Googlebot rendering decision
  for the search path, and the generated robots.txt.
- **Local pack per branch (PSEO-18)**: branch local profiles
  reference the owning module's branch by `branchEntityId` only
  and carry NAP, geo, opening hours and category. Each active
  branch gets an indexable `store-location` entity projection and
  a slot in the `locations` sitemap provider; its LocalBusiness
  JSON-LD (with `url` and `hasMap`) is validated against the
  registry's `store` template.
- **Google Business Profile sync (PSEO-19)**: MER is the system
  of record; GBP sync runs through the `GbpProvider` seam (the
  bundled provider is a deterministic mock, labelled in every
  response). One idempotent sync record per branch with a stable
  remote location id, the local→GBP field mapping, per-field
  errors instead of hard failures, a canonical GBP export, a
  website ↔ GBP NAP consistency report (profile edits after a
  sync show up as drift/mismatches until re-synced) and a
  review-response reminder flow. Creating/updating the actual
  Google listings remains operator work guided by the export +
  checklist, and the OAuth-backed GBP client is pilot scope.
- **Geo / region landing pages (PSEO-20)**: province/city pages
  with localized metadata, their branches and featured paths,
  registered as `landing` entity projections and in the `regions`
  sitemap provider. A near-duplicate guard compares section text
  by Jaccard token similarity and warns at or above the
  configured threshold (default 0.8). A visitor's region choice
  is remembered per visitor id.
- **Grouped results / topic clusters (PSEO-21)**: a cluster is
  one pillar page plus satellites, each owning exactly one
  search intent. Evaluation reports cannibalization conflicts
  (duplicate intent, duplicate title, unregistered member,
  missing pillar) and in-cluster link suggestions produced by
  the PSEO-12 engine restricted to cluster members.
- **SERP-feature tracking (PSEO-22)**: appearance records
  (sitelinks, local-pack, rich-results, grouped-results,
  searchbox) per page × query × day, synced through the
  `SerpProvider` seam for verified domains only (mock rows are
  labelled, never presented as real Search Console data), with a
  per-feature trend view. The alert evaluation compares a
  baseline window with the current window for key pages
  (sitelink candidates + branch pages) and emits
  `platform-seo.serp-feature-lost` when a page held a feature in
  the baseline, still appears in the current window, and no
  longer holds it.

## Backbone linkage

- Emits `platform-seo.audit-completed` and
  `platform-seo.redirect-registered` on the shared outbox
  (registered in the backend-platform event registry, payload map
  + type list). Batch 14 adds `platform-seo.serp-features-synced`
  and `platform-seo.serp-feature-lost` on the same registry.
- Every mutation writes an audit-activity entry with a correlation
  ID; reads/writes are permission-gated (`platform-seo.read` /
  `platform-seo.manage`).
- Master data is referenced by ID / owning-module services only:
  product data via ProductSeoService, release gates via
  release-progress IDs.

## Domain architecture policy (Phase-2 Batch 15, PSEO-23)

The platform runs on ONE domain — mercms.shop — split by role into
subdomains (ARCH-18..23). `domain/host-policy.ts` is the single
source of truth and the foundation enforces it everywhere:

| Host | Role | Index | Sitemap | robots.txt |
| --- | --- | --- | --- | --- |
| mercms.shop | storefront | yes | yes | standard (defaults + tenant additions) |
| docs.mercms.shop | docs | yes | yes | standard |
| www.mercms.shop | redirect | no (301 → apex) | never | — |
| admin.mercms.shop | admin | forced noindex,nofollow | never | Disallow: / |
| api.mercms.shop | api | forced noindex,nofollow | never | Disallow: / |

- Enforcement: `resolveMetadata` forces the host's robots value and
  builds canonical URLs on the canonical host (www → apex);
  `generateSitemapIndex` throws for a non-eligible host instead of
  emitting an empty file; `generateRobotsTxt` returns disallow-all
  for admin/api. Unlisted mercms.shop subdomains fail closed.
- Settings model: every registered domain is stamped with
  `hostRole` + `indexation` in `SeoDomainConfig`; the platform
  policy wins over tenant input, so an admin host can never be saved
  as indexable. `PlatformSeoService.describeHostPolicy(host)`
  exposes the effective policy. Tenant custom domains keep the
  "tenant" role — their own settings decide.
- The same rules are enforced a second time at the edge (nginx
  X-Robots-Tag + robots.txt on admin/api, ARCH-19/20) so neither
  layer alone can leak an internal host into the index.
- Search Console coverage is ONE Domain Property for mercms.shop
  (operator-created, see `docs/runbooks/domain-mercms-shop.md`
  Step 7 and the DNS record in `docs/dns-inventory.md` §3); real
  per-subdomain GSC data arrives with the pilot (PSEO-NC05).

## Pilot boundary (PSEO-NC05)

Real Search Console / GA4 data requires the tenant's verified
Google property and the OAuth-backed provider; real index/CTR
evidence closes the pilot card. The same boundary applies to
Google Business Profile: Batch 14 syncs through the deterministic
mock GbpProvider, and the real GBP API client (plus the SERP
appearance data behind PSEO-22) lands with the pilot. Everything
else in this module is deterministic and testable offline.
