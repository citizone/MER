# Runbook: Incident response (ARCH-08)

*Ghi chú tiếng Việt: Ứng phó sự cố và sự cố bảo mật.*

## Severity

- **SEV1** — data loss, cross-tenant exposure, auth bypass, production down.
- **SEV2** — major feature broken, elevated error rate, failed jobs piling up.
- **SEV3** — minor degradation with a workaround.

## First 15 minutes (SEV1/SEV2)

1. Declare the incident in the team channel: severity, start time, owner.
2. Capture evidence before fixing: failing correlation ids, timestamps,
   affected tenant ids. Look up each transaction with the trace endpoint
   (`GET /api/v1/orgs/:orgId/traces/:correlationId`) — steps show where it
   broke (API, outbox or worker) and the last classified error.
3. Stop the bleeding first: roll back the release (`ci-cd-release.md`),
   pause the failing job consumer, or revoke affected sessions.

## Containment specifics

- **Suspected token leak:** revoke the affected sessions (delete rows in
  `api_sessions` for the tenant/user), force re-login, review access logs.
- **Suspected cross-tenant exposure:** freeze the affected endpoint,
  preserve query logs, identify the exact rows viewed, notify leadership
  before any external communication.
- **Bad data from a job:** stop the worker, identify the outbox envelopes
  by correlation id, replay only after a fix is deployed.

## Recovery and follow-up

1. Verify recovery with the smoke test and a trace lookup on a fresh
   transaction.
2. Announce resolution with the impact window and data-loss assessment.
3. Within 3 business days, write a blameless post-incident note: timeline,
   root cause, detection gap, and preventive actions with owners/dates.
