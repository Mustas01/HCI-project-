# Stage 1: GIS data pipeline

## Source and coordinate policy

The authoritative Stage 1 source is `gis/`, copied from the supplied
GIS starter project. The separate `files (2)` snapshot is not imported:
it does not contain the starter network, checkpoint register, or full
feature inventory.

PostGIS geometry uses SRID 0 and the documented coordinate-space name
`LOCAL_DRAWING_METRES`. It is not EPSG:4326 or EPSG:32628. The import
creates map version `draft v1`; every imported record is stored as
`draft` / `unverified`, and original source properties retain provenance
such as `geometry_source`, `verification_status`, and `confidence`.

## Local setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to a PostGIS
   database accessible to the developer.
2. Start the optional local database with
   `docker compose -f infra/docker/docker-compose.yml up -d`.
3. Install API dependencies from `services/api`:
   `python -m pip install -e '.[dev]'`.
4. Apply the latest migration:
   `cd services/api && DATABASE_URL=... python -m alembic upgrade head`.
5. Validate the source without a database:
   `python services/api/scripts/import_gis.py --validate-only`.
6. Import the validated source:
   `python services/api/scripts/import_gis.py`.
7. Run tests:
   `cd services/api && python -m pytest`.

The importer uses deterministic IDs and `ON CONFLICT` updates so
re-running it does not duplicate records. Source count mismatches stop
the import before database writes.

## Required source counts

| Layer | Count |
|---|---:|
| Buildings | 14 |
| Network edges | 6 |
| Network nodes | 7 |
| QR checkpoints | 6 |
| Legend items | 42 |

It also validates all layer counts, the network GeoJSON/CSV counts, and
the checkpoint inventory against the GIS validation report.

## Current limitation

The migration/import could not be run against the shared PostgreSQL
instance unless valid local database credentials are configured. The
source-only validator and unit tests do not imply that PostGIS import
has succeeded. Compose is provided for a developer-controlled database.
