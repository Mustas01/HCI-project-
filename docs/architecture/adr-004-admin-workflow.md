# ADR 004: Persist admin checkpoint overrides and gate publication

- Status: Accepted for the development vertical slice
- Decision date: 2026-12-09

## Context

The GIS starter is immutable source evidence for this vertical slice, but
administrators need a demoable way to propose, activate, and revoke
checkpoints and review map status. Source files must not be rewritten by
web-admin actions, and publishing unapproved paths would be unsafe.

## Decision

Keep the GIS source unchanged. Store admin checkpoint overrides and
map-version workflow state in separate relational tables. Apply
checkpoint overrides when serving the map manifest and resolving QR
codes. Audit every admin mutation. Restrict activation and publication
to campus administrators. Publication is refused unless every graph
node and edge is approved.

The browser sends the configured development identity headers only to
the API; the backend enforces roles and campus scope. CORS origins are
configurable and local-only by default.

## Consequences

- Admin-created checkpoints reference existing graph nodes only and
  start as proposed and not installed.
- A checkpoint is accepted in production only after verification and
  installation. The existing DEV flag remains explicit for unverified
  map use.
- Publication remains blocked for the starter graph; it is not presented
  as complete just because a review action succeeded.
- Production identity, approval authority, and deployment CORS origins
  remain institutional decisions.
