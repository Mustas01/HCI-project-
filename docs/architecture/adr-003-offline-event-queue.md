# ADR 003: Persist mobile sessions and replay events idempotently

- Status: Accepted for the development vertical slice
- Decision date: 2026-12-09

## Context

Campus connectivity may be intermittent. QR scans and session changes
must survive process restarts without falsely appearing server-verified,
and network retries must not duplicate movement records.

## Decision

Persist campus manifests, sessions, locator snapshots, and pending events
in Expo SQLite. Queue events with stable IDs, FIFO timestamps,
exponential backoff and jitter; retry on connectivity and at bounded
step-event batches. The API accepts client-generated navigation and
activity session IDs, and validates event/device idempotency keys.

Offline scans remain pending evidence. A successful server response is
required before displaying server verification. QR verification or an
explicit user arrival produces a separate completion event.

## Consequences

- Retries can replay session creation and completion without creating
  duplicate sessions or events.
- Local step counts never prove route completion or graph progress.
- The saved map version is retained with a session; a missing matching
  version is an explicit restore error.
- Sync after reconnect has automated API coverage; device process-kill
  and real network-transition behavior still need field verification.
