# modules-delivery-cod (LOG)

**Group:** industry · **Notion:** modules-delivery-cod · **REST base:** `/api/v1/orgs/:orgId/delivery`

## Mission

The last mile of a sale that already exists: deliveries over POS,
B2B and omnichannel orders, a transport lifecycle with proof of
delivery, and the COD money trail — what each shipper collected,
what they handed back, and what is still in their hands.

## Notion scope mapping

- Core scope (LOG cards): deliveries referencing a source order by
  `sourceType` + `sourceId` (`pos-order`, `b2b-order`, `omni-order`)
  — LOG never owns the sale; shipper assignment to an HRM employee
  or an external partner by name (reassignment allowed until
  dispatch); lifecycle created → picked → in-transit → delivered /
  failed / returned with out-of-order transitions rejected; proof of
  delivery as a record (receiver name, time, note); COD state per
  delivery (none / pending / collected / remitted) flipped to
  collected by a successful delivery; per-shipper COD summary
  (collected vs remitted vs outstanding) and remittances that settle
  a set of collected deliveries and record the difference
  (remitted − expected) for follow-up.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/delivery-cod.test.ts` and
  `tests/contract/batch4a-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| References orders of | modules-pos-sales, modules-b2b-sales, modules-omnichannel | `sourceType` + `sourceId` on the delivery — reference only, no runtime coupling |
| Validates shippers via | modules-hrm-payroll | `getEmployee` when an in-house shipper is assigned |
| Emits events | — | `log.delivery-completed`, `log.cod-collected` |
| Audits to | modules-audit-activity | delivery lifecycle and remittance actions |

## Remaining work

- Persistent (PostgreSQL) DeliveryCodStore behind the existing interface.
- Carrier integrations (rate quotes, label printing, tracking webhooks) behind the partner-name seam.
- Photo/signature capture on the proof record; COD settlement posting into ACC/FIN.
