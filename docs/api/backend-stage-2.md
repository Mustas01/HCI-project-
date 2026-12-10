# Stage 2: FastAPI backend

## Run locally

The API reads the GIS starter's GeoJSON and GeoPackage attribute layer
for campus features. Navigation sessions, consent, checkpoint visits,
step events, position observations and audit records require PostgreSQL.
This keeps the API testable with SQLite while the configured PostGIS
database is unavailable; the live PostgreSQL/PostGIS connection remains
to be verified.

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` to the local PostGIS database.
3. Keep `AUTH_PROVIDER=development` and
   `DEV_ALLOW_UNVERIFIED_MAP_DATA=true` only for local development.
4. Apply migrations with
   `cd services/api && python -m alembic upgrade head`.
5. Import the Stage 1 GIS source with
   `python services/api/scripts/import_gis.py`.
6. Start the server with
   `cd services/api && python -m uvicorn app.main:app --reload`.
7. Open `/docs` for the generated OpenAPI reference.

The development auth provider accepts `X-User-Id`, `X-User-Roles`, and
`X-Campus-Ids` headers. These headers are not an authentication
mechanism; do not enable this provider in a deployed environment. The
`AuthProvider` protocol is the integration boundary for an institution-
approved identity provider.

## Implemented API behavior

- Public campus list, draft map manifest, location search/details,
  route calculation and checkpoint resolution.
- Search results include buildings, facilities and source legend items.
  Buildings and facilities without graph-linked entrances are explicitly
  not routable; legend-only places are marked not mapped yet.
- A* routes use local-metre edge geometry and distances. Dijkstra is
  available as a test oracle. Production routing rejects the current
  unverified graph. Development routing uses only unverified/proposed
  edges and reports a visible warning.
- Step-free requests exclude edges whose step-free value is `unknown`.
- Production QR resolution requires both verified status and an
  installed checkpoint. Development mode can resolve proposed,
  uninstalled checkpoints and labels the result unverified.
- Navigation sessions, checkpoint scans, steps, position observations,
  activity sessions, consent, history and audit records require an
  authenticated development principal with campus authorization.
- Step and location consents are separate. GPS and BLE positioning are
  explicitly unavailable in this unreferenced data build. Local manual
  and dead-reckoning observations are stored as unverified evidence.
- Duplicate event identifiers are idempotent; reusing one with a
  conflicting payload is rejected. Out-of-order step events are retained
  by observation timestamp and deltas are accumulated without treating
  them as route progress.

## Deliberate limits

There are no mapped entrances, indoor rooms, or installed checkpoints.
The routable destinations in this API are graph waypoints only, not
building destinations. All source routes remain development-only and
must not be treated as field-validated directions. The app/API does not
claim that a step count proves that the user followed a route.
