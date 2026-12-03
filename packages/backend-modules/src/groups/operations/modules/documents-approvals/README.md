# modules-documents-approvals (DMS)

**Group:** operations · **Notion:** modules-documents-approvals · **REST base:** `/api/v1/orgs/:orgId/documents`

## Mission

Keep the paper trail of the business: document records (optionally
referencing a source object such as a purchase order or an invoice),
versioned content with hashes, sequential multi-step approval
workflows, and a signature record for every completed approval.

## Notion scope mapping

- Core scope (DMS cards): documents with type, source reference
  (sourceType + sourceId) and versions; approval flows of sequential
  steps, each step bound to an approver id and/or role; approve/reject
  with notes — a rejection stops the flow, the final approval approves
  the document and emits `dms.approval-approved` (rejections emit
  `dms.approval-rejected`); signature records on completion.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/documents-approvals.test.ts` and the cross-module
  flow in `tests/contract/batch3-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Signature limitation (important)

The signature is a **record, not PKI**: signer id, timestamp and the
SHA-256 hash of the approved version's content, stored inside MER. It
proves which content was approved by whom and when, within the
system's own audit trail. It is **not** a qualified digital signature:
no certificates, no CA, no hardware keys, and no legal standing as an
e-signature under e-transaction law. Integrating a real PKI/CA
provider is future work.

## Rules worth knowing

- Steps are decided strictly in order and only the current step can be
  decided; deciding a finished workflow or an already-decided step is
  rejected (409). A step naming an approver can only be decided by
  that approver (403 otherwise).
- Versions are frozen while a workflow is running (409), so the
  content under approval cannot change mid-flow.
- One running workflow per document; an approved document cannot be
  sent through approval again.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| References | any module | documents point at source objects by `sourceType` + `sourceId` (e.g. a PUR purchase order) — referenced, never owned |
| Emits events | — | `dms.approval-approved`, `dms.approval-rejected` (stable event ids) |
| Audits to | modules-audit-activity | document, version and decision actions append to the shared AuditStore |

## Remaining work

- Persistent (PostgreSQL) DocumentsApprovalsStore and object storage for file binaries.
- Parallel approval steps and delegation/substitute approvers.
- Real PKI/CA signature integration.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- GET `/api/v1/orgs/:orgId/documents/approvals/:workflowId` — single approval workflow.
- GET `/api/v1/orgs/:orgId/documents/:documentId/versions/:versionNumber` — single document version.
