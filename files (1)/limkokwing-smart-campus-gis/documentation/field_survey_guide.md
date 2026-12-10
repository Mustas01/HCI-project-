# Field survey guide: iPhone + QField

Goal: turn the preliminary drawing into verified, georeferenced data. Work in this order: control points, entrances, paths, QR spots, then facilities and buildings.

## 1. Equipment

* iPhone with **QField** installed (App Store), location access set to "While Using" and "Precise Location" on.
* Optional but strongly advised: an external GNSS receiver. An iPhone alone is typically good to a few metres in open sky, and worse beside buildings and under trees. Building-corner control points need better than that. Check QField's current documentation for which receivers connect on iOS.
* Power bank, printed copy of `previews/overlay_check.png`, pen, tape measure or measuring wheel, small marker flags or chalk.

## 2. Prepare in QGIS (on a computer)

1. Create a new QGIS project in **EPSG:4326** and add `qgis/field-collection.gpkg`. It holds five empty layers: `control_points_field`, `entrances_field`, `qr_checkpoints_field`, `path_check_points`, `building_corners_field`.
2. Add a satellite imagery background that your licence terms allow.
3. For reference, import the control point candidates from `inventory/control_points_template.csv` (Layer, Add Delimited Text, using `local_x_m`/`local_y_m` is **not** useful in the field). Instead, print the template and tick off candidates one by one.
4. Set sensible form widgets: value lists for `entrance_type`, `step_free` (yes / no / partial / unknown), `ground_or_roof`, and a photo widget for `photo`.
5. Install the **QFieldSync** plugin and package the project for QField. Send it to the iPhone through QFieldCloud, or by AirDrop/Files into the QField folder.

## 3. Collecting points in QField

1. Open the project and turn positioning on. Watch the **accuracy figure** on screen and wait for it to settle.
2. Stand at the exact feature. For a building corner, record the **ground corner** and write "ground" in `ground_or_roof`.
3. Use averaged positioning if your QField version offers it, and hold still for the averaging time.
4. Fill `point_id` exactly as in the template (GCP-01 and so on). Save the accuracy value. Take a photo.
5. Do not record a point if accuracy is worse than about 5 m. Move to open sky and retry, or note it and flag the point for repeat.
6. Survey everything in one session if possible, and avoid the first few minutes after switching on GPS.

## 4. What to survey, in order

1. **Control points (8 to 12 minimum).** Choose candidates from the template spread across all four corners and the middle: Block D corners, Block E corners, Block C (north) corners, the volleyball court corners, the outer corners of the large south-east building, and the parking lot corners. Prefer sharp, permanent corners over fuzzy pavement edges. Record any candidate that turns out to be unusable.
2. **Confirm north and scale.** Measure two long distances with a tape or wheel (for example, along Block D) and compare with the drawing. Note them in `notes`.
3. **Entrances** (`entrances_field`): every door and gate, including the main campus gate and vehicle gate. Record type, step-free status, door width and a photo.
4. **Paths** (`path_check_points`): walk every drawn path and every missing one. Note walkable yes/no, step-free, surface, obstructions. Record any path that exists but is not on the drawing.
5. **QR spots** (`qr_checkpoints_field`): visit each proposed spot in `inventory/qr_checkpoint_inventory.csv`. Choose a flat, shaded, well-lit wall or post at about 1.2 to 1.5 m height, not blocking a route. Record the real position and photo. Nothing counts as installed until a sign is up.
6. **Buildings and facilities:** identify each unlabelled structure, find which block holds each legend room, and photograph door signs.
7. **Discrepancies:** check each item in section 5 of `validation_report.md` (Lecture Room 5, Reprography, numeral 6, numerals 1, 4, 5, 8).

## 5. After the survey

1. Open the synced GeoPackage in QGIS. Export the control points to CSV and merge the latitude/longitude and accuracy into `inventory/control_points_template.csv`.
2. Run `python scripts/georeference_vectors.py inventory/control_points_template.csv`.
3. Read the residuals. Drop or repeat any point with a large residual, and rerun.
4. Open `qgis/campus-data-georeferenced.gpkg` over satellite imagery and check features by eye. Fix geometry that does not fit.
5. Replace `unverified` with `verified` only for features you personally confirmed in the field.

## 6. Before anyone relies on the map

* At least 8 well-spread control points, all with recorded accuracy.
* Every entrance recorded.
* Every network edge walked and rated.
* QR checkpoints installed and tested with a phone.
