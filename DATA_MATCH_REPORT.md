# Real-data match and georeferencing report

**Status:** blocked at Phase 1 preflight; Phase 2 was not started.
**Branch:** `merge/real-data`
**Sources:** `actual real data/campus.gpkg` (primary), the two accompanying
GeoJSON files (cross-check), `rooms.csv`, and the existing `gis/` starter.

## Stop condition

The best-case diagnostic similarity fit does **not** meet the approved
georeferencing limits. The fitted scale is **1.232676**, a **23.3%** difference
from 1.0, and the maximum residual is **9.484 m** (RMSE **5.862 m**). Five of
nine residuals exceed 5 m. The fitted rotation is **-44.613 degrees**.

This is not a usable campus transform. It is an optimistic diagnostic fit
from imagery-derived outlines, not a surveyed result. I stopped before
georeferencing or exporting merged layers and before changing either app.
No proposed entrance connectors, routes to real buildings, GPS capability,
or real-data-derived Expo map have been enabled.

The local drawing was made from an oblique site-layout image and is explicitly
not field verified. The poor fit indicates that matching names alone cannot
make it spatially consistent with the supplied real-coordinate data. Surveyed
control points and/or correction of the drawing geometry are needed before
this merge can safely proceed.

## Input validation and source agreement

| Input | Findings |
|---|---|
| `campus.gpkg` | GeoPackage feature layers declare EPSG:32628. Contains 9 buildings, 3 entrances, and 3 site polygons (15 geometries total). |
| `campus_buildings.geojson` | 9 building features; declares OGC CRS84, whose coordinates are longitude, latitude. All 53 coordinate tuples are within the requested Sierra Leone bounds. |
| `campus_site_features.geojson` | 6 features: campus boundary, parking, toilet, and 3 entrances. All 21 coordinate tuples are within the requested Sierra Leone bounds. |
| `rooms.csv` | 36 records with `room_id, building_id, room_name, floor`; no geometry or floor plans. |

The GeoPackage and GeoJSON building IDs, attributes, and geometry agree for
all 9 buildings. For the geometry cross-check, GeoJSON coordinates were
transformed from CRS84 (longitude, latitude) to UTM zone 28N using the
standard WGS84 / EPSG:32628 projection equations; maximum Hausdorff distance
was below 0.000003 m and maximum area difference was below 0.000001 m2. The 3
GeoPackage entrances and 3 site polygons correspond to the 6 site-feature
GeoJSON records, with the same result. Comparable source attributes match;
no discrepancy was found between the two spatial formats.

The GeoJSON files say CRS84 rather than naming EPSG:4326. CRS84 uses the
required longitude, latitude coordinate order; the coordinate values pass
the Freetown bounds check. The GeoPackage is projected EPSG:32628 and must not
be interpreted as longitude/latitude.

The source `source` attribute is exactly
`estimated from Google satellite imagery (hand-digitised)`. This is not
evidence of an on-site survey. The user's requested `geometry_source =
"google_my_maps"` and `verification_status = "estimated_from_imagery"` were
not applied to source files or to any derived feature because the fit failed;
the original source text must be retained if import resumes.

## Diagnostic control fit

The diagnostic fit used the similarity-transform least-squares equations in
`gis/scripts/georeference_vectors.py` on UTM geometries from the primary
GeoPackage. The candidate associations were selected only for an optimistic
diagnostic: unique-name Block A/B/D pairs, one Block A centroid (its source
shape is multipart), and the best ring alignment among cyclic/reversed corner
orders for Blocks B and D. The candidate corners follow roof outlines; none
is a surveyed ground corner. This is not an approved control-point set.

| Candidate control | Local drawing (m) | Target EPSG:32628 (m) | Residual (m) |
|---|---:|---:|---:|
| BLD-A / BLK-A centroid | 127.171, 64.163 | 693961.513, 934605.823 | 6.903 |
| BLD-B / BLK-B corner 1 | 104.138, 68.690 | 693939.537, 934636.587 | 3.385 |
| BLD-B / BLK-B corner 2 | 120.276, 71.724 | 693952.278, 934627.022 | 6.354 |
| BLD-B / BLK-B corner 3 | 124.414, 56.828 | 693939.888, 934605.320 | 6.893 |
| BLD-B / BLK-B corner 4 | 108.966, 53.931 | 693927.939, 934615.000 | 2.981 |
| BLD-D / BLK-D corner 1 | 58.897, 47.724 | 693880.008, 934657.367 | 3.662 |
| BLD-D / BLK-D corner 2 | 80.414, 53.379 | 693914.475, 934638.410 | 9.484 |
| BLD-D / BLK-D corner 3 | 84.414, 46.483 | 693905.909, 934625.850 | 5.888 |
| BLD-D / BLK-D corner 4 | 61.103, 40.276 | 693873.016, 934645.013 | 3.915 |

These are only candidate correspondences. In particular, selecting the
minimum-residual polygon ring ordering does not prove that the corners
represent the same physical points. The resulting fit already exceeds both
limits, so I did not pass it to the vector-writing portion of the
georeferencing script. No transformed GIS layer or georeferenced GeoPackage
was created.

## Building match candidates

Every listed distance is measured after applying the **rejected** diagnostic
fit. Name similarity is `difflib.SequenceMatcher` over normalized full names
(0 to 1); it is a text-comparison aid, not identity proof. Because the
transform is invalid, none of these distances can be used to approve a link.
**No automatic GIS ID links were made.** All real buildings remain
`needs_review` until the position evidence is re-established.

| Real feature | Candidate GIS feature | Distance | Name similarity | Suggested match / confidence |
|---|---|---:|---:|---|
| BLK-A, Block A | BLD-A, Block A | 6.90 m | 1.00 | BLD-A is the unique name candidate; low confidence because the fit fails. |
| BLK-B, Block B | BLD-B, Block B | 3.75 m | 1.00 | BLD-B is the unique name candidate; low confidence because its corner residuals reach 6.893 m. |
| BLK-C, Block C | BLD-C-S, Block C (south-east building, western segment) | 0.60 m | 0.28 | BLD-C-S is the nearest diagnostic position; low confidence, not linked. |
| BLK-C, Block C | BLD-C-N, Block C (north building) | 39.68 m | 0.48 | Alternate required candidate; low confidence, not linked. Keep both GIS Block C structures separate. |
| BLK-D, Block D | BLD-D, Block D | 2.29 m | 1.00 | BLD-D is the unique name candidate; low confidence because a corner residual reaches 9.484 m. |
| BLK-E, Block E (Library) | BLD-E-W, Block E (west building) | 5.23 m | 0.56 | Nearest diagnostic candidate; low confidence, not linked. |
| BLK-E, Block E (Library) | BLD-E-NE, Block E (north-east building) | 27.07 m | 0.48 | Alternate required candidate; low confidence, not linked. Keep both GIS Block E structures separate. |
| BLK-F, Block F | BLD-U04, unlabelled structure (west lawn) | 8.11 m | 0.22 | Nearest unlabelled candidate; very low confidence, not linked. |
| BLK-F, Block F | BLD-U03, unlabelled structure (north of volleyball court) | 15.50 m | 0.15 | Alternate unlabelled candidate; very low confidence, not linked. |
| BLK-F, Block F | BLD-U02, unlabelled structure (courtyard, south of Block C north) | 40.31 m | 0.20 | Alternate unlabelled candidate; very low confidence, not linked. |
| BLK-CAN, Canteen block (Studio 5) | BLD-U01, unlabelled structure (north-west of Block C north) | 18.07 m | 0.34 | Nearest unlabelled candidate; very low confidence, not linked. |
| BLK-CAN, Canteen block (Studio 5) | BLD-U02, unlabelled structure (courtyard, south of Block C north) | 29.29 m | 0.29 | Alternate unlabelled candidate; very low confidence, not linked. |
| BLK-CAN, Canteen block (Studio 5) | BLD-U05, unlabelled structure (north-east) | 32.17 m | 0.34 | Alternate unlabelled candidate; very low confidence, not linked. |
| BLK-CAN-PRT, Printing shop | BLD-U01, unlabelled structure (north-west of Block C north) | 3.09 m | 0.16 | Nearest building by rejected position only; very low confidence, not linked. |
| BLK-CAN-PRT, Printing shop | FAC-002, Printing Shop | 21.00 m | 1.00 | Exact facility-name candidate, but the facility point is 21 m from the real footprint; low confidence, not linked. |
| BLK-CAN-CNT, Canteen | BLD-U05, unlabelled structure (north-east) | 14.22 m | 0.16 | Nearest unlabelled candidate; very low confidence, not linked. |

The text-only legend candidates do not have positions and cannot establish a
match: Studio 5 to `LEG-024` (similarity 1.00), Printing Shop to `LEG-036`
(0.93), and Library to `LEG-019` (1.00) are name candidates only. They are
not building links or indoor destinations.

## Site features, entrances, and rooms

| Real feature | Candidate in existing GIS | Diagnostic evidence | Result |
|---|---|---|---|
| CAMPUS, Entire campus boundary | BND-001, Campus site (visual extent) | Centroid distance 5.04 m; name similarity 0.38 | Candidate only; fit invalid. |
| PARKING, Parking lot | AREA-PARK-SW, Parking area (south-west, unlabelled on map) | Centroid distance 6.80 m; name similarity 0.38 | Candidate only; the GIS also has AREA-PARK-NE and a separate numeral-6 open field. |
| TOILET-1, Toilet (unnamed on map) | FAC-003, Students Toilet | Geometry distance 37.51 m; name similarity 0.33 | Candidate only; legend `LEG-037` is text-only and has no geometry. |
| ENT-1, First Entrance | None; baseline GIS has zero entrances | Nearest diagnostic nodes N07 34.16 m, N06 47.72 m, N03 62.29 m | Not linked; do not create a connector before re-georeferencing and field confirmation. |
| ENT-2, Second Entrance | None; baseline GIS has zero entrances | Nearest diagnostic nodes N04 4.17 m, N03 32.90 m, N05 40.48 m | Not linked; do not create a connector before re-georeferencing and field confirmation. |
| ENT-3, Third Entrance | None; baseline GIS has zero entrances | Nearest diagnostic nodes N05 77.03 m, N04 118.72 m, N03 131.22 m | Not linked; do not create a connector before re-georeferencing and field confirmation. |

The three real entrance points are imagery-estimated, not installed or
field-verified. No proposed connector edges were added. When a valid
transform and field review exist, any permitted demo connector must be marked
`connection_status = proposed` and `verification_status = unverified`, with
its measured distance; production routing must exclude it.

The 36 room records retain their supplied parent building IDs and names:

| Parent ID | Room IDs | Status |
|---|---|---|
| BLK-A | R001-R008 | Attributes only; room geometry and floor plans absent. |
| BLK-B | R009-R013 | Attributes only; room geometry and floor plans absent. |
| BLK-C | R014-R018 | Attributes only; the parent GIS Block C structure is unresolved. |
| BLK-D | R019-R024 | Attributes only; room geometry and floor plans absent. |
| BLK-E | R025-R026 | Attributes only; the parent GIS Block E structure is unresolved. |
| BLK-F | R027-R033 | Attributes only; the GIS building candidate is unresolved. |
| BLK-CAN | R034 | Attributes only; building candidate unresolved. |
| BLK-CAN-PRT | R035 | Attributes only; no room geometry. |
| BLK-CAN-CNT | R036 | Attributes only; no room geometry. |

All rooms are **not mapped yet** and are not routable. The supplied `floor`
values (`ground`, `top`, `unspecified`) are preserved as labels only; they do
not establish floor geometry or indoor connectivity.

## Implementation and validation status

- Branch `merge/real-data` was created without staging pre-existing changes.
- Source counts, coordinate bounds, CRS metadata, and GeoPackage/GeoJSON
  attribute and geometry agreement were checked.
- The candidate similarity fit was calculated separately using the model
  equations in `gis/scripts/georeference_vectors.py`. The script itself was
  not run; its Python GIS dependencies are unavailable, and no transform or
  output layer was produced.
- The current Python 3.14 environment lacks the script's GIS dependencies.
  An attempted disposable dependency setup could not build `pyproj` because
  PROJ was unavailable; no GIS packages were installed into the project.
- No derived GeoJSON/GeoPackage, shared campus package, Expo/UI change, or
  app test/build was produced. Those are intentionally blocked, not claimed
  complete.
