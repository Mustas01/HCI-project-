# Real-data match and georeferencing report

**Status:** real-data-only app integration in progress; the local drawing is not being georeferenced.
**Branch:** `merge/real-data`
**Sources:** `actual real data/campus.gpkg` (primary), the two accompanying
GeoJSON files (cross-check), `rooms.csv`, and the existing `gis/` starter.

## Superseding decision: use supplied real-data geometry directly

The previous georeferencing gate applied to a proposed drawing-to-real-data
transform. It is superseded: the drawing will not be transformed or used for
positions. The real GeoPackage is the source of app geometry and is converted
from its declared EPSG:32628 to EPSG:4326; its GeoJSON counterparts are checked
for matching IDs and geometry, and `rooms.csv` remains text-only. Every
imported feature keeps its original attributes and receives
`geometry_source = "google_my_maps"` and
`verification_status = "estimated_from_imagery"`. Roof outlines remain
imagery-derived and must not be interpreted as surveyed ground footprints.

The Expo app consumes the same generated shared package as CampusWay. It
renders the real building, site-feature, and entrance geometries directly.
The drawing contributes only inventory names and legend labels. Legacy IDs
are kept in the alias table; only `BLD-D -> BLK-D` is provisional, while
uncertain identities remain unlinked with `needs_review`. The duplicate
Block C/E structures, old drawing-based QR nodes, and facilities without
clear matches are not silently joined.

Routing is demo-only: 13 anchors come from the 9 real-data buildings, one
toilet polygon, and 3 source entrance points. A set of straight-line edges
joins nearby anchors and is explicitly `proposed` / `unverified`; it is not
an inferred walking network or a safe route. Demo checkpoints are proposed
and uninstalled. Production routing and GPS remain disabled until on-site
survey adds verified paths, entrances, and checkpoints. Rooms and legend
entries have no geometry and show “Not mapped yet”.

This decision makes no claim that the earlier drawing fit is valid. The
diagnostic results below are retained as history and must not be used by the
app.

## Stop condition

**Historical drawing-fit stop condition (not a blocker for direct real-data
geometry):** independent side lengths and center separations did not support
one campus-wide similarity scale. Do not run
`gis/scripts/georeference_vectors.py` on the drawing again.

Independent side lengths and center separations do not support one campus-wide
similarity scale. A four-feature candidate fit returned scale **1.11413**,
rotation **-45.225 degrees**, RMSE **18.23 m**, and maximum residual
**36.48 m**. After excluding all points over 5 m, the script returned scale
**1.28923**, rotation **-46.939 degrees**, RMSE **3.36 m**, and maximum
residual **4.53 m**. That filtered fit is **17.0%** above the independent
Block B–D centroid-separation scale (**1.1020**) and retains points from only
two candidate features. It fails the independent-scale and four-feature
coverage requirements.

This is not a usable campus transform. These are imagery-derived candidates,
not surveyed ground corners. The script exited successfully as a computation,
but its outputs were directed to an isolated temporary directory and are
rejected; no transformed data was copied into the repository or used by the
app. I stopped before exporting merged layers or changing either app. No
proposed entrance connectors, routes to real buildings, GPS capability, or
real-data-derived Expo map have been enabled.

The local drawing was made from an oblique site-layout image and is explicitly
not field verified. Its positions are excluded from this implementation.

## Independent geometry diagnosis and multifeature refits

### 1. Side lengths and independent scale

The real GeoPackage is in EPSG:32628; the starter geometry is in local drawing
metres. For rectangular candidates, outer rings were normalized to the same
winding, then cyclic vertex shifts were scored using normalized side-length
patterns and turn angles. No NE/NW/SE/SW corner labels were used.

| Candidate side | Local length (m) | Real length (m) | Real/local |
|---|---:|---:|---:|
| Block B 1 | 15.717 | 15.377 | 0.9784 |
| Block B 2 | 15.460 | 24.990 | 1.6164 |
| Block B 3 | 16.421 | 15.932 | 0.9702 |
| Block B 4 | 15.529 | 24.506 | 1.5781 |
| Block D 1 | 24.123 | 39.337 | 1.6307 |
| Block D 2 | 7.972 | 14.195 | 1.7806 |
| Block D 3 | 22.248 | 38.068 | 1.7111 |
| Block D 4 | 7.768 | 15.203 | 1.9571 |

Block B's local sides are almost square, while its real outline alternates
between approximately 15.4 m and 24.7 m sides. Its per-side ratios therefore
split into about 0.97–0.98 and 1.58–1.62, rather than describing a uniform
scale. Block D's ratios span 1.63–1.96. Their geometric-mean side scales are
1.2474 and 1.7658 respectively, a 41.5% difference between features.
Block B also has a competing cyclic pairing: it has a slightly lower
side-length spread (0.2114 versus 0.2473) but a much worse turn-angle RMS
(15.17 versus 3.02 degrees) and changes the inferred axis rotation by about
97 degrees. The table uses the length-and-angle combined choice, but this
near-square local outline does not define a robust unique corner pairing.

The independent center-to-center distance between the exact-name Block B and
Block D candidates is 50.767 m in the real data and 46.067 m in the drawing,
giving a separate scale ratio of **1.1020**. It is not a substitute for
well-distributed controls, but it is a useful independent comparison. The
large differences between this value and the side-derived scales show that
the local drawing is not consistently scaled.

For the large south-east mass, the real `BLK-A` is a two-part MultiPolygon
(component side counts 5 and 6; total area 903.128 m2 and perimeter
174.929 m). The local `BLD-A + BLD-B + BLD-C-S` union is one 8-sided polygon
(area 613.736 m2 and perimeter 110.044 m). The real/local area ratio is
1.4715 (equivalent area-based linear ratio 1.2131); the perimeter ratio is
1.5896. Real component side lengths are 22.866, 25.883, 22.604, 18.935,
7.248 m and 12.895, 10.211, 16.103, 12.008, 7.102, 19.074 m; local union
side lengths are 16.421, 12.044, 10.830, 8.934, 15.717, 16.151, 15.500,
14.447 m. With different part counts and boundary segmentation there is no
defensible one-to-one side pairing, so per-side ratios are not invented.

The real parking polygon has 4 sides (62.305, 27.150, 51.712, 26.467 m).
The local south-west parking outline has 6 sides and area 284.690 m2, versus
1489.089 m2 in the real data; the north-east local parking candidate has 5
sides. Neither local outline is a one-to-one shape match. The real source has
no volleyball-court feature at all, so the local court cannot be a control.

### 2. Independent rotation check

Bearings below are axes (modulo 180 degrees), measured clockwise from north.
Under the edge-length/angle pairing used for the four-feature trial,
the real long sides of Block B differed from their paired local sides by
45.25 and 46.36 degrees. Block D's two long sides differed by 43.72 and
44.95 degrees. These two exact-name features therefore give a consistent
rough rotation of about +45 degrees, but their scales and residuals do not
support a valid transformation.

`ROAD-001` has a local drawing bearing of 77.64 degrees. The real-data
GeoPackage has only `buildings`, `site_polygons`, and `site_entrances`; it
contains no road or road-centreline feature, so a Regent Road bearing
comparison cannot be made without inventing a real-data line.

### 3. Shape pairing and identity conflicts

For the four-feature candidate diagnostic, the following point pairings
were selected by cyclic edge-length/turn-angle alignment, not by compass
corner names. Coordinates are local drawing metres and target UTM metres.
The first-pass residuals are from the repository similarity script.

| Candidate point | Local vertex (m) | Real vertex EPSG:32628 (m) | Residual (m) |
|---|---:|---:|---:|
| POS-B-01 | 108.966, 53.931 | 693927.939, 934615.000 | 4.47 |
| POS-B-02 | 124.414, 56.828 | 693939.888, 934605.320 | 4.53 |
| POS-B-03 | 120.276, 71.724 | 693952.278, 934627.022 | 3.30 |
| POS-B-04 | 104.138, 68.690 | 693939.537, 934636.587 | 4.72 |
| POS-D-01 | 61.103, 40.276 | 693914.475, 934638.410 | 36.48 |
| POS-D-02 | 84.414, 46.483 | 693880.008, 934657.367 | 32.91 |
| POS-D-03 | 80.414, 53.379 | 693873.016, 934645.013 | 31.61 |
| POS-D-04 | 58.897, 47.724 | 693905.909, 934625.850 | 36.36 |
| POS-C-S-01 | 93.103, 50.897 | 693912.559, 934623.845 | 5.74 |
| POS-C-S-02 | 108.966, 53.931 | 693927.939, 934615.000 | 4.47 |
| POS-C-S-03 | 104.138, 68.690 | 693939.537, 934636.587 | 4.72 |
| POS-C-S-04 | 89.931, 66.069 | 693927.798, 934646.256 | 6.28 |
| POS-E-W-01 | 52.414, 38.483 | 693860.336, 934653.285 | 10.42 |
| POS-E-W-02 | 59.310, 40.552 | 693873.016, 934645.013 | 5.69 |
| POS-E-W-03 | 54.483, 60.414 | 693888.938, 934677.051 | 9.48 |
| POS-E-W-04 | 47.862, 59.034 | 693877.964, 934683.239 | 12.69 |

The real data has one Block C and one Block E feature; the local drawing has
two of each. By shape alone, `BLK-C` favors `BLD-C-N` over `BLD-C-S` (shape
scores 0.1912 vs 0.3026), and `BLK-E` favors `BLD-E-W` over `BLD-E-NE` (0.1951
vs 0.3113). But relative centroid distances to the exact-name B and D
features tell a different story for C: the B–D distance ratio is 1.1020;
`BLK-C` to B/D compared with `BLD-C-N` gives ratios 0.5229 and 0.6370,
whereas `BLD-C-S` gives 1.0314 and 1.1412. Thus position strongly favors
`BLD-C-S`, not the requested north building. The north candidate is not used.

For E, `BLD-E-W` is the better shape candidate, but its relative-distance
ratios to B/D are 1.2530 and 1.6407 (13.7% and 48.9% above the B–D scale).
`BLD-E-NE` is worse. The single real Block E cannot validate both local
structures. These are unresolved match candidates, not verified building
links.

The local validation report states that its building outlines follow roof
outlines, with the drawn offset side face potentially placing ground corners
1–2 m away. The real source is hand-digitized from Google satellite imagery
and does not identify ground-corner survey points. Both sets are therefore
imagery roof-outline estimates, not ground-surveyed control.

### 4. Refits, residual exclusions, and stop decision

An initial shape-only 16-point trial used `BLD-C-N` and `BLD-E-W`. It yielded
scale 0.84065, rotation -57.499 degrees, RMSE 22.63 m, and maximum residual
33.67 m; only one point was at or below 5 m. It was not accepted because the
independent relative-position check contradicts the north Block C match. A
script retry with that single passing point correctly stopped with “Need at
least 4 control points ... found 1. Nothing written.”

The revised four-feature candidate trial then used B, D,
position-favored C-S, and shape-favored E-W. Its 16-point fit returned scale
1.11413, rotation -45.225 degrees, RMSE 18.23 m, and maximum residual
36.48 m. Although its scale is close to the B–D centroid-distance ratio, the
large residuals reject the fit.

The required >5 m residual screen excluded these 10 points from the
diagnostic refit. The reason is the measured disagreement between their
candidate geometry and the common transform; this is not evidence that the
imagery points themselves are bad, and they remain listed above:

| Excluded points | First-pass residuals (m) | Evidence / reason |
|---|---|---|
| POS-D-01 through POS-D-04 | 36.48, 32.91, 31.61, 36.36 | Block D per-side scales span 1.63–1.96; its corners do not agree with the common transform. |
| POS-C-S-01, POS-C-S-04 | 5.74, 6.28 | The tentative C-S outline has inconsistent per-side ratios (1.05–1.75); identity is not verified. |
| POS-E-W-01 through POS-E-W-04 | 10.42, 5.69, 9.48, 12.69 | E-W is a single best shape candidate, not an established identity; its position/scale checks also disagree. |

The filtered six-point refit returned scale 1.28923, rotation -46.939
degrees, RMSE 3.36 m, and maximum residual 4.53 m. Its scale is 17.0% above
the independent B–D centroid-distance ratio of 1.1020, and the retained
points come from only Block B and the tentative Block C-S feature, not four
campus-spread features. The smaller residual is a consequence of excluding
the inconsistent candidate points; it is not an acceptable campus transform.

No fit was used or published. Temporary outputs from these diagnostics were
removed. The requested north Block C, both local Block E structures, the
volleyball court, parking, and the large south-east outer corners cannot all
be supplied as defensible, spread-out controls from the available real
dataset. Further transformation and Phase 2 remain stopped.

## Previous eight-point control fit (superseded)

The script was run with the similarity model and eight candidate corners:
four from the unique-name Block B pair (`BLD-B` / `BLK-B`) and four from the
unique-name Block D pair (`BLD-D` / `BLK-D`). Real coordinates came from the
primary GeoPackage, converted from EPSG:32628 to longitude/latitude for the
script input. The point correspondences used cyclic/reversed polygon-ring
alignment with the lowest combined similarity-fit residual; this does not
prove that a roof corner is the corresponding ground corner.

| Point | Candidate | Local drawing (m) | Target EPSG:32628 (m) | Residual (m) |
|---|---|---:|---:|---:|
| IMG-01 | Block B roof-outline vertex 1 | 104.138, 68.690 | 693939.537, 934636.587 | 3.53 |
| IMG-02 | Block B roof-outline vertex 2 | 120.276, 71.724 | 693952.278, 934627.022 | 4.61 |
| IMG-03 | Block B roof-outline vertex 3 | 124.414, 56.828 | 693939.888, 934605.320 | 5.24 |
| IMG-04 | Block B roof-outline vertex 4 | 108.966, 53.931 | 693927.939, 934615.000 | 2.59 |
| IMG-05 | Block D roof-outline vertex 1 | 58.897, 47.724 | 693880.008, 934657.367 | 4.31 |
| IMG-06 | Block D roof-outline vertex 2 | 80.414, 53.379 | 693914.475, 934638.410 | 9.79 |
| IMG-07 | Block D roof-outline vertex 3 | 84.414, 46.483 | 693905.909, 934625.850 | 6.36 |
| IMG-08 | Block D roof-outline vertex 4 | 61.103, 40.276 | 693873.016, 934645.013 | 4.65 |

These controls cover only the central/eastern and southern parts of the local
drawing (x 58.897–124.414 m; y 40.276–71.724 m), not the full campus. The
source offers no volleyball-court polygon to match, the parking outline has a
substantial geometry/area discrepancy, Block A is multipart with a different
outline, and the Block C/E identities remain ambiguous. Those candidates were
therefore excluded rather than guessed. The eight remaining roof-outline
points still fail the scale and residual gates, so their fit must not be used.

The script wrote temporary GeoPackage and GeoJSON outputs in an isolated
directory outside the repository. The disposable inputs and outputs were
removed after recording the results; they are not project deliverables and
must not be treated as georeferenced campus data.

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

## Earlier diagnostic control fit (superseded)

Before the user directed that imagery-derived real features be used as control
candidates, an earlier diagnostic used unique-name Block A/B/D pairs, one
Block A centroid, and the best ring alignment for Blocks B and D. It is
superseded by the required eight-corner repository-script run above and is
retained only as history. The candidate corners follow roof outlines; none is
a surveyed ground corner.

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
limits, so this earlier diagnostic was not passed to the vector-writing
portion of the script. Later diagnostic script runs wrote only to isolated
temporary directories; those outputs were removed and are not project data.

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
- The repository georeferencing script was run in an isolated Python 3.11
  environment for the eight-point and two 16-point diagnostics, then the
  residual-filtered six-point refit. The filtered diagnostic's maximum
  residual was 4.53 m only after excluding 10 points; that filtered scale is
  17.0% off the independent center-distance scale and has only two candidate
  features. Every output remained in disposable temporary directories and
  was rejected.
- The reproducible exporter and shared `@lku/campus-data` package now contain
  GeoJSON, aliases, rooms, legend labels, demo graph/checkpoints, and a
  Metro-compatible generated module. Existing generated counts are 9
  buildings, 3 site polygons, 3 entrances, 36 rooms, 42 legend entries, 13
  demo nodes, and 24 proposed edges. Re-running the Python exporter requires
  GeoPandas, Pyogrio, and PyProj.
- The Expo UI is implemented as a real-data SVG map, local search and
  destination details, demo directions/voice, accessibility preferences,
  local demo QR resolution, and opt-in pedometer display have been added.
- Validation passed locally for workspace linking, mobile TypeScript and five
  campus-data tests. Expo web started and the browser walkthrough passed guest
  entry, map display, search, Block D details, the 84.2 m demonstration route,
  demo directions, high contrast, and manual `LKU-CP-0007` resolution.
  Native camera/QR scanning, voice playback, and physical pedometer behavior
  have not been verified on a device. The branch is pushed, and `main` is
  not merged until the complete native checklist passes or the user accepts
  a web-only demo state.
