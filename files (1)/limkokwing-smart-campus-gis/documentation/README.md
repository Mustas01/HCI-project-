# Limkokwing Smart Campus GIS: starter project

A **preliminary, editable GIS foundation** for the Limkokwing University of Creative Technology (Sierra Leone) smart campus navigation system. It was digitized from one site-layout image.

> **Read this first.** Nothing here is georeferenced or field verified. All coordinates are *local drawing metres*, not latitude/longitude, and the scale (0.138 m/px) is provisional. Do not use this for real navigation until it has been aligned and surveyed. See `validation_report.md`.

## Folder layout

```
qgis/        limkokwing-campus.qgz, campus-data.gpkg (main store), field-collection.gpkg (EPSG:4326 survey layers)
geojson/     one FeatureCollection per layer (local drawing metres)
network/     preliminary pedestrian graph: nodes, edges, adjacency.json, CSVs
inventory/   feature_inventory.csv, control_points_template.csv, qr_checkpoint_inventory.csv
previews/    campus_map.png (digitized map), overlay_check.png (vectors on the source image)
documentation/  README.md, field_survey_guide.md, validation_report.md
source/      original_campus_layout.jpg + .jgw world file (local metres)
scripts/     campus_source.py (hand-digitized pixel geometry), build_gis.py, make_preview.py, make_qgz.py, georeference_vectors.py
```

## What was actually built

| Layer | Geometry | Features |
|---|---|---|
| campus_boundary | Polygon | 1 (visual extent) |
| buildings | Polygon | 14 (7 labelled, 7 unlabelled) |
| facilities | Point | 4 |
| outdoor_pathways | LineString | 6 |
| intersections | Point | 7 |
| outdoor_roads | LineString | 2 |
| qr_checkpoints | Point | 6 (proposed) |
| site_areas (extra) | Polygon | 5 |
| network_nodes / network_edges (extra) | Point / LineString | 7 / 6 |
| entrances, indoor_rooms, indoor_corridors, stairs_and_ramps, restricted_areas | various | schema only, 0 features |
| building_floors, floor_connections, room_corridor_links, indoor_nodes, indoor_edges | tables | schema only |
| legend_items | table | 42 |

Every layer has provenance fields (`geometry_source`, `verification_status`, and `confidence` where relevant). Everything is `digitized_from_image` / `unverified`.

## Coordinates and CRS

* Geometry is in **local drawing metres** (x east, y north, origin bottom-left of the image). No CRS is assigned. This is deliberate.
* Planned CRSs: **EPSG:32628** (WGS 84 / UTM 28N) for measurement, **EPSG:4326** for mobile GPS exchange. `field-collection.gpkg` is already EPSG:4326.
* `source/original_campus_layout.jgw` lets QGIS draw the image under the vectors in the same local metres.
* Once control points are surveyed, `scripts/georeference_vectors.py` converts everything.

## Opening it

1. Open `qgis/limkokwing-campus.qgz`. It was written by script (PyQGIS was unavailable) and **not opened in QGIS**, so check that layers load and re-save it. If it fails, add `campus-data.gpkg` layers manually.
2. QGIS may ask for a CRS for undefined layers: leave it undefined for now.

## Regenerating

```
pip install geopandas shapely pyogrio pyproj networkx matplotlib pillow
python scripts/build_gis.py && python scripts/make_preview.py && python scripts/make_qgz.py
```
To correct a shape, edit the pixel coordinates in `scripts/campus_source.py` and rerun. `build_report.json` is regenerated with the checks.

## Preliminary pedestrian network

Nodes are path ends, bends and the one junction. Edges carry type, approximate length (from the drawing), restriction and step-free fields (currently `unknown`). `network/adjacency.json` is ready for Dijkstra or A*. A smoke test confirms both algorithms agree on a route. It has no entrances and covers only visible paths, so it is **not ready for real routing**.

## QR checkpoints: how a scan will set a position

1. The QR code holds only an **ID** such as `LKU-CP-0004`, not coordinates, so positions can be corrected without reprinting.
2. The React Native app scans it with the camera, looks the ID up (cached locally for offline use, backed by PostGIS later), and receives building, floor, node and verified coordinates.
3. Only checkpoints with `verification_status = verified` and `installation_status = installed` should be accepted.
4. The app snaps the user to the linked network node and **resets step-counting drift**. Steps from the phone pedometer plus heading then move the user along edges until the next scan.
5. Routes are computed from the anchored node with Dijkstra or A*. Indoors, `floor_id` selects the indoor graph and floor-to-floor connections.
6. Unknown or malformed codes show a clear error, and guests can scan without registering.

## Indoor mapping preparation

The tables `building_floors`, `indoor_rooms`, `indoor_corridors`, `indoor_nodes`, `indoor_edges`, `stairs_and_ramps`, `floor_connections` and `room_corridor_links` are ready and empty. **From architectural floor plans or indoor surveys** you will need: floor counts and levels, room outlines and numbers, corridors, door positions and widths, stairs, lifts, ramps, and indoor QR spots. The legend rooms (42 items) are in `legend_items` waiting for a building and floor.

## Future PostGIS

Layer and table names map directly to PostGIS tables. Load from the georeferenced GeoPackage with `ogr2ogr` once verified.

## Known limitations

Scale and proportions unconfirmed, outlines follow roofs, boundary and several paths are inferred, no entrances or indoor data, QGZ untested. Details are in `validation_report.md`.
