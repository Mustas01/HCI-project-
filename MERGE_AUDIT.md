# CampusWay Merge Audit — Phase 0

**Audit date:** 2026-12-10
**Scope:** Read-only inspection of both app candidates, the GIS starter, and
`actual real data/`. This phase makes no application or GIS changes.

## Executive summary

The repository contains two usable app candidates, but they are not two
React Native applications:

1. **Version 1 / design baseline:** the CampusWay multi-page HTML, CSS, and
   JavaScript application at the repository root. Its name, green visual
   identity, page structure, location-directory content, and accessibility
   controls are the requested design baseline.
2. **Version 2 / native implementation:** the Expo React Native app in
   `apps/mobile/`, supported by the FastAPI API, shared locating engine, and
   separate React admin app.

No separate Version 1 React Native source tree or alternate app branch was
found. `files (1)/` contains a GIS copy and a campus-map image, not another
mobile application. The current native app is branded “Limkokwing Smart
Campus”; the requested product name is **CampusWay**.

The `actual real data/` directory is present. It contains two GeoJSON files,
one GeoPackage, and a room CSV—not KML/KMZ. The GeoJSON coordinates are in
CRS84 order (longitude, latitude) and fall within the expected Freetown
range. The GeoPackage is in EPSG:32628. However, the source attributes say
“estimated from Google satellite imagery (hand-digitised),” so these files do
not establish that positions were field-surveyed. The dataset also does not
contain a paired control-point table; the GIS transformation script requires
local drawing coordinates paired with real-world coordinates.

**Recommendation:** use the root CampusWay site as the design and content
baseline, retain the Expo app as the runtime and keep its existing backend,
offline, navigation, and admin work. Import the supplied coordinates as
estimated source data with exact provenance and preserve uncertainty. Do not
merge repeated Block C/E features, connect estimated entrances to the graph,
or enable production navigation/GPS until the required matches and control
points are reviewed.

## 1. Repository layout and version identification

| Area | Contents and role |
|---|---|
| Repository root | CampusWay pages (`index.html`, `map.html`, `locations.html`, `accessibility.html`), `css/`, `js/`, and web assets. This is the existing design baseline. |
| `apps/mobile/` | Expo/React Native user app, screens, services, accessibility provider, and SQLite offline storage. |
| `apps/admin/` | Separate Vite/React/TypeScript browser admin dashboard. |
| `services/api/` | FastAPI API, SQLAlchemy models, migrations, GIS data reader, authentication stub, and tests. |
| `packages/locating-engine/` | Shared TypeScript graph routing, locating, and step-counter logic. |
| `gis/` | Current authoritative project copy used by the API: local-metre GeoJSON/network, GeoPackage, inventories, scripts, and documentation. |
| `files (1)/limkokwing-smart-campus-gis/` | A second copy of the supplied GIS starter; its README and validation report agree with `gis/`. |
| `actual real data/` | Untracked source-data folder supplied for this task; inventory is in section 5. |

The repository has only `main` and its `origin/main` tracking branch; there
is no `merge/real-data` branch yet. At audit start the working tree already
contained changes outside this audit: deletions under `files (2)/`, a
modified `package-lock.json`, untracked `.expo/`, and untracked
`actual real data/`. These were left untouched. No branch switch or commit
was made during Phase 0.

## 2. Framework and architecture comparison

| Topic | Version 1 — CampusWay | Version 2 — native implementation |
|---|---|---|
| Framework | Static multi-page HTML/CSS/JavaScript; no React framework. | Expo SDK `~58.1.2`, React Native `0.88.2`, React `19.3.0`, TypeScript strict mode. |
| Navigation | Page links between Home, Campus Map, Locations, and Accessibility. | React Navigation 7 native stack: Welcome, Home, Search, QRScanner, RoutePreview, Navigation, Summary, Activity, History, Settings. |
| State | DOM/event handlers; accessibility preferences in browser `localStorage`. | React Context providers (`AccessibilityProvider`, `CampusProvider`, `NavigationDraftProvider`) and screen-local React state. SQLite stores app state, cached records, and queued events. |
| Map renderer | Leaflet 1.9.4 loaded from a CDN, `L.CRS.Simple`, image overlay, pixel-positioned markers, and hand-entered route polylines. It is not a geographic basemap. | `ImageBackground` plus `react-native-svg` polygons, lines, and node circles over the source campus image. No geographic mobile map library is used. |
| Data source | Hardcoded JavaScript location arrays and image-pixel coordinates. | API manifest/search data read from `gis/` GeoJSON and GeoPackage legend data, then cached in Expo SQLite. It does **not** read `actual real data/` yet. |
| Backend/admin | None in the static CampusWay app. | FastAPI backend and separate Vite React admin app. Admin requests use a development identity-header stub. |

### Version 1 screens, components, and design

- Pages: Home (`index.html`), Campus Map (`map.html`), Locations
  (`locations.html`), and Accessibility (`accessibility.html`).
- Reusable visual structures are HTML/CSS classes rather than React
  components: sticky navigation, hero/search sections, location cards,
  directory filters, a map sidebar, map toolbar/legend, and shared footers.
- Main colors: `--primary #087A52`, `--primary-dark #065C3E`,
  `--primary-light #E8F5EF`, `--secondary #F5F8F6`, `--dark #172B24`,
  `--text #53635B`, and `--border #E2EAE5`.
- Typography: Inter loaded from Google Fonts; icons: Font Awesome 6.5.x
  loaded from a CDN. Spacing is expressed as CSS pixel values rather than a
  spacing-token scale; the stylesheet defines a 14px radius token.
- The directory has 23 hardcoded records, while the home quick-search list
  has 20 strings. The map has 18 image-pixel markers and 17 hardcoded
  waypoint sets. These datasets are not a single consistent source.
- The static map script explicitly describes marker and route positions as
  provisional. The Home page references `assets/images/campus-map.jpg`,
  whereas the checked-in map image is under `assets/image/`; its image
  fallback is therefore relevant.

### Version 2 screens, components, and design

- Screens include guest welcome, campus home/map, destination search, QR
  scanner, route preview, active navigation, session summary, activity mode,
  history, and settings/consent.
- Shared components are `Screen`, `AppText`, `AppButton`, and `CampusMap`.
  The map draws the API's **local-metre** vectors over the source image.
- Default palette uses teal `#125C72` on `#F5F7FA`/white surfaces; high
  contrast switches to black/yellow. `AppText` sizes are 16/24/13 for
  body/title/caption and respect a persisted scale. Common spacing includes
  an 18px screen inset, 14px content gap, and 48px minimum button height.
  There is no dedicated mobile icon package in the app manifest.
- Accessibility preferences are persisted in SQLite and applied through the
  provider: text scale, high contrast, voice assistance, dyslexia-friendly
  spacing, reading guide, color filter, reduced motion, and keyboard focus.
  Speech currently announces screen titles; the active route has no
  turn-by-turn speech/repeat control or speech-speed setting.
- The welcome screen offers guest access; sign-in is disabled until an
  identity provider is configured. The development guest provider sends
  development headers, not production credentials.

## 3. Feature comparison and merge recommendation

| Feature | Version 1 | Version 2 | Keep / Merge / Drop, and why |
|---|---|---|---|
| Product name and visual identity | **CampusWay** name, green palette, page hierarchy, and location-directory content. | “Limkokwing Smart Campus” name and a simpler teal native UI. | **Keep Version 1 identity; merge** it into the native app. Use the exact name **CampusWay**. |
| Campus map | Leaflet image map with hardcoded markers and provisional polylines in image pixels. | Raster campus image with API-supplied local-metre vectors and graph overlay. | **Merge** the CampusWay map layout/legend with Version 2 data separation. **Drop as runtime truth** the image-pixel marker/route arrays; retain their source files and history. |
| Search | 20 home quick-search strings; 23 directory cards with text and category filters. | API search over buildings, facilities, and legend entries; results report unmapped/non-routable states. | **Merge** CampusWay's directory presentation with the API-backed search. Preserve source names; do not turn a room name into a mapped destination without geometry/link evidence. |
| Destination details | Directory cards and map popups contain names/descriptions; no separate native details flow. | Search results are informational and not a destination-details/“Take me there” screen. | **Merge/extend** the CampusWay content into a native details screen, but label missing accessibility, entrance, and route data rather than inventing it. |
| Directions | Static hand-drawn route arrays from a hardcoded “Main Entrance”; copy calls them preliminary. | Shared locating engine and backend A*/Dijkstra routing on the 7-node/6-edge draft graph; current native destination choices are graph nodes. | **Keep** the graph engine and honest draft warnings. **Drop as route sources** the static image polylines. Neither provides verified building-to-building routing today. |
| Voice | Browser Speech Synthesis preview controls (play/pause/resume/stop); no live turn-by-turn directions. | Expo Speech reads screen titles when voice assistance is on. No route repeat/speed controls found. | **Merge** the CampusWay voice preference with native speech. Add route guidance/repeat only against validated instructions; include speed as an explicit setting if approved. |
| Accessibility | Text size, high contrast, voice, dyslexia-friendly mode, reading guide, color filters, reduced motion, keyboard focus; browser `localStorage`. | Global context, SQLite persistence, scaled text, contrast, voice, reading spacing/guide, filters, motion, and focus. | **Keep and merge** all eight CampusWay controls into the native provider; retain screen-reader semantics and platform font scaling. Persist in app storage. |
| QR checkpoints | None. | Camera scan, ID-only payload validation, registry lookup, queued offline scan, re-anchor; production checks require verified+installed, dev mode can use unverified. | **Keep** the Version 2 flow and status gating. The supplied GIS checkpoints are proposed/uninstalled; do not present them as installed or server-verified. |
| Step counter/activity | None. | Expo Pedometer interface, permission/availability checks, opt-in navigation steps, separate activity mode, and history. Activity mode requires registered student/staff, unavailable with the current guest-only stub. | **Keep** the separate opt-in streams and step/route distinction. Complete student access only after an identity provider is selected. |
| Guest/student authentication | No authentication. | Development guest works; registered sign-in is not configured. | **Merge** guest entry; keep the auth interface pluggable. Student sign-in remains an open integration item. |
| Admin | None. | Separate React admin app: buildings/locations status, graph connectivity, checkpoint create/activate/revoke and printable ID QR, map workflow, audit log, and data issues. | **Keep** the separate admin module; use the same eventual merged data interface and authorization. |
| Offline support | No app cache/event queue identified. | SQLite map/cache, persistent idempotent event queue, retry/synchronization and session restoration. | **Keep** Version 2 offline architecture and ensure imported data uses the same manifest/cache contract. |
| Indoor destinations | Directory names only; no floor plans or geometry. | Indoor schema is prepared, but searchable legend entries have no indoor geometry or floor graph. | **Keep** the data model ready; show “not mapped yet”. Never use the CSV floor labels as room geometry or paths. |

## 4. GIS baseline and conflicts

The README and validation report in `gis/documentation/` match the supplied
copy under `files (1)/limkokwing-smart-campus-gis/documentation/`.

- Baseline geometry is **LOCAL DRAWING METRES**, origin bottom-left, with no
  CRS assigned. Its image scale is provisional (`0.138 m/px`).
- The baseline contains 14 buildings (7 labelled and 7 unlabelled), 4
  facilities, 42 legend items, 7 network nodes, 6 undirected draft edges, and
  6 proposed QR checkpoints. Baseline `entrances`, `indoor_rooms`, and
  `indoor_corridors` contain zero features.
- `BLD-C-N` and `BLD-C-S` are separate; so are `BLD-E-NE` and `BLD-E-W`.
  Keep those stable IDs. Do not merge them just because another source has a
  single “Block C” or “Block E”.
- Building outlines follow roof edges; the source itself notes ground-corner
  offsets. Several paths and the scale are uncertain. Step-free status is
  unknown and the graph is not field-verified.
- The static CampusWay map treats “Main Entrance” as a starting point and
  includes a “confirmed” entrance label. That conflicts with the starter GIS
  (zero entrances). The real-data folder has three entrance points, but its
  own provenance calls them imagery-estimated. None is linked to the
  pedestrian graph.
- The current API is wired to `gis/` data, not `actual real data/`. Its
  local-metre manifest correctly reports GPS unavailable and unverified map
  data. The Expo app does not yet read the supplied real-coordinate files.

## 5. `actual real data/` inventory

No KML or KMZ files were present at audit time.

| File | Format / contents | Count and fields | Coordinate information |
|---|---|---|---|
| `campus_buildings.geojson` | GeoJSON FeatureCollection of building polygons. | 9 features. Properties: `building_id`, `name`, `contents`, `source`, `footprint_m2`. IDs/names: `BLK-A` Block A, `BLK-B` Block B, `BLK-C` Block C, `BLK-D` Block D, `BLK-E` Block E (Library), `BLK-F` Block F, `BLK-CAN` Canteen block (Studio 5), `BLK-CAN-PRT` Printing shop, `BLK-CAN-CNT` Canteen. | CRS84; GeoJSON x,y is longitude,latitude. Combined files span lon `-13.2397218..-13.2377614`, lat `8.4508111..8.4519758`. First building coordinate is `(-13.2382821, 8.4510292)`. |
| `campus_site_features.geojson` | GeoJSON FeatureCollection of boundary/area/entrance features. | 6 features. Properties: `feature_id`, `name`, `type`, `source`. IDs: `CAMPUS`, `PARKING`, `TOILET-1`, `ENT-1`, `ENT-2`, `ENT-3`. | Same CRS84 lon,lat ordering and Freetown-range coordinates. |
| `campus.gpkg` | GeoPackage with three geometry layers: `buildings`, `site_entrances`, `site_polygons`. | 9 buildings, 3 entrances, 3 site polygons (15 geometry features total). Building properties: `building_id`, `name`, `contents`, `source`, `footprint_m2`; entrance/site properties: `feature_id`, `name`, `type`, `source`. | All three layers declare EPSG:32628; extent approximately E `693791..694007`, N `934574..934703` metres. |
| `rooms.csv` | Room/building attribute list; no spatial geometry. | 36 rows; columns `room_id`, `building_id`, `room_name`, `floor`. IDs `R001..R036`; floor values are `ground`, `top`, or `unspecified`. | No coordinates or floor plans. These labels are not indoor routing geometry. |

The GeoJSON coordinate order and numeric ranges pass the requested Freetown
sanity check (longitude near `-13.2`, latitude near `8.4`). The GeoPackage
uses projected easting/northing, not longitude/latitude. Both data formats
currently describe their source as **“estimated from Google satellite
imagery (hand-digitised)”**; the files do not contain a Google My Maps export
record, survey accuracy, or a surveyed/verified status. Preserve that source
text and the requested Google My Maps provenance separately; do not call
these points field-surveyed.

The actual-data IDs use `BLK-*`, while the GIS baseline uses `BLD-*`.
The real data has one `BLK-C` and one `BLK-E`, while the GIS deliberately
keeps north/south C and east/west E structures separate. It also names
`BLK-F` and three canteen/printing features that do not directly correspond
to the labelled GIS IDs. These require name-and-position review and an
ambiguity report; no ID mapping is approved by this audit.

The control-point template in `gis/inventory/control_points_template.csv`
contains candidate local drawing points with empty latitude/longitude
columns. `gis/scripts/georeference_vectors.py` requires at least four paired
local-metre and WGS84 control points (eight or more recommended), then
reports scale, rotation, and residuals. The supplied real-data files are
not themselves a ready-to-run paired control-point table. A transform must
be based on explicit point correspondences and must report roof-versus-ground
corner uncertainty; it must not be presented as field verification.

## 6. Risks and open decisions

1. **Missing Version 1 mobile source:** the repository contains CampusWay as
   static web pages, not its claimed original React Native app. This audit
   proposes porting its design/content into the existing Expo app. If a
   separate original RN repository exists, provide its location before
   Phase 2 to include its components and navigation rather than infer them.
2. **Coordinate provenance:** current source fields describe imagery
   digitization, not on-site survey. The merge can preserve the user's
   `google_my_maps` provenance while keeping `verification_status =
   estimated_from_imagery`; no feature should become “verified” or
   “surveyed on site”.
3. **Control-point pairing:** feature coordinates alone are not automatically
   corresponding control points. The existing transform needs at least four
   paired source-image/local and real-world points. Do not fit or publish a
   transform until matches and roof/ground anchors are reviewed.
4. **Structure identity:** a single actual-data Block C/E cannot be assigned
   to one of the baseline's split C/E IDs by name alone. `BLK-F`,
   `BLK-CAN*`, and the baseline's unlabelled structures also need positional
   review. Preserve all originals and list unresolved matches.
5. **Entrances and routes:** the 3 actual-data entrances are estimated and
   unlinked; baseline graph has no entrance connections. They cannot enable
   reliable building routes yet. The real-data folder has no pedestrian
   network.
6. **Indoor inventory:** 36 room rows have names/building IDs/floor labels
   but no coordinates, corridors, stairs, lifts, entrances, or floor plans.
   Keep them searchable only with an explicit not-mapped state until plans
   and relationships are approved.
7. **Feature gaps in the native build:** no destination detail flow,
   registered-student sign-in, route voice/repeat/speed controls, or
   georeferenced map is complete. Current step-free fields are unknown;
   never claim an unknown path is accessible.
8. **Version 1 data and copy:** its marker/route arrays and some location
   names differ from the GIS and actual data. Preserve CampusWay's look and
   page structure, not its guessed coordinates, entrance assertion, or
   unrelated hardcoded locations.

## 7. Proposed merge plan (approval required before implementation)

### Phase 1 — data matching and reproducible pipeline

1. Keep `actual real data/` and the existing `gis/` source immutable; put
   generated outputs in a separate `derived/real-data/` tree.
2. Validate file formats, CRS declarations, coordinate order, and Freetown
   bounds. Preserve names/descriptions/source fields exactly and add the
   requested provenance fields without replacing original source text.
3. Match actual features to stable GIS IDs by both name and position. Write
   every definite match, ambiguous candidate, and unmatched feature to
   `DATA_MATCH_REPORT.md`; do not resolve repeated C/E or unlabelled
   buildings by assumption.
4. Populate a separate paired control-point CSV only from reviewed
   correspondences. Run the existing georeference script and report model,
   scale, rotation, every residual, RMSE, and max residual. Label outputs
   estimated; do not claim a field survey or enable production GPS based
   only on imagery-derived points.
5. Export the agreed merged GeoJSON and EPSG:32628 GeoPackage to the derived
   folder. Leave missing paths, entrances, indoor geometry, and checkpoints
   explicitly missing; include a field-survey TODO list.

### Phase 2 — app merge on `merge/real-data`

1. Preserve the existing CampusWay source and the current Expo/API/admin
   implementations; do not replace either version wholesale.
2. Use the CampusWay name, green visual design, four-page content hierarchy,
   directory language, and accessibility controls as the native UI baseline.
3. Keep React Native/Expo and its existing React Navigation structure,
   offline cache/event queue, locating engine, guest entry, and separate
   admin module. Route the app through a data-source interface that can
   consume the reviewed bundled GeoJSON now and a PostGIS-backed API later.
4. Integrate map/search/details/navigation only for features with real
   geometry and explicit provenance. Use visible estimated/unverified and
   not-mapped states; keep indoor schema ready but do not draw rooms/routes.
5. Complete voice route instructions/repeat, step-free preference handling,
   checkpoint status gating, and registered auth only against verified
   graph/checkpoint data and an approved identity provider.
6. Deliver `DATA_MATCH_REPORT.md`, run instructions, `CHANGELOG.md`, the
   remaining field-survey list, and a test report. Run data-pipeline checks,
   locating/API tests, mobile typecheck/bundle, admin checks, and device/QField
   checks as applicable. Report results and field-only limitations. Make
   small commits on `merge/real-data` only after this audit plan is approved.

**Phase 0 is complete.** No pipeline, app, or GIS files have been changed.
Implementation and branch creation are intentionally waiting for approval
of this audit and plan.
