# modules-growth-ai (Growth AI & Smart Commerce)

**Group:** system (G — platform & integrations) · **Notion:** modules-growth-ai · **REST base:** `/api/v1/orgs/:orgId/growth-ai`

## Mission

The growth layer above ai-copilot: ai-copilot is the AI foundation
(extraction, Q&A, proposals inside its own scope); growth-ai turns AI
output into **governed business action across modules** — forecasts
that become purchase orders, inbox drafts that become replies,
statement lines that become journal entries — always through the
host module's own public service, always after a human approves, and
always audited. growth-ai owns no business master data: customers,
stock, orders and journals stay with CRM, catalog-inventory, POS and
accounting; growth-ai references them by ID or reads them through the
owning module's service.

> Provider boundary: everything that needs a real AI model, OCR
> engine, channel API or payment provider sits behind a deterministic
> mock adapter seam in `application/providers.ts` (labelled
> `deterministic-mock`), exactly like the ai-copilot OCR seam and the
> platform-seo GBP seam. The data model, business rules, REST surface
> and tests are real; only the external call is a seam, swapped at
> pilot (GRW-NC05) without touching callers.

## Scope

- **AI governance (GRW-NC01)**: per-tenant model registry (seeded
  with the five seam models), versioned prompt/tool templates —
  re-registering a key bumps its version — and per-tenant AI cost
  metering: every feature records token estimates + cost against the
  registered model prices; `usage/summary` aggregates by model and
  operation.
- **Human-in-the-loop frame (GRW-NC02)**: one pending-action queue
  for every AI-initiated write (`purchase-order.create`,
  `journal.post`, `document.book`, `inbox.reply`, `price.change`,
  `stock.transfer`, `social.publish`). Lifecycle: drafted →
  pending → approved → executed (through the host service) with the
  host's record id stored on the action, or rejected with a note.
  Approval, execution result and the `growth.action-executed` outbox
  event share one correlation id. A failed execution keeps the error
  on the action and raises an incident.
- **Safety policy (GRW-NC03)**: per-tenant policy with a kill switch
  (drafting and approval both refuse with 403 while on), blocked
  action kinds (422), a minimum confidence to execute (default 0.6 —
  below it an action is stored as a non-executable *suggestion* and
  approval is refused), inbox automation level + auto-send threshold,
  and an incident log (`kill-switch-blocked`,
  `low-confidence-blocked`, `execution-failed`, `operator-report`).
- **Demand forecasting (GRW-01)**: per SKU × warehouse forecast from
  POS velocity — baseline daily sales × weekday seasonality × VN
  seasonal-event uplift (tenant-configurable events; Tết, Giỗ Tổ,
  30/4–1/5, 2/9 and payday windows seeded). Confidence comes from
  history density; a self-backtest (GRW-NC04) re-forecasts the
  holdout tail and reports MAPE. Reorder proposals explain
  themselves (cover days, lead time, applied events) and draft
  `purchase-order.create` actions; SKUs without purchasing history
  are skipped with the reason, never guessed. Approval creates the
  real purchase order in purchasing.
- **Natural-language executor (GRW-02)**: Vietnamese purchase
  commands ("nhập 50 cái CA-CHA-01") are parsed by the NL seam into a
  drafted action whose supplier, cost and warehouse resolve from
  real purchasing/inventory data. Anything undetermined — intent,
  SKU, quantity, supplier, warehouse — returns
  `clarification-needed` with the missing fields; the executor never
  executes a guess.
- **AI inbox (GRW-03)**: Zalo/Facebook/TikTok/web messages are
  classified by the inbox seam (intent + confidence + sensitivity),
  answered with a drafted reply, and routed by the tenant automation
  level: `suggest` keeps drafts, `draft` queues an `inbox.reply`
  action, `auto` sends only non-sensitive greeting/shipping replies
  at or above the auto-send threshold. Complaints and
  discount-demanding price questions are sensitive and always wait
  for a human.
- **Document intake (GRW-04)**: supplier invoices/receipts are
  extracted through the ai-copilot foundation (its OCR seam), matched
  to a purchasing supplier by tax code, and drafted as reviewable
  document drafts listing every low-confidence or unmatched field;
  approval books the draft — creating the purchase order in
  purchasing when supplier, warehouse and SKU lines are known.
- **Smart pricing (GRW-05)**: price/promotion simulation on a
  constant-elasticity demand model with margin before/after; any
  candidate below cost is `lossBlocked`, and margin recommendations
  (`cost / (1 − margin)`) draft `price.change` actions instead of
  applying directly.
- **Offline-first POS support (GRW-06)**: offline batches sync with
  client-transaction-id dedupe (re-sync is a no-op — revenue is never
  double-counted); a transaction whose declared total mismatches its
  lines, or that oversells live stock, becomes an open conflict for
  a human to accept or discard.
- **Transfer + route optimisation (GRW-07)**: inter-warehouse
  transfer proposals pair surplus cover (> 45 days) with starving
  warehouses (< 14 days) only when the avoided purchase beats the
  transfer cost, drafted as `stock.transfer` actions. Delivery route
  planning orders stops by nearest-neighbour over the tenant's zone
  distance matrix and reports optimised vs naive-order cost.
- **Accounting–tax automation (GRW-08)**: bank statement lines are
  matched against posted journal entries (amount + reference, or
  date within 3 days); unmatched money movements draft `journal.post`
  suggestions (Dr 112/Cr 131 in, Dr 331/Cr 112 out) that post only on
  approval. E-invoice checks run accounting's input-invoice
  validation plus VAT arithmetic (tolerance max(1,000 VND, 1%)) and
  raise tax alerts — suggestions never post by themselves.
- **CDP / churn (GRW-09)**: per-customer RFM insights over CRM master
  data + POS history — churn risk = 0.65 · recency + 0.35 · frequency
  components, segments, CLV-style monetary totals and a next-best
  action. Customers at or above the 0.7 risk threshold emit
  `growth.churn-flagged` for CRM consumers; any care action still
  goes through the approval queue.
- **Partner marketplace + Open API (GRW-10)**: partner apps are
  registered as `pending` and reviewed before activation; API keys
  (`mer_live_…`, shown once, stored as SHA-256) are scoped per app,
  revocation cascades to keys, and every access check — allowed or
  denied — is written to the access log.
- **Industry benchmarks (GRW-11)**: opt-in only (reading without
  opting in is 403). A report needs a cohort of at least 5 tenants in
  the same industry + size band for the period, and contains only
  aggregates plus the caller's own percentile — no tenant ids, ever.
- **Owner app support (GRW-12)**: the backend surface for the owner
  mobile app — a KPI snapshot (revenue/orders today, pending
  approvals, low-stock SKUs, high-risk churn), the shared approval
  queue as the remote-approval inbox, and self-set threshold alert
  rules evaluated at most once per rule per day. The mobile/PWA
  client itself is frontend work.
- **Social/video commerce (GRW-13)**: live-session product listings,
  content variants drafted by the content seam — a variant cannot be
  published while still a draft (422); approving the variant and then
  the `social.publish` action publishes it — and order attribution
  tying listing performance to real POS orders.
- **Embedded payments (GRW-14)**: per-order dynamic QR payment
  intents over the payment seam, installment/BNPL quotes (3/6/9/12
  months), and statement reconciliation (matched / mismatch /
  unknown / missing). Sensitive card fields in any request are
  refused outright (`SENSITIVE_PAYMENT_DATA`) — card data is never
  stored.

## Backbone linkage

- **Reads through owning services only**: POS orders
  (`PosSalesService.listOrders`), stock balances
  (`CatalogInventoryService.listBalances`), purchase orders +
  suppliers (`PurchasingService`), journal entries
  (`AccountingService.listEntries`), customers
  (`CustomerCrmService.listCustomers`), document extraction
  (`AiCopilotService.extractDocument`).
- **Writes only through host services, only after approval**:
  `PurchasingService.createPurchaseOrder`,
  `AccountingService.postEntry` (idempotent by
  referenceType `growth-ai` + the action id).
- **Events** (backend-platform outbox, registered in
  `event-registry.ts`): `growth.forecast-completed`,
  `growth.reorder-proposed`, `growth.action-executed`,
  `growth.churn-flagged`, `growth.inbox-message-classified`.
- **Audit**: every draft, approval, execution, policy change and
  feature run appends to the shared audit-activity store; approvals
  require the `growth-ai.approve` permission, management
  `growth-ai.manage`, reads `growth-ai.read`.
- **Evidence (GRW-NC04)**: `tests/contract/growth-ai.test.ts` —
  17 tests covering the gates, the forecast → PO and reconciliation
  → journal cross-module flows, NL clarification, inbox sensitivity,
  churn events, offline dedupe/conflicts, partner scoping, the
  benchmark cohort rule and tenant isolation.

## Pilot boundary (GRW-NC05)

GRW-NC05 stays **Backlog**: swapping the deterministic seams for real
providers (AI models, Zalo OA/Facebook/TikTok APIs, OCR engine,
payment/BNPL providers), measuring forecast accuracy and AI cost on
a real tenant, and tuning thresholds from production data are pilot
work that only starts with a real rollout. GRW-12's mobile client is
likewise frontend/pilot scope; this module ships its backend support
surface only.
