# Validation report

Project: Limkokwing University of Creative Technology, Sierra Leone: Smart Campus GIS foundation
Source: one site-layout image (`source/original_campus_layout.jpg`, 1152 x 864 px)
Status of everything below: **digitized from the image, not georeferenced, not field verified.**

## 1. What was checked automatically (scripts/build_gis.py)

| Check | Result |
|---|---|
| All geometries valid and non-empty | Pass |
| Duplicate feature IDs in the feature inventory | 0 |
| Overlapping buildings (> 0.05 m²) | None |
| Buildings inside the drawn site extent | Pass (14 of 14) |
| Pathways crossing building footprints | None |
| Pathway endpoints snapped exactly to network nodes | Pass (6 of 6 edges) |
| Pathway crossings that lack a node | None |
| Network connected components | 1 (7 nodes, 6 edges) |
| Dijkstra and A* agree on a test route (N05 to N07, about 114 m on the drawing) | Pass |
| GeoPackage layers read back with the same feature counts as GeoJSON | Pass |

"Pass" means the drawing is internally consistent. It does not mean the map matches the ground.

## 2. What was created

| Layer | Features | Note |
|---|---|---|
| campus_boundary | 1 | Visual extent only; the source has no boundary line |
| buildings | 14 | 7 labelled (A, B, C x2, D, E x2) + 7 unlabelled structures |
| site_areas | 5 | 2 parking, 1 sports court, 2 open spaces (clipped so they do not overlap buildings) |
| outdoor_roads | 2 | Regent Road / Hill Station Road (medium confidence), east access road (low) |
| outdoor_pathways | 6 | 3 medium, 3 low confidence |
| intersections / network_nodes | 7 | Only 1 true junction (N02); the rest are ends or bends |
| network_edges | 6 | About 126 m in total, calculated from the drawing |
| facilities | 4 | Only the numerals visible on the map (2, 3, 6, 7) |
| qr_checkpoints | 6 | Proposed only, none installed |
| entrances, indoor_rooms, indoor_corridors, stairs_and_ramps, restricted_areas | 0 | Schema only: the image shows none of these |
| legend_items (table) | 42 | Every legend entry, none placed on a building |

## 3. Structures with repeated labels

* **Block C appears on two separate structures.** One is the standalone building at the north of the site (`BLD-C-N`). The other is the western segment of the large south-east building (`BLD-C-S`). They were not merged.
* **Block E appears on two separate structures.** One is the building north of Block D (`BLD-E-NE`). The other is the long north-south building on the west (`BLD-E-W`).
* **Blocks A, B and C(south) form one connected roof mass** with faint division lines. They are digitized as three polygons because the labels and lines suggest three units. If the architect's plans show one building, merge them.

## 4. Uncertain or unclear items

* The seven unlabelled structures (`BLD-U01` to `BLD-U07`) have no label on the source. The small one at the south-east corner (`BLD-U07`) might be the Guard House, but this was **not assumed**.
* The campus boundary, east access road, north-east parking and west green field were traced from visual edges and are low confidence.
* Paths `PATH-005` and `PATH-006` (garden link and plaza) are inferred from light paving and lawn outlines. Their continuity is the most doubtful part of the network.
* Building outlines follow the **roof outline**. The image is drawn with an offset side face, so ground corners may sit a metre or two away from what was traced.

## 5. Discrepancies between the brief, the legend and the map

* Legend numeral **6 (Parking Area)** is printed on the green field west of Block E. The paved parking lot at the south-west carries no number. Both were recorded; neither is treated as confirmed.
* Numerals **1 (Staff Toilet), 4 (Studios), 5 (Generator House) and 8 (Guard House)** appear in the legend but nowhere on the map. They are not placed.
* **Lecture Room 5 is not in the legend** as read (it runs 1, 2, 3, 4, 6, 7 to 11). Check the original print.
* **Reprography** (in your brief) was not found in the legend.
* The legend entry read as **B-LIBRARY** was treated as the Sub-library. Check the original.
* **Registry** appears twice: as "Reception / Registry" and under Multimedia Labs. **Amphitheatre 2** is listed under Multimedia Labs.
* Some legend text is small and slightly garbled in the image (for example "REDISTRY", "PARRING AREA", "AMPNITHEATRE 2"). Wording is kept as read in `label_as_read`.
* No legend room is tied to a building or floor. The `building_id` links are empty on purpose.
* No Multimedia Lab 2 or 3 is identified separately beyond the numbered legend entries.

## 6. Scale and proportion

* The scale bar runs 145 px for 20 m, giving **0.138 m/px**.
* Its tick labels (0, 1, 2, 15, 20) are **not evenly spaced**, so the bar is internally inconsistent. Only the overall length was used.
* A sanity check supports the order of magnitude: car-width spacing in the parking lot is roughly 15 px, near 2 m at this scale. Block D comes out at about 25 m x 7 m.
* The drawing has an oblique rendering style, so proportions are not guaranteed.
* **Treat the scale as provisional** until control points confirm it. The georeferencing script reports the fitted scale; if it differs from 1.0 by more than a few percent, the drawing needs correcting.

## 7. Coordinate system

* All geometry is in **local drawing metres** (x east, y north, origin at the image's bottom-left). **No CRS is assigned.** Assigning EPSG:32628 now would claim a position in Sierra Leone that the drawing has not earned.
* GeoJSON files carry a non-standard `crs` name (`LOCAL_DRAWING_METRES`) and a metadata block saying so. Do not load them as WGS 84.
* Latitude and longitude fields exist in the schemas and are empty.
* After surveying, `scripts/georeference_vectors.py` fits local to EPSG:32628 and writes georeferenced copies (EPSG:32628 GeoPackage, EPSG:4326 GeoJSON).
* North is taken from the source's north arrow (pointing up). Confirm in the field.

## 8. Network limitations

* It is a **graph prototype**, not a navigable campus network.
* There are **no entrances** in it, so it cannot route into any building.
* The front sidewalk stops at N05 and N04. Paths around Blocks D and E, the parking lot, the court and the north buildings are not digitized because they are not clearly visible.
* The tan paving south of the small structure `BLD-U06` was left out: the structure blocks the apparent link and its continuation is unclear.
* Access restrictions, surface, width and step-free status are all `unknown`.
* Edge lengths come from the drawing at the provisional scale.
* Edge direction: undirected (walkable both ways), as an assumption.

## 9. Not verifiable from the image

Number of floors, accessibility, room locations, corridors, stairs, lifts, door positions, entrance types, building use, restricted areas, gates, lighting, ramps, kerbs and slopes.

## 10. Tool limitations

* **PyQGIS was not available.** The `.qgz` was written as XML by script and checked for well-formedness, **not opened in QGIS**. Open it, check the layers load, and re-save from QGIS.
* GeoPackage and GeoJSON were written with GeoPandas/pyogrio and read back successfully.
* The indoor-model tables are stored as attribute tables with an "unknown" geometry type, and are empty.
* The preview and overlay PNGs are for review only.

## 11. Remaining survey tasks

See `field_survey_guide.md`. In short: capture 8 to 12 control points spread over the campus, confirm scale and north, locate all entrances, walk every path and note surface and step-free access, identify the unlabelled buildings, resolve the legend discrepancies above, choose QR spots, and obtain floor plans for indoor mapping.
