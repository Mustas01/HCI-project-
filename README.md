# Limkokwing Smart Campus Navigation & Movement Platform

A development vertical slice for the Limkokwing University Regent Road
Campus in Freetown. The repository contains the GIS import pipeline,
FastAPI backend, shared TypeScript locating engine, Expo mobile app, and
React admin dashboard.

> **Development-data warning:** campus geometry is the supplied GIS
> starter's local drawing metres. It is not georeferenced or field
> verified. The current graph has 7 nodes and 6 edges, no mapped
> entrances, and proposed, uninstalled QR checkpoints. Draft directions
> are not safety guidance. GPS remains unavailable until surveyed control
> points and an approved local-to-WGS84 transform exist.

The supplied CampusWay pages are a UI/accessibility reference only. The
mobile map draws source vectors over the source image; campus locations
and geometry come only from `gis/`. It does not adopt static image
markers, invent paths or buildings, or assign geographic coordinates.

## Repository

| Path | Purpose |
|---|---|
| `apps/mobile/` | Expo/React Native client, local SQLite cache and event queue |
| `apps/admin/` | Minimal React/TypeScript data administration dashboard |
| `services/api/` | FastAPI modular monolith, SQLAlchemy models and Alembic migrations |
| `packages/locating-engine/` | Shared TypeScript graph routing, locating and step-counter logic |
| `gis/` | Authoritative source map, vectors, network, inventories and validation |
| `infra/` | Local infrastructure configuration |
| `docs/` | Architecture decisions, stage notes, open items and verification report |

## Requirements

- Python `>=3.12,<3.15`
- Node.js compatible with the installed Expo SDK (Node 24 was used here)
- PostgreSQL with PostGIS for a live GIS import and persistent API
- Android SDK/emulator or Xcode/iOS simulator for native app builds

## API and GIS data

1. Copy `.env.example` to `.env`. Configure `DATABASE_URL` for a
   developer-controlled PostGIS database. Keep
   `AUTH_PROVIDER=development` and `DEV_ALLOW_UNVERIFIED_MAP_DATA=true`
   for local development only.
2. Install API dependencies:

   ```sh
   cd services/api
   python3 -m pip install -e '.[dev]'
   ```

3. If using the supplied Compose service, start it with:

   ```sh
   cd ../..
   docker compose -f infra/docker/docker-compose.yml up -d
   ```

4. Validate the authoritative GIS source, migrate, and import:

   ```sh
   python3 services/api/scripts/import_gis.py --validate-only
   cd services/api
   python3 -m alembic upgrade head
   cd ../..
   python3 services/api/scripts/import_gis.py
   ```

   The importer is idempotent and stops on validation count mismatches.
   The documented storage CRS is PostGIS SRID 0 with coordinate space
   `LOCAL_DRAWING_METRES`; it is not EPSG:4326 or EPSG:32628.
5. Start the API:

   ```sh
   cd services/api
   python3 -m uvicorn app.main:app --reload
   ```

   Open `http://localhost:8000/docs`. The development auth stub reads
   `X-User-Id`, `X-User-Roles`, and `X-Campus-Ids`; these headers are not
   authentication and must not be used in a deployed environment.

## Mobile app

The Expo app now uses the real EPSG:4326 data package for the
CampusWay map, search, destination details and demonstration routes.
Routing is not a verified pedestrian network. The app is named CampusWay
and keeps `@lku/campus-data` as a shared data dependency.

```sh
cp apps/mobile/.env.example apps/mobile/.env
# Set EXPO_PUBLIC_API_URL to the reachable API URL for your device.
npm --workspace @lku/mobile run typecheck
npm --workspace @lku/mobile run start
```

For a web smoke test:

```sh
npm --workspace @lku/mobile run web -- --port 8082
# Open http://localhost:8082
```

For native camera and step-sensor support, create/use an Expo development
build rather than relying on Expo Go:

```sh
cd apps/mobile
npx expo prebuild
npx expo run:android
# or, on macOS with Xcode:
npx expo run:ios
```

Navigation can run without step permission. Step capture uses Expo Sensors
Pedometer with Android `TYPE_STEP_COUNTER` and iOS `CMPedometer` support;
availability and permission are checked at runtime. Pedometer updates stop
in the background. Camera and sensor behavior still need physical-device
verification.

## Admin dashboard

```sh
cp apps/admin/.env.example apps/admin/.env
# Configure a development user UUID and roles accepted by the API stub.
npm --workspace @lku/admin run dev
```

The API CORS allow-list defaults to localhost port 5173 and is configurable
with `CORS_ALLOWED_ORIGINS`. The dashboard exposes data issues, graph
connectivity, checkpoint proposals/activation/revocation, printable
checkpoint-ID QR codes, map review/publishing gates, and audit records.
Publishing is refused while graph nodes or edges are unapproved.

## Tests and builds

From the repository root:

```sh
python3 -m pytest services/api/tests -q
npm run typecheck:locating
npm run test:locating
npm run typecheck:admin
npm run test:admin
npm run build:admin
npm --workspace @lku/mobile run typecheck
npx expo install --check
```

See [the test and verification report](./docs/testing/test-report.md) for
the recorded output and what was not testable in this environment.

## Open items

- Survey GIS control points; fit, review, and configure the local-to-WGS84
  transform before enabling GPS.
- Field-survey and approve the walking network, then map accessible
  entrances and their graph links.
- Obtain floor plans and approval before adding indoor rooms or routing.
- Identify unlabelled buildings `BLD-U01..BLD-U07`; do not infer names.
- Resolve the missing Lecture Room 5 and Reprography legend discrepancies
  against authoritative campus records.
- Install and verify physical QR checkpoints.
- Obtain institutional approval for the relevant Appendix B privacy,
  consent, and retention policies before collecting real movement data.
- Select and integrate the institution's production identity provider;
  define retention and deletion policies without silently deleting data.

See [the full handover checklist](./docs/handover/open-items.md).
