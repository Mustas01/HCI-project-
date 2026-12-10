# Handover: open items and verification boundaries

## Field and source-data work

- **Control points:** survey campus control points and record the
  authoritative coordinate reference before configuring a
  local-to-WGS84 transform. Until then, GPS must remain unavailable.
- **Walking network:** physically survey all supplied edges and nodes,
  document geometry provenance and confidence, and approve only after
  review. The current seven nodes and six edges are unverified.
- **Entrances:** capture accessible building entrances and connect them
  to reviewed outdoor routes. No building currently has a verified
  entrance or route link.
- **Indoor plans:** obtain approved floor plans before digitizing floors,
  corridors, rooms, stairs, elevators, or indoor QR checkpoints.
- **Unlabelled buildings:** identify `BLD-U01..BLD-U07` from authoritative
  campus records; do not infer names from the image.
- **Legend issues:** resolve missing Lecture Room 5 and Reprography only
  against authoritative records.
- **Checkpoints:** physically install proposed QR IDs, validate placement
  and accessibility, then update installation and verification status.
- **Appendix B:** obtain institutional approval for privacy/consent
  controls and retention/deletion policy before collecting real user
  movement data.

## Institutional and deployment decisions

- Choose a production identity provider and configure the pluggable
  backend auth interface. Development headers are not production auth.
- Choose policy values for data retention and deletion; none are silently
  defaulted by this implementation.
- Set production CORS origins, database credentials, secret management,
  monitoring, backup, and database access controls.
- Confirm administrator roles, map approval authority, and the review
  process for source and imported features.

## Needs real-device/field verification

- Android/iOS sensor availability, permission prompts/denials, step
  counter resets, backgrounding, pause/resume, and process restart.
- Camera permission, QR decode behavior, low-light scans, and physical
  checkpoint installation.
- Native Android and iOS builds/runs. Android Expo prebuild configuration
  succeeded, but no native device build or runtime was performed; no iOS
  build was attempted.
- Map overlay alignment against surveyed image control points and actual
  campus features.
- Human-factors/accessibility evaluation with screen readers, large
  system text, reduced motion, colour filters, keyboard navigation, and
  physical walking tests.
