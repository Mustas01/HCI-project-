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
