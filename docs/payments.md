# MER Payments — payment gateways, wallets, and bank QR

Technical reference for the three MER finance modules that take online
payments. This document is for developers and operators; it is not shown
in the admin menu.

## 1. Architecture: three modules, one shared engine

| Module             | Role                                                                                                                                                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `payment-gateways` | Core engine: provider registry, connections (per-organisation merchant accounts), credentials, transactions/sessions, webhook intake and verification, idempotency, refunds, reconciliation, settings, and the sandbox simulator. |
| `wallet-payments`  | Wallet adapters on top of the core engine: MoMo and ZaloPay. ShopeePay is partner-required (see the matrix).                                                                                                                      |
| `bank-qr-payments` | Bank/QR adapters on top of the core engine: VNPay, VietQR, SePay, and payOS.                                                                                                                                                      |

The wallet and bank modules do not keep their own transaction store.
Every adapter creates and updates transactions through the shared
`payment-gateways` engine, so connection management, credential
encryption, webhook verification, state transitions, audit, and
reporting behave identically regardless of provider. Adding a provider
means adding an adapter (create-session request building, signature
scheme, webhook parsing/verification, status query, refund call), not a
new payment pipeline.

Route surface (all under the API prefix verified in
`apps/api/src/main.ts`: global prefix `api` + URI versioning `1`):

- `payment-gateways`: 26 routes (providers, connections, transactions,
  settings, simulator, webhooks, refunds, reconciliation).
- `wallet-payments`: 12 routes.
- `bank-qr-payments`: 15 routes.

## 2. Provider matrix

| Provider  | Module             | Flow                                                                                                                                                                                                                                            | Credentials to register                                                                                                                                                                     | Official documentation                                              |
| --------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| MoMo      | `wallet-payments`  | Redirect / app deeplink / QR; IPN webhook + status query                                                                                                                                                                                        | Merchant `partnerCode`, `accessKey`, `secretKey` from a MoMo business account; sandbox merchant + test wallet for testing                                                                   | https://developers.momo.vn/v3/docs/payment/api/wallet/onetime/      |
| ZaloPay   | `wallet-payments`  | Redirect / QR; callback webhook + status query                                                                                                                                                                                                  | `appId` (numeric), `key1` (request signing), `key2` (callback verification) from a ZaloPay merchant app; sandbox app for testing                                                            | https://developer.zalopay.vn/general/overview.html                  |
| ShopeePay | `wallet-payments`  | Partner-required: no self-service merchant onboarding; integration only after ShopeePay partner approval                                                                                                                                        | Partner/merchant credentials issued during partner onboarding; until then the provider is listed as partner-required and cannot be connected                                                | https://product.shopeepay.com/integration/api/shopeepay-gateway     |
| VNPay     | `bank-qr-payments` | Redirect to VNPay payment page; return URL for the browser, IPN (GET) for confirmation, query/refund APIs                                                                                                                                       | `tmnCode` (merchant code) and `hashSecret` from a VNPay merchant account; sandbox merchant + test bank/card for testing                                                                     | https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html      |
| VietQR    | `bank-qr-payments` | Offline EMVCo QR payload generation (NAPAS 247); the payer scans with any banking app                                                                                                                                                           | No gateway secret: `bankBin`, `accountNo`, `accountName` of the receiving account. VietQR itself sends no webhook — confirmation comes from a bank/SePay feed or manual reconciliation      | https://www.vietqr.io/danh-sach-api/link-tao-ma-nhanh/api-tao-ma-qr |
| SePay     | `bank-qr-payments` | Bank-transfer detection: SePay watches the linked bank account and webhooks MER when money arrives; QR content carries the payment reference                                                                                                    | SePay account with a linked bank account, webhook API key (plus optional API token), receiving bank config (`bankBin`/`accountNo`/`accountName`), and webhook configuration pointing at MER | https://developer.sepay.vn/en/agents/bat-dau-nhanh                  |
| payOS     | `bank-qr-payments` | Payment link / VietQR via payOS; webhook + status query                                                                                                                                                                                         | `clientId`, `apiKey`, `checksumKey` from a payOS merchant account linked to a bank account; sandbox/test channel for testing                                                                | https://payos.vn/docs/api/                                          |
| Stripe    | — (optional note)  | Not part of the Vietnam wallet/bank scope above. If a project needs international cards, Stripe would be added as another adapter on the same core engine (publishable key, secret key, webhook signing secret); it is not connected by default | https://docs.stripe.com/payments                                                                                                                                                            |

## 3. Sandbox vs production connections

- A **connection** is one merchant account of one provider for one
  organisation, in exactly one environment: `sandbox` or `production`.
- Sandbox connections use provider sandbox credentials and sandbox
  endpoints; no real money moves. The simulator (section 8) only runs
  against sandbox connections and is hard-blocked on production
  connections.
- Production connections use live credentials. Never reuse sandbox
  credentials in production or vice versa, and never seed production
  connections or real secrets from the demo seeder — the seeder only
  creates sandbox connections with clearly dummy credentials.
- Return, cancel, and webhook base URLs are configured per connection.
  Webhook base URLs must be publicly reachable HTTPS in production;
  providers cannot call `localhost`.

## 4. Credential storage and `MER_PAYMENTS_SECRET_KEY`

- Provider secrets (MoMo `secretKey`, ZaloPay `key1`/`key2`, VNPay
  `hashSecret`, SePay API token, payOS `apiKey`/`checksumKey`, …) are
  encrypted at rest with AES-256-GCM using the
  `MER_PAYMENTS_SECRET_KEY` environment variable. They are never
  returned by the API after saving (only masked hints), never logged,
  and never committed to the repository.
- Set `MER_PAYMENTS_SECRET_KEY` in the VPS `.env` before connecting
  real merchants. Without it, saving production credentials must be
  refused rather than storing them in plaintext.
- Rotating the key makes previously stored credentials unreadable:
  plan rotation as "set new key, re-enter every connection's
  credentials, verify with a status query", or re-encrypt in a
  maintenance window. Losing the key means re-entering credentials
  from each provider dashboard.
- Treat the key like the database password: one value per deployment,
  stored only in the server environment / secret manager.

## 5. Webhooks / IPN

Webhook URL pattern (per organisation and provider):

```text
POST /api/v1/orgs/:orgId/payment-gateways/webhooks/<provider>
```

- `<provider>` is the provider code (`momo`, `zalopay`, `vnpay`,
  `sepay`, `payos`, …). Register the full URL (public HTTPS origin +
  this path) in each provider dashboard / connection config.
- **VNPay IPN is a GET** request with signed query parameters, unlike
  the POST JSON webhooks of the other providers. MER verifies the
  `vnp_SecureHash` signature before acting and answers with VNPay's
  expected `RspCode`/`Message` JSON.
- Every webhook is signature-verified with the connection's secret
  before any state change. A forged or badly signed webhook is
  rejected and recorded; it never marks a transaction paid.
- **Only a verified webhook or a verified status query can mark a
  transaction `paid`.** The browser return URL is a UX signal only:
  the customer can close the tab, edit parameters, or never return, so
  a return-URL hit never settles a payment by itself. Checkout/POS
  screens poll MER (or receive MER's own event) instead of trusting
  the return parameters.
- Amount and reference are checked against the stored transaction. An
  amount mismatch or an unmatched reference is recorded for
  reconciliation and does not settle the order.

### Idempotency and replay

- Providers retry webhooks; duplicates are expected. Processing is
  idempotent on (provider, provider transaction id / reference):
  a duplicate webhook returns success without re-applying side
  effects (no double order settlement, no double ledger entry).
- State transitions are monotonic: a late `pending`/`failed` event
  never rewinds a `paid` transaction, and refund states only move
  forward (`refund-pending` → `refund-partial` / `refund-full`).
- Replayed webhooks with valid signatures but stale timestamps are
  handled by the same idempotency rule; forged ones fail signature
  verification outright.

## 6. Refunds

- Providers with a refund API (MoMo, ZaloPay, VNPay) refund
  through the adapter; the transaction moves to `refund-pending` and
  settles to `refund-partial` or `refund-full` when the provider
  confirms (webhook or query).
- VietQR/SePay bank transfers and payOS (which has no refund API)
  have no gateway refund: MER records a
  **manual refund** (operator transfers money back from the bank
  account and records the evidence/reference in MER). The transaction
  state machine is the same; only the money movement is manual.
- Refund amount can never exceed the paid amount minus previous
  refunds; over-refund attempts are rejected before calling the
  provider.

## 7. Reconciliation

- Every transaction keeps its MER reference, provider transaction id,
  amount, state history, and raw verified webhook evidence, so finance
  can match MER records against provider settlement reports and bank
  statements.
- Unmatched incoming transfers (SePay/VietQR reference not found) and
  amount mismatches surface in reconciliation instead of being
  auto-applied; an operator matches or rejects them explicitly.
- Daily practice: compare provider settlement totals per connection
  with MER `paid`/`refund-*` totals for the same day; investigate
  `pending` transactions older than the provider's expiry window via
  status query before writing them off as `expired`.

## 8. Sandbox simulator

The simulator exercises the full state machine without provider
credentials. It only runs on **sandbox** connections; running it
against a production connection is blocked.

Scenarios: `paid`, `failed`, `pending`, `expired`, `cancelled`,
`refund-pending`, `refund-partial`, `refund-full`,
`duplicate-webhook`, `forged-webhook`, `unmatched`, and
`amount-mismatch`.

- `duplicate-webhook` proves idempotency: the same verified event is
  delivered twice and settles exactly once.
- `forged-webhook` proves signature verification: a tampered event is
  rejected and the transaction does not become `paid`.
- `unmatched` and `amount-mismatch` prove reconciliation handling:
  money that cannot be matched to the expected reference/amount never
  auto-settles an order.
- The demo seeder uses the simulator to create one sandbox transaction
  per scenario (deterministic `SEED-PAY-…` references), plus a real
  offline VietQR session whose `qrPayload` can be scanned by a banking
  app (it stays `pending` until money actually arrives).

## 9. API contract for checkout / POS / order integration

Integration points (resource families under
`/api/v1/orgs/:orgId/…`; see the route inventory for the exact 26 + 12

- 15 routes):

1. **Create a payment session** for an order/invoice against a chosen
   connection: MER returns the transaction (reference, amount, state
   `pending`) plus the provider artefact — redirect URL (MoMo,
   ZaloPay, VNPay, payOS) or QR payload (VietQR, SePay, wallet QR).
   Amounts are integer VND; the reference is unique per organisation
   and is the idempotency key for retries of session creation.
2. **Poll / query status** from checkout or POS until the transaction
   reaches a terminal state (`paid`, `failed`, `expired`,
   `cancelled`). Polling MER is safe; MER itself confirms with the
   provider via webhook and/or status query. Never mark an order paid
   from browser return parameters.
3. **Receive settlement** through the verified webhook flow above; the
   order/invoice is settled by MER exactly once when the transaction
   becomes `paid`, including when the customer never returns to the
   storefront.
4. **Refund** from the order/invoice screen; partial refunds are
   supported where the provider supports them, manual-refund recording
   covers bank-transfer providers.

## 10. Testing success and failure per provider

Without real credentials, the simulator scenarios in section 8 cover
every state. With sandbox credentials, verify each provider end to
end:

| Provider  | Success test                                                                                                                            | Failure test                                                                                            |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| MoMo      | Sandbox merchant + test wallet pays; IPN marks `paid`                                                                                   | Cancel in the MoMo test flow / insufficient balance → `failed` or `cancelled`, order not settled        |
| ZaloPay   | Sandbox app order paid with test account; callback marks `paid`                                                                         | Cancel/abandon the order → query returns failed/expired, never `paid`                                   |
| VNPay     | Sandbox redirect, pay with VNPay test bank/card; IPN (GET) marks `paid`, return URL only shows result                                   | Cancel on VNPay page or use a failing test card → IPN/return report failure, order not settled          |
| VietQR    | Scan the generated QR with a banking app, transfer the exact amount with the reference; confirm via SePay feed or manual reconciliation | Wrong amount or missing reference → `amount-mismatch` / `unmatched` in reconciliation, not auto-settled |
| SePay     | Transfer to the linked account with the reference in the content; SePay webhook marks `paid`                                            | Transfer without/with wrong reference → unmatched, operator handling                                    |
| payOS     | Open the payment link / scan QR, pay; webhook marks `paid`                                                                              | Cancel the payment link or let it expire → `cancelled`/`expired`                                        |
| ShopeePay | Not testable until partner onboarding completes                                                                                         | —                                                                                                       |

## 11. Seam: what is not live-verified yet

No real sandbox merchant credentials are available in the repository
or the seeder, so provider flows are verified against the simulator
and each provider's documented signature schemes, **not** against live
provider sandboxes. To close the seam, register sandbox merchants and
test accounts for MoMo, ZaloPay, VNPay, SePay, and payOS (plus a test
bank/card for VNPay and test wallets for MoMo/ZaloPay), connect them
as sandbox connections, and run the success/failure tests in section 10. ShopeePay additionally requires partner approval before any
credential exists. Production go-live per provider then needs the
live merchant contract, production credentials, public HTTPS webhook
URLs registered in the provider dashboard, and
`MER_PAYMENTS_SECRET_KEY` set on the server.
