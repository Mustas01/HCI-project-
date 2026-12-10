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
