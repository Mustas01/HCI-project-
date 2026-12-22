# Remaining field-survey and map-verification tasks

## Required before production use

- [ ] Do not georeference the local drawing. Its positions are not metrically
  reliable and are excluded from app geometry. Use field-surveyed real-world
  positions directly; configure GPS only after a separately reviewed
  transformation/positioning strategy exists.
- [ ] Record roof-edge versus ground-footprint offsets during on-site survey.
  Existing real-data polygons trace imagery-visible outlines and remain
  `estimated_from_imagery`.
- [ ] Walk and survey every accessible outdoor route. The demo graph is
  derived from real-data anchors and straight-line proposed connectors; it is
  not the seven-node/six-edge drawing prototype or a verified pedestrian
  network.

## Feature identity and site data

- [ ] Resolve whether real `BLK-C` matches `BLD-C-N` or `BLD-C-S`; keep both
  GIS structures separate.
- [ ] Resolve whether real `BLK-E` matches `BLD-E-NE` or `BLD-E-W`; keep both
  GIS structures separate.
- [ ] Identify real `BLK-F`, `BLK-CAN`, `BLK-CAN-PRT`, and `BLK-CAN-CNT`
  against the GIS buildings, facilities, and unlabelled structures. Do not
  assign `BLD-U01..BLD-U07` from proximity alone.
- [ ] Identify all seven GIS unlabelled structures with an on-site or
  authoritative plan review.
- [ ] Verify the three imagery-estimated real entrances on site, including
  which building/gate they belong to. Record entrance type and exact point.
- [ ] Walk and survey every accessible outdoor route before adding edges.
  The existing graph remains 7 nodes / 6 unverified edges. Missing coverage
  includes paths around Blocks D/E, the north buildings, parking lot and
  court; the front sidewalk's connection beyond N04/N05; the uncertain
  garden-link/plaza paths PATH-005/PATH-006; and the unclear tan paving south
  of BLD-U06.
- [ ] Survey safe pedestrian connections from the three supplied entrance
  points to real paths and buildings. Do not treat demo connector distances
  as walking distances. Production routing must exclude every proposed edge.
- [ ] Check the campus boundary and both parking areas against the ground.
  Resolve the distinction between the south-west paved parking lot and the
  numeral-6 west field without changing the source legend by assumption.

## Indoor, accessibility, and checkpoints

- [ ] Obtain approved floor plans or conduct an indoor survey for all 36 room
  records: room footprints, floors, corridors, door positions, stairs, lifts,
  ramps, and indoor network nodes/edges.
- [ ] Confirm the supplied floor labels (`ground`, `top`, `unspecified`) and
  parent-building IDs. Until then, all rooms remain searchable text only and
  not mapped/routable.
- [ ] Survey path surface, width, slope, steps, ramps, kerbs, restrictions,
  lighting, and step-free status. Unknown values must remain unknown.
- [ ] Select and install QR checkpoints on site, link each to a verified
  network node, and record installation/verification evidence. Demo QR IDs
  are proposed and not installed; legacy checkpoint IDs remain unlinked until
  their actual positions are surveyed.
- [ ] Resolve the source-map discrepancies without guessing: missing Lecture
  Room 5, Reprography not found, the seven unlabelled buildings, and the
  ambiguous library/registry legend labels.
- [ ] Open and review `gis/qgis/limkokwing-campus.qgz` in QGIS; it has not
  been verified in QGIS.

## Provenance

The supplied source files describe their coordinates as
`estimated from Google satellite imagery (hand-digitised)`. Keep that source
text and the requested `geometry_source = google_my_maps` provenance separate.
Do not label any feature surveyed or verified until the corresponding field
work is completed and recorded.
