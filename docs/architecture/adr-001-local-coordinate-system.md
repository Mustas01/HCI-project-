# ADR 001: Keep the starter map in local drawing metres

- Status: Accepted for the development vertical slice
- Decision date: 2026-12-09

## Context

The supplied campus map is digitized in local drawing metres with a
provisional scale. It has not been georeferenced or field verified.
Assigning EPSG:4326 or EPSG:32628 would falsely claim surveyed locations.

## Decision

Store all current campus geometries as PostGIS `geometry(..., 0)`. SRID 0
means the coordinates are deliberately unreferenced; the application
labels the coordinate space `LOCAL_DRAWING_METRES`. Distances and map
rendering use the drawing's metres, not latitude/longitude.

The campus record has one nullable, config-driven local-to-WGS84
transform slot. It remains unavailable until surveyed control points
have been collected and a transform has been fitted and reviewed using
the approach in `gis/scripts/georeference_vectors.py`. No transform or
GPS feature is enabled by this migration or import.

## Consequences

- GeoPackage input is read without adopting its custom SRS identifier.
- Import writes WKB through `ST_GeomFromWKB(..., 0)`.
- Metric distances are provisional because the source scale is
  provisional.
- A later georeferencing migration must transform copies only after
  control-point review; it must not relabel local coordinates as a
  geographic CRS.
