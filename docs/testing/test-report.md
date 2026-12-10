# Test and verification report

Recorded during the development session on 2026-12-09.

## Automated checks

| Area | Command | Result |
|---|---|---|
| GIS validation and API | `python3 -m pytest services/api/tests -q` | **25 passed** |
| Locating engine types | `npm run typecheck:locating` | Passed |
| Locating engine behavior | `npm run test:locating` | **10 passed** |
| Mobile TypeScript | `npm --workspace @lku/mobile run typecheck` | Passed |
| Expo package compatibility | `npx expo install --check` | Dependencies up to date |
| Admin types | `npm run typecheck:admin` | Passed |
| Admin graph tests | `npm run test:admin` | **2 passed** |
| Admin production bundle | `npm run build:admin` | Passed; Vite 8 production bundle generated |
| Android Expo config | `cd apps/mobile && npx expo prebuild --no-install --platform android` | Passed; generated native config |
| Migration chain | `cd services/api && python3 -m alembic upgrade head --sql` | Passed; rendered migrations 0001–0003 |
| Browser dashboard smoke test | Local API + Vite page in integrated browser | Passed; source counts and publication blockers rendered |

The API tests cover GIS counts, A* against Dijkstra for every source-node
pair, QR status and malformed IDs, ownership/campus/role restrictions,
event idempotency, admin checkpoint activation/revocation and audit,
and map publish gating. The locating-engine tests cover the source graph,
dead-reckoning uncertainty, QR re-anchoring, rerouting and step-counter
state.

## Not verified here

- A live PostgreSQL/PostGIS GIS import. Migration SQL was rendered, but
  no configured database credentials were available for a live migration
  and import.
- Native Android/iOS compilation or execution on a device/simulator.
  Android prebuild validates generated configuration only.
- Physical camera scanning, pedometer sensor readings, background
  collection, real network drop/reconnect behavior, or campus field
  alignment. See the [handover checklist](../handover/open-items.md).

## Dependency audit

`npm audit --omit=dev` reported **3 moderate advisories** through Expo's
`@expo/fingerprint` dependency on `minimatch@10.2.6`
(GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4). The available automated
fix proposed downgrading Expo to 52, which is incompatible with the
selected SDK 58; no breaking downgrade was applied. Recheck when Expo
publishes a compatible patched dependency range.
