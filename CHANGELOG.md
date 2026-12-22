# Changelog

## 2026-12-10 - Phase 1 preflight

- **CampusWay baseline:** no web source, design token, screen, or hardcoded
  location was changed.
- **Expo/native app:** no app code, navigation, or accessibility behavior was
  changed.
- **GIS/data:** compared the real GeoPackage with its GeoJSON cross-checks,
  validated CRS and coordinate bounds, and documented candidate ID matches.
  No source GIS file was modified and no derived map was written.
- **Blocker:** the best-case local-drawing-to-real-coordinate diagnostic fit
  has scale 1.232676 (+23.3%), rotation -44.613 degrees, RMSE 5.862 m, and
  maximum residual 9.484 m. This exceeds the approved guardrail, so the app
  merge did not proceed.

## 2026-12-10 - Estimated control-point georeferencing check

- **GIS/data:** ran `gis/scripts/georeference_vectors.py` with eight
  imagery-derived Block B and Block D roof-corner candidates. The output
  reports scale 1.18668 (+18.7%), rotation -44.583 degrees, RMSE 5.53 m, and
  maximum residual 9.79 m; both approved thresholds fail.
- **Safety:** script outputs were isolated under `/tmp` and rejected. No
  source GIS, derived project data, or app files were changed. Updated
  `DATA_MATCH_REPORT.md` with the controls, per-point residuals, limitations,
  and stop decision.
- **Status:** Phase 1 georeferencing and dependent Phase 2 app integration
  remain blocked pending improved control geometry or drawing corrections.

## 2026-12-10 - Independent shape audit and multifeature refit

- **GIS/data:** compared Block B and D side lengths without corner labels,
  checked long-edge bearings, and evaluated the south-east mass, parking,
  duplicated Block C/E candidates, and roof-versus-ground uncertainty.
- **Refit:** the 16-point four-feature diagnostic had RMSE 18.23 m and max
  residual 36.48 m. Removing all 10 points over 5 m left only two candidate
  features; that fit's scale (1.28923) is 17.0% from the independent
  B-to-D center-distance ratio (1.1020).
- **Decision:** no transform or derived GIS was used. The C/E identity
  conflicts, scale variation, absent volleyball geometry, and unsupported
  parking/large-building corner matches are documented in
  `DATA_MATCH_REPORT.md`; Phase 2 remains blocked.

## 2026-12-22 - Real-data-only app integration

- **Decision:** stop using the local drawing for positions and do not run the
  drawing georeference script again. The supplied GeoPackage (EPSG:32628),
  cross-checked against GeoJSON, is converted directly to EPSG:4326 with
  imagery-estimated provenance. Drawing inventory data is used for labels and
  legend text only.
- **Shared data:** added the reproducible `@lku/campus-data` package with
  generated GeoJSON, preserved source attributes, alias table, text-only
  rooms and legend entries, and a Metro-compatible bundle consumed by the
  Expo app. CampusWay will use this same package rather than a separate
  location list.
- **Routing:** replaced the drawing graph with 13 anchors derived from real
  building/site/entrance geometry and 24 straight-line proposed connectors.
  Every connector is unverified and demo-only; production routing and GPS
  remain disabled. Demo checkpoints are proposed and uninstalled.
- **Expo:** started porting CampusWay’s green tokens, local map/search/details,
  demonstration directions and voice repeat, persisted accessibility settings,
  guest/student-demo entry, QR demo resolution, and opt-in pedometer display.
- **Verified locally:** package linking, mobile TypeScript, campus-data unit
  tests, Expo web startup, guest entry, real-data map, search, destination
  details, demo route/directions, high contrast, manual demo QR resolution,
  and demo step-state separation.
- **Not yet verified on a physical device:** native camera QR scanning,
  iOS/Android pedometer permission and updates, and audible Expo Speech
  playback. Install/linking, lint availability, and other native/device checks
  remain limited until a physical run is performed.
  startup, browser/device walkthrough, camera scanning, voice playback, and
  physical step sensing. These are not claimed complete.
