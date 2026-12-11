# REST API coverage

> Audit lịch sử 2026-12-03/04 (30 module lúc đó). Số route hiện hành: [index.md](index.md) và `docs/modules/<slug>.md`.

Audit of the REST surface of all 30 backend modules (ARCH-22, 2026-12-03;
batch-4a industry modules and batch-4b modules added the same day;
gap-1 session-1 routes added 2026-12-04).
Every route below is declared in the module's HTTP controller(s) and is
mirrored 1:1 in `ROUTE_INVENTORY` (`tests/contract/module-groups.test.ts`),
which the contract tests check against the module catalog. All routes
follow the ARCH-03 standard: versioned path
`/api/v1/orgs/:orgId/...`, the shared response envelope, and a declared
permission on every handler. Phase-2 Batch 12 adds the single
deliberate exception: the platform-admin surface is platform-scoped
(`/api/v1/platform/...`, CORE-01) because tenants are its resources,
plus one tenant-readable branding route under the org base.

## Coverage by module

| Group | Module | Routes | Status |
| --- | --- | ---: | --- |
| system | architecture-operations | 4 | Complete |
| system | user-accounts | 34 | Complete — 3 added for onboarding progress (UX-07-T2: GET/PUT/DELETE `/orgs/:orgId/onboarding/progress[/:flowId]`, permissions `user-accounts.onboarding.read/write`); the count also now includes the 3 auth routes (register, forgot-password, reset-password) that the route inventory already carried but this table had not counted; 2 added in Phase-2 Batch 8 (USR-09 credential verification with lockout policy + audit, CORE-10-T1 role-permission preview); 5 added in Phase-2 Batch 9 (GAP-20 multi-role staff: job-role preview, assign/remove job role, role-context switch recorded in audit, effective-permissions view; USR-09 response now carries roles + job roles + effective permissions) |
| system | audit-activity | 4 | Complete |
| system | multi-company | 9 | Complete — 1 added in Phase-2 Batch 9 (GAP-17 chain points settlement booked as an intercompany record, idempotent by derived reference) |
| ecommerce | catalog | 17 | Complete — 5 added in gap-1 (GAP-01 variant CRUD); 3 added in Phase-2 Batch 9 (GAP-15 faceted search + facet index with other-dimension counts and stock availability via the inventory lookup, GAP-16 build quote for configurable-build products); 4 added in Phase-2 Batch 11 (PIM-01 SKU generation rules list/create + PIM-02 combo availability + PIM-01 unit-conversion endpoint) |
| ecommerce | product-seo | 23 | Complete — 2 added in ARCH-22 (create storefront, get storefront by slug); 7 added in Phase-2 Batch 14 (SEO-11..13: category sitelink-fitness evaluation, brand landing registry + public brand page, trade-in landing config + public trade-in page with per-grade Service/Offer schema; published brand + trade-in pages join the sitemap) |
| ecommerce | omnichannel | 22 | Complete — 7 added in gap-1 session 3 (GAP-08 pre-orders + GAP-11 click & collect); 7 added in Phase-2 Batch 6 (OMNI-PRICE-01 channel price lists, price-sync policy/run/drift report/change log against catalog master prices) |
| finance | accounting | 10 | Complete — 1 added in ARCH-22 (get account by code); 1 added in Phase-2 Batch 4 (ACC-EINVOICE-01 input-invoice validation) |
| finance | finance-receivables | 33 | Complete — 1 added in ARCH-22 (get bank-reconciliation line); 8 added in gap-1 session 2 (GAP-02 consumer installments); 3 added in Phase-2 Batch 5 (FIN-REMIND-01 tiered debt reminders: rules, run, send log); 8 added in Phase-2 Batch 9 (GAP-18 agency bill collection: partner CRUD, idempotent collections booking payable + commission journal, settlement runs with exact totals) |
| sales | customer-crm | 31 | Complete — 7 added in gap-1 (GAP-05 benefits + GAP-06 points ledger); 5 added in Phase-2 Batch 6 (CRM-CLV-01 customer lifetime value, CRM-WINBACK-01 winback campaigns + run + outreach log with notifier seam and order-event reactivation); 10 added in Phase-2 Batch 9 (GAP-17 cross-chain points & vouchers: chain configuration, chain ledger + settlement summary, per-customer chain balance/transfer/spend with idempotent pulls, customer-owned voucher wallet) |
| sales | pos-sales | 22 | Complete — 1 added in ARCH-22 (get shift); 4 added in gap-1 session 3 (GAP-12 exchanges + buy-backs); 2 added in Phase-2 Batch 1 (order display-state + product upsell-suggestions); 5 added in Phase-2 Batch 9 (GAP-16 build orders: create with compatibility validation + per-component stock reservation, list, get, complete with per-component warranty serials, cancel releasing reservations; GAP-18 agency-collection and digital-service checkout lines); 1 added in Phase-2 Batch 11 (PIM-02 per-warehouse combo availability) |
| sales | b2b-sales | 14 | Complete |
| supply | catalog-inventory | 32 | Complete — 1 added in ARCH-22 (get warehouse); 1 added in gap-1 session 3 (GAP-13 balances by condition); 18 added in Phase-2 Batch 10 (INV-EXPIRY-01: lot receipts, per-category expiry thresholds, expiry report, FEFO suggestion, deduped expiry scan emitting inventory.expiry-warning, expired stock blocked at issue/checkout; INV-BARCODE-01: label templates, bulk print jobs with deterministic ZPL payloads, barcode scan lookup); 1 added in Phase-2 Batch 11 (PIM-01 balance read in a trade unit; receipts/issues accept an optional unit on the existing routes) |
| supply | purchasing | 13 | Complete — 1 added in ARCH-22 (get goods receipt); 1 added in Phase-2 Batch 5 (draft goods receipts prepared from supplier ASNs) |
| supply | supplier-portal | 13 | Complete — new in Phase-2 Batch 5 (SUP-01..08: portal accounts with strict supplier isolation, PO confirmations, ASNs, document upload + two-sided status, own-payables statement, notifications) |
| sales | customer-self-service | 13 | Complete — new in Phase-2 Batch 6 (CSS-01..09: self-service accounts with strict customer isolation, unified order history across POS/omnichannel/B2B, logistics tracking, policy-checked return requests, loyalty view, warranty lookup, per-channel notification preferences, service bookings) |
| supply | advanced-warehouse | 19 | Complete — 3 added in ARCH-22 (get zone, get bin, cancel pick task) |
| people | hrm-payroll | 41 | Complete — 3 added in ARCH-22 (get position, get contract, get leave request); 2 added in Phase-2 Batch 1 (employee shift-eligibility + include commissions in a payroll run); 2 added in Phase-2 Batch 9 (GAP-20 store organisation model config: specialist vs all-in-one); 9 added in Phase-2 Batch 10 (HR-RECRUIT-01: job postings, candidate pipeline with audited stage history, idempotent convert-to-employee pre-filled from candidate + posting) |
| people | performance | 22 | Complete — 1 added in ARCH-22 (get goal); 7 added in Phase-2 Batch 1 (commission-rule CRUD, commission accruals, salesperson sales KPI) |
| operations | projects-tasks | 15 | Complete — 1 added in ARCH-22 (complete milestone) |
| operations | reporting-alerts | 26 | Complete — new in Phase-2 Batch 7 (DATA-01..11 + DATA-NC01..04: metric definitions + report catalog, runs with drill-down source refs, dashboard metric feed, scheduled reports via notifier seam, alert rules with grouped lifecycle + escalation, anomaly mode, purchase suggestions DATA-05 with explained arithmetic, suggestion quality DATA-08) |
| operations | bi-budgeting | 20 | Complete — new in Phase-2 Batch 7 (BI-01..08 + BI-NC01..04: KPI dictionary, budgets + versions + lines, live budget-vs-actual variance with breach events, deterministic scenario projection, KPI values with previous-period comparison and the freshness/coverage/reconciliation quality block, role dashboard widgets) |
| operations | documents-approvals | 11 | Complete — 2 added in ARCH-22 (get approval workflow, get document version) |
| operations | strategy-okr | 16 | Complete — new in Phase-2 Batch 8 (STR-01..06 + STR-NC01..04: objective tree with cascade allocation, key results with versioned targets, evidenced check-ins with target snapshots, deterministic cycle scorecard, initiatives linked by id, decision log with mandatory measure/owner/review cycle and follow-up spawning) |
| operations | executive-workspace | 9 | Complete — new in Phase-2 Batch 8 (WS-01..06 + WS-NC01..04: role workspace registry, one aggregated overview read over reporting/finance/OKR services, approval inbox delegating decisions to documents-approvals, deduplicated cross-module action inbox, deterministic daily briefing) |
| operations | release-progress | 10 | Complete — new in Phase-2 Batch 8 (REL-01..06 + REL-NC01..04: releases with the six standard gate templates, evidence sign-off with expected-vs-actual deviation capture, deterministic gate progress rollup, generated release notes) |
| industry | services-booking | 13 | Complete — new in batch-4a |
| industry | fnb-kitchen | 16 | Complete — new in batch-4a |
| industry | manufacturing-quality | 12 | Complete — new in batch-4a |
| industry | assets-maintenance | 14 | Complete — new in batch-4a |
| industry | delivery-cod | 22 | Complete — new in batch-4a; 10 added in Phase-2 Batch 2 (GAP-10 fee tables + SLA windows) |
| supply | logistics-fulfilment | 25 | Complete — new in Phase-2 Batch 2 (LOG-01..09: carriers, rate quotes, shipments, webhooks, labels, COD reconciliation, routing rules) |
| sales | marketing-automation | 25 | Complete — new in batch-4b (GAP-04 + GAP-07); 5 added in Phase-2 Batch 3 (MKT-PROMO-01 budget cap + usage log, MKT-ABANDON-01 abandoned-cart journey) |
| sales | trade-in | 10 | Complete — new in gap-1 session 2 (GAP-03) |
| sales | social-live-commerce | 30 | Complete — new in Phase-2 Batch 3 (SLC-01..09: channels, webhook inbox, assignment, draft orders, chatbot flows, live sessions + comment rules, care campaigns); 4 added in Phase-2 Batch 4 (assignment stats, draft-order list, care-campaign logs, conversation resolve — the Batch-3 leftover service methods now wired to routes) |
| operations | support-warranty | 21 | Complete — new in batch-4b (GAP-09); 2 added in Phase-2 Batch 3 (SUP-TICKET-01 conversation tickets with priority SLA) |
| finance | integrations-invoicing | 25 | Complete — new in batch-4b (GAP-14); 8 added in Phase-2 Batch 10 (EINV-CASHREG-01: cash register CRUD, per-period transmission batches aggregated from POS sales via the composition-wired sales port, idempotent by register+period with a retry that re-sends the original payload under the original idempotency key) |
| ecommerce | product-pim | 33 | Complete — new in batch-4b; 20 added in Phase-2 Batch 11 (PIM-03 channel profiles + version history + channel SKU mappings, PIM-04 governed price lists + price resolution, PIM-05 channel rule sets + bulk publish preview/batches/publish/resend through the channel adapter seam) |
| system | industry-packs | 6 | Complete — new in batch-4b |
| system | automation-api | 17 | Complete — new in batch-4b |
| system | ai-copilot | 13 | Complete — new in Phase-2 Batch 4 (AIC-01..09: document extraction via OCR adapter seam, accounting proposals with human approval, controlled Q&A with scope gating, suggestions, forecast, anomalies, drafts, AI audit log) |
| system | platform-admin | 8 | Complete — new in Phase-2 Batch 12 (CORE-01: tenant provisioning — registry record with unique slug + package tier, seeded default branding/settings, first owner created through user-accounts with one-time generated credentials, idempotent by request key; suspend/activate enforced at the tenancy layer via the shared tenant status registry + session guard; CORE-06: per-tenant branding — platform GET/PUT with hex/URL validation, normalization, versioning, audit diff and `platform.tenant-branding-changed` event, plus the tenant-facing read `GET /orgs/:orgId/branding`) |
| system | platform-seo | 70 | Complete — new in Phase-2 Batch 13 (PSEO-01..15: tenant/domain SEO settings with deterministic DNS-TXT verification, shared metadata templates + resolve for 12 page types, rendering/HTTP-status rules + evaluate, entity projections (NC02), slug registry with 409 conflicts, redirect registry rejecting chains/loops, aggregated sitemap index with 50k split + image extension and generated robots.txt, JSON-LD registry + validator + render for 10 schema types, local business profile, Core Web Vitals budgets/measurements/breaches at Google thresholds, internal-link suggestions + graph, crawl/indexation registry with change detection, Search Console + GA4 sync through the SearchProvider adapter seam (deterministic mock; real OAuth is the NC05 pilot), site-wide audit with the documented health-score formula and the SEO gate linked to release-progress by ID; events `platform-seo.audit-completed` / `platform-seo.redirect-registered`); 26 added in Phase-2 Batch 14 (PSEO-16..22: sitelinks readiness report with per-page candidate scores, sitelink searchbox config + registry-validated WebSite/SearchAction JSON-LD + Googlebot/robots validation, per-branch local profiles with LocalBusiness JSON-LD (geo + hasMap) and per-branch Google Business Profile sync through the GbpProvider seam (deterministic mock; field mapping, per-field errors, NAP consistency report, canonical GBP export, review-response reminders), geo/region landing pages with remembered visitor region selection and a near-duplicate guard (Jaccard similarity ≥ configurable threshold, default 0.8), topic clusters with cannibalization conflict detection reusing the PSEO-12 link engine, SERP-feature sync/trends through the SerpProvider seam (verified domains only, mock rows labelled) with feature-loss alerts; events `platform-seo.serp-features-synced` / `platform-seo.serp-feature-lost`) |
| system | growth-ai | 70 | Complete — new in Phase-2 Batch 16 (GRW-01..14 + GRW-NC01..04: AI model/prompt registry with per-tenant cost metering, tenant safety policy with kill switch + blocked kinds + incident log, the shared human-in-the-loop action queue — draft → approve → execute through the host module's own service → audit — demand forecasting with VN seasonal events, self-backtest and explained reorder proposals executed into purchasing on approval, Vietnamese natural-language purchase commands that clarify instead of guessing, omnichannel AI inbox (Zalo-first) with intent classification, reply drafts and automation levels where sensitive/price messages always wait for a human, document intake drafts on the ai-copilot extraction foundation, smart-pricing simulation with the loss guard, offline POS sync with clientTxId dedupe + oversell/total-mismatch conflict queue, transfer + delivery-route optimisation proposals, bank reconciliation with suggested postings that only post on approval, e-invoice/VAT discrepancy alerts, partner marketplace with reviewed apps and scoped SHA-256-hashed API keys + access log, anonymised industry benchmarks (opt-in only, minimum cohort 5, no tenant ids in reports), owner-app KPI snapshot + self-set threshold alerts + the remote approval queue, social/video commerce listings with human-approved content variants and order attribution, embedded payments over the provider seam — per-order dynamic QR, installment quotes, reconciliation, card data refused; all provider-dependent pieces are deterministic mock adapter seams labelled as such; events `growth.forecast-completed` / `growth.reorder-proposed` / `growth.action-executed` / `growth.churn-flagged` / `growth.inbox-message-classified`) |
| **Total** | **44 modules** | **913** | **3 routes added for onboarding progress (UX-07-T2) and 3 previously uncounted user-accounts auth routes reconciled against the route inventory (907 → 913); 17 routes added in ARCH-22 (217 before); 67 added in batch-4a; 92 added in batch-4b; 12 added in gap-1 session 1 (GAP-01/05/06); 18 added in gap-1 session 2 (GAP-02 + GAP-03); 12 added in gap-1 session 3 (GAP-08/11 + GAP-12 + GAP-13); 11 added in Phase-2 Batch 1 (POS completion + sales-to-payroll spine); 35 added in Phase-2 Batch 2 (logistics-fulfilment 25 + GAP-10 fee/SLA tables in delivery-cod 10); 33 added in Phase-2 Batch 3 (social-live-commerce 26 + SUP-TICKET-01 in support-warranty 2 + MKT leftovers in marketing-automation 5); 18 added in Phase-2 Batch 4 (ai-copilot 13 + ACC-EINVOICE-01 in accounting 1 + social-live-commerce leftover routes 4); 17 added in Phase-2 Batch 5 (supplier-portal 13 + purchasing draft-receipts 1 + FIN-REMIND-01 in finance-receivables 3); 25 added in Phase-2 Batch 6 (customer-self-service 13 + CRM-CLV-01/CRM-WINBACK-01 in customer-crm 5 + OMNI-PRICE-01 in omnichannel 7); 46 added in Phase-2 Batch 7 (reporting-alerts 26 + bi-budgeting 20, both in the operations group); 37 added in Phase-2 Batch 8 (strategy-okr 16 + executive-workspace 9 + release-progress 10, all in the operations group, + USR-09/CORE-10-T1 in user-accounts 2); 34 added in Phase-2 Batch 9 (GAP-15 faceted search in catalog 3, GAP-16 build orders in pos-sales 5, GAP-17 chain points/vouchers in customer-crm 10 + points settlement in multi-company 1, GAP-18 agency collection in finance-receivables 8, GAP-20 job roles in user-accounts 5 + store org config in hrm-payroll 2); 35 added in Phase-2 Batch 10 (INV-EXPIRY-01 lots/thresholds/report/FEFO/scan in catalog-inventory 8, INV-BARCODE-01 label templates/print jobs/scan lookup in catalog-inventory 10, HR-RECRUIT-01 postings/candidates/conversion in hrm-payroll 9, EINV-CASHREG-01 cash registers + transmission batches in integrations-invoicing 8); 26 added in Phase-2 Batch 11 (PIM completion: catalog 4 — SKU rules + combo availability + unit conversion, catalog-inventory 1 — balance in trade unit, pos-sales 1 — combo availability, product-pim 20 — channel profiles/versions/SKU mappings, price lists + resolution, rule sets + bulk publishing); 8 added in Phase-2 Batch 12 (platform-admin: tenant provisioning/list/get/suspend/activate, platform branding get/put, tenant branding read — CORE-01 + CORE-06); 44 added in Phase-2 Batch 13 (platform-seo: settings/domains/verify, metadata templates + resolve, rendering rules + evaluate, entities, slugs + gone, redirects + resolve, sitemap providers/index/robots, schema registry/validate/render, local business, CWV budgets/measurements/breaches, link suggestions/graph, indexation urls/crawl, search-console status/sync/metrics, audits + gate); 33 added in Phase-2 Batch 14 (platform-seo 26: sitelinks readiness, searchbox config/schema/validate, branch profiles + schema, GBP sync/status/review-response, GBP consistency + export, region pages + visitor selection, topic clusters + evaluate, SERP sync/list/trends/alerts; product-seo 7: category sitelink-fitness, brand landing admin + public page, trade-in config + public page); 70 added in Phase-2 Batch 16 (growth-ai: registry/usage/policy/incidents, action queue + approve/reject, NL commands, seasonal events, forecasts + reorder proposals, inbox + stats, CDP insights/segments, document intake, pricing simulate/recommend, offline sync/conflicts, transfer recommendations, route planning, reconciliation, tax checks, partner apps/keys/access, benchmark opt-in/snapshots/report, owner overview/alert rules, social listings/variants/publish/attribution, payment QR/installments/reconcile)** |

## Service methods without a route — by design

Not every public service method is a REST endpoint. The audit classified
the remaining surface as intentional internal integration surface, in three
groups:

1. **Event / outbox handlers.** Methods such as the finance-receivables
   handlers for `pur.goods-received` and `b2b.invoice-issued`, the
   advanced-warehouse handlers that create putaway suggestions and pick
   tasks from inventory/order events, and automation-api's
   `registerOutboxHandlers`, which fans every event out to webhook
   subscriptions and rules. They are invoked by the outbox
   dispatcher with the shared envelope (tenantId + correlationId), not by
   HTTP clients; their effects are observable through the modules' query
   routes.
2. **Cross-module orchestration.** Methods other modules call in-process
   as part of a larger transaction — e.g. accounting's
   `postSalesRevenue` / `postSalesReversal` (used by POS, omnichannel and
   B2B checkout flows), CRM's `recordPurchase`, catalog-inventory's
   `receiveStock` / `issueStock` / `adjustStock` (used by purchasing,
   warehouse cycle counts and sales flows), and finance's account-ensuring
   via accounting's `createAccount`. Exposing these over HTTP would break
   the atomicity and idempotency-by-reference guarantees the flows rely
   on; the initiating operation always has its own route.
3. **Stores and persistence internals.** In-memory stores, repositories
   and the audit/trace stores are infrastructure behind the services.
   Their contents are exposed, where intended, through read routes (audit
   event detail, trace lookup, metrics snapshot) rather than by giving
   the store itself an HTTP surface.

Everything a user or an external system can initiate is reachable over
REST; everything without a route is only ever invoked by another module
or by the event backbone inside the same process.

## UP26 P1 batch (2026-12-10)

The 33 P1 competitive-upgrade cards (`-UP26`) added 214 routes across
31 modules (offline sync, asset QR, audit alerts, automation templates,
BI scenarios, data-scope/OTP/passkey seam, self-service wallet, digests,
industry starter kits, approval inbox/signing/OCR seams, consolidated
reporting, attendance, COD batch reconciliation, carrier comparison,
marketing journeys, BOM explosion, tenant provisioning, performance KPI,
PIM channel content, project templates/timers, SEO health, purchasing
suggestions/three-way match, release gates/canary, B2B dealer portal,
bulk SEO metadata, OKR KPI sync, warranty lookup, supplier scorecard,
booking links/treatment cards, pick waves/FEFO, executive digest).
Route inventory total: 1,143. External-provider steps (remote signing,
OCR, face verification, messaging, WebAuthn, Search Console) are
explicit `awaiting-provider` seams, not fabricated completions.

## Notifications module (2026-12-11)

The `notifications` CORE module (56th module; Thông báo) adds 11 routes
under `/api/v1/orgs/:orgId/notifications`: list (tab/category/status/q
filters), summary, changes polling, preferences GET/PATCH, item
GET/PATCH/DELETE, bulk, mark-all-read, and admin compose. See
[modules/notifications.md](modules/notifications.md). Coordinator note:
the coverage table above predates several later batches (44 modules /
913 routes, UP26 section notes 1,143 inventory routes); reconcile the
table totals against `ROUTE_INVENTORY` when merging this module rather
than incrementing the stale total row.
