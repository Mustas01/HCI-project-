# Campus navigation: agent prompt and plan

Prepared for Chernor S Jalloh, Limkokwing University of Creative Technology, Sierra Leone. Data files this plan depends on: `campus-network.geojson`, `destinations.geojson`, `campus.gpkg`, `campus_buildings.geojson`, `campus_site_features.geojson`, `rooms.csv`.

## Part 1: Product audit

What I could verify: the Block A screenshot and the two data exports. What I could not verify: the app’s source code, its technology stack, its routing code and your member’s README (the two files attached earlier were identical copies of the technical specification). Everything about the code below is therefore an instruction to inspect, not a finding.

From the screenshot, the biggest shortcomings are:

1. **There is no real map.** The screen draws building outlines as a flat sketch with dashed straight lines from building centres. Those lines are not walking paths, so no turn-by-turn instruction can be derived from them.
2. **The destination is a map anchor, not an entrance.** The screen says so itself. Routing must end at a door.
3. **No start-from-my-location flow.** The screen asks the user to choose a demonstration start point instead of using GPS.
4. **The screen is an information page, not a navigation screen.** It shows disclaimers and source notes ahead of the one thing a student needs, which is how to get there.
5. **The settings button covers the header,** and the title row is crowded.

What is now solved: verified-in-the-office geometry for seven buildings plus the printing shop and canteen (hand-digitised from satellite imagery), room-to-building inventory (36 rooms), three campus gates, and a hand-drawn walking network of 26 drawn paths and 43 drawn doors, cleaned into a routable graph of about 836 m.

## Part 2: What is missing, in priority order

1. Real routing on the walkable network from the user’s GPS position to the nearest door of the chosen destination.
2. Live navigation: blue dot snapped to the route, next-turn instruction card, distance to turn, remaining distance and time, automatic re-routing.
3. Destination search over buildings and rooms with typo tolerance.
4. The screens in the reference design that do not exist yet: splash, home map, route options, next-turn alert, arrival, more/settings.
5. Step-free routing toggle.
6. Honest handling of poor GPS, no GPS, and unverified map data.
7. Clean-up of the hand-drawn network (listed in Part 4, section 3).
8. Later, not in this phase: step counting, QR checkpoints, accounts, admin dashboard (all in the technical specification).

## Part 3: Target experience

A student opens the link, taps Get Started, and sees the campus map with a search box. They type “lab 3”, pick Computer Lab 3 (Block C, top floor), see a route preview with distance and walking time, and tap Start. The map locks to their position and turns with their direction of travel. A dark card at the top says “Turn right in 50 m” with an arrow. A bottom panel shows minutes, metres and arrival time, with End and a voice toggle. If they walk off the route the app recalculates. At the door it shows “You’ve arrived at Block C” and a line saying which floor and room to find.

The design follows the eight-screen reference: dark instruction card, blue route line, large touch targets, white bottom sheets, a green arrival screen. Colours and layout come from that image. Photos, the student name in settings and “UniHub” in the reference are placeholders, not requirements.

## Part 4: Coding agent prompt (copy everything below this heading into the agent)

### 1. Role and objective

You are a senior engineer working on an existing Limkokwing University of Creative Technology (Freetown, Sierra Leone) campus wayfinding app. Your job is to turn it into a working, Google-Maps-style walking navigation experience for students and visitors, using the real campus data supplied with this prompt. Do not write decorative mockups. Implement real, tested functionality.

### 2. First, inspect before changing anything

Before writing code, read the repository and report back briefly: technology stack and versions, how screens and navigation are organised, the map library and how the current Block A details screen draws its map, how location permission and GPS are currently handled, where the current dashed demonstration connectors come from, existing data files, and existing tests. Keep the existing stack, components and styling system unless you can show a concrete technical reason not to. If the app is a web app, treat it as mobile-first and installable from a link. If it is React Native, apply the same behaviour with native location and compass APIs. Do not replace working code without cause. If you cannot determine the stack or which of the two is the deliverable, say so and ask before building.

### 3. Data you must use (do not invent data)

Files supplied, all WGS84 longitude/latitude (EPSG:4326):

- `campus_buildings.geojson`: 9 polygons. IDs: BLK-A, BLK-B, BLK-C, BLK-D, BLK-E (library), BLK-F, BLK-CAN (canteen block with Studio 5), BLK-CAN-PRT (printing shop), BLK-CAN-CNT (canteen). Hand-digitised from satellite imagery. Not surveyed.
- `campus_site_features.geojson`: campus boundary, parking lot, one toilet, and gates ENT-1, ENT-2, ENT-3.
- `campus-network.geojson`: the routing network. LineString features have `type` (footpath, ramp, stairs, connector), `accessible` (false only for stairs), `length_m`, `under_roof_building`, `inside_building_m`, `island`, `verified` (all false) and `source`. Point features have `kind` of `door` (with `building_id`, `network`, `merged_duplicates`) or `gate`. 47 line features, 34 doors, 3 gates.
- `destinations.geojson`: 9 buildings and 36 rooms. Each has `building_id`, `room_code`, `floor`, `door_ids` and a `search` string. Its point geometry is a display point only; never route to it.
- `rooms.csv`: the same 36 rooms.

Known facts about the data. The app must handle them, and must not hide them.

- The network is hand-drawn over a plan of the building outlines, with no satellite underlay and no GPS survey. Treat it as unverified. Every route must be presented as an estimate, and the app must contain a short “Map data is estimated and not yet field-verified” notice in Settings / About (not as a banner on every screen).
- Remove the straight-line demonstration connectors and the “production routing is disabled” gating. Replace them with routing on `campus-network.geojson`. Keep the disclaimer in Settings only.
- 21 `connector` features were generated automatically to join doors and gate ENT-3 to the nearest path (0.6 to 4 m each). Treat them as ordinary walkable edges but keep the flag so they can be reviewed.
- 4 features are islands, disconnected from the main network: P008 (a 37 m line inside Block F), P013 and P019 (short ramps), P021 (short stairs). Exclude islands from routing and list them in the startup validation report.
- Door D038 (printing shop, north side) is not connected, because the nearest path is 6.3 m away through the building. Doors of that building are otherwise reachable through D036. The startup validation must flag D038 and the app must route to the building’s other doors.
- Door D031 (Block A) sits on a stairs edge. It is reachable only by stairs, so it must be excluded when step-free routing is on.
- Nine paths run partly inside building outlines (for example P014 for 57 m through Block A). The most likely reason is covered verandas and corridors under the roof outline, because the outlines are roof edges. Do not delete them. Keep `under_roof_building` and optionally style these edges differently (dashed). Do not describe them as indoor navigation.
- Some hand-drawn lines contain small scribbles and a retraced section (P001 near longitude -13.2387, latitude 8.4512; P002; the end of P005). The graph builder must tolerate overlapping and duplicate edges and drop loops shorter than 3 m.
- Nine duplicate door taps were merged into their first door (mostly Block C). Block C now has 5 doors.
- Floors are known only for some rooms. Show floor text when it is known, and nothing when it is `unspecified`. Never invent a floor.

Regression values from my own test run (use them as tests, with a 3% tolerance): the routable network is about 836 m long; from the gate ENT-1 the farthest doors are D042 (canteen) at about 268 m, D040 at 254 m, D041 at 249 m, D032 (Block A) at 236 m and D039 (canteen block) at 231 m; every door except D038 is reachable from all three gates; every door except D031 and D038 is reachable step-free.

### 4. Routing engine

1. Load `campus-network.geojson` at startup. Keep only LineStrings that are not islands. Build an undirected graph. Merge vertices within 0.5 m. Cache the built graph.
2. Use A\* (Dijkstra is acceptable and must agree with it in tests). Edge cost is length in metres. A stairs edge costs length times 2.5 as a comfort penalty. Walking speed for time estimates is 1.3 m/s, shown as a rounded minute figure.
3. Step-free toggle: exclude every edge with `accessible: false`. If a destination has no step-free route, say so plainly and offer the normal route.
4. Start point: project the user’s GPS position onto the nearest edge. If the nearest edge is more than 25 m away, the user is off campus or GPS is poor; show the “not on campus” state instead of drawing a straight line.
5. End point: for a building or room, run the route to every door in `door_ids` and pick the cheapest. Never route to the building centroid.
6. Route options screen: offer only options that differ. “Fastest” (with stairs penalty), and “Step-free” if different. Hide “Shortest distance” when it equals Fastest. Do not show options that produce the same line.
7. Turn instructions: compute from edge bearings. Merge near-collinear segments. Classify the change in bearing as straight (under 20 degrees), slight (20 to 60), turn (60 to 120), sharp (over 120). Produce “Head straight 120 m”, “Turn right in 50 m”, “Take the stairs”, “Take the ramp”, “Your destination is on the left”. Ignore tiny zig-zags from hand-drawn vertices by simplifying each path (tolerance about 1 m) before computing turns.

### 5. Live navigation behaviour

- Use `watchPosition` (web) or the native equivalent with high accuracy. Ignore fixes with accuracy worse than 40 m for turn decisions, and show the “GPS signal weak” state after 10 s without a usable fix.
- Keep four things separate in code and in the UI: GPS position, compass heading, direction of travel, and route geometry. Map-up rotation uses direction of travel when speed is above about 0.8 m/s and accuracy is under 20 m, and compass heading otherwise, smoothed over a few samples. On iOS web, request motion/orientation permission from a user tap and fall back to north-up if it is denied. Never claim the compass proves the direction of walking.
- Blue dot: show the raw position as a dot with an accuracy circle, and the route-snapped position for progress. If they differ by more than 15 m, trust the raw position and consider the user off route.
- Advance the active instruction when the user passes the turn point (within about 8 m, or the snapped distance along the route passes it). Announce at 50 m, 20 m and at the turn.
- Off route: if the distance from the route exceeds max(15 m, 2 times the GPS accuracy) for 3 consecutive fixes, recalculate from the new snapped position. Show “Rerouting” while doing it. If recalculation fails, keep the old route and show the interruption state.
- Arrival: within 15 m of the target door (or accuracy-aware), show the arrival screen with the destination name, building, and floor if known, and the line “Indoor directions are not available yet.” Do not claim the user reached a specific room.
- Voice: use the speech API available on the platform. Toggle in the top-right of the navigation screen; off by default if the device is muted.
- No GPS fallback: offer “Start from a gate or building door” with a picker, so the app is still usable indoors or when permission is denied.
- Do not store or send the user’s location. Keep it in memory for the session only.

### 6. Screens (follow the supplied 8-screen reference image for look and layout)

For every screen implement loading, empty and error states, 44 px minimum touch targets, and layouts that work from 360 px wide up. Use text sizes of at least 16 px for instructions.

1. **Splash / onboarding.** Campus image or colour block, logo, “Find your way. On campus.”, a Get Started button. Ask for location permission after the first tap with one plain sentence of why, not on load.
2. **Home map.** Full-screen map, search pill at the top, my-location button and layers button on the right, a bottom card “Where do you want to go?” with example text. Show buildings by name.
3. **Destination search.** Fuzzy search over `destinations.geojson` `search` strings (room name, room code, block name, department, keyword). Typo tolerant. Results show name, block, floor if known, and walking distance and time from the user’s snapped position. Empty state: “No match. Try a block letter or room name.”
4. **Destination details.** Name, block, floor, contents of the block, door count, a Directions button, a Step-free toggle. Keep it short and put the directions button above the fold.
5. **Route preview.** Map with the whole route, start and end markers, distance, minutes, and the Fastest / Step-free option list from section 4. Start button.
6. **Active navigation.** Top: dark instruction card with arrow, text and distance. Middle: map following the user, route line in blue with the completed part greyed out, a large arrow marker for the user, recenter and compass buttons, voice toggle. Bottom: minutes, metres and arrival time with End. The next action is the largest thing on screen.
7. **Next-turn alert state.** Same screen; the card changes to the next manoeuvre as the user gets within about 50 m, with a short haptic where supported.
8. **Arrival.** Green screen, tick, “You’ve arrived”, destination name, floor line if known, a Done button.
9. **Interruption / GPS unavailable.** Banner on the navigation screen with a plain message and one action: retry, pick a start point, or end navigation.
10. **More / Settings.** Dark mode, map settings, step-free default, units, voice, About (version and the map data notice), Report an issue (opens a pre-filled message with the route and destination, no coordinates unless the user adds them), Help.

Map rendering: draw from the supplied GeoJSON only (buildings, site features, route, user). Do not depend on a paid or external tile service for core function. An external basemap can be added later behind a setting. The reference shows 3D buildings; extruded buildings with a single illustrative height are optional and must not delay the work.

### 7. Performance and accessibility

- First map paint under 2 seconds on a mid-range Android phone on a slow LTE connection. The whole dataset is under 100 KB, so bundle it and cache it for offline use.
- Routing must complete in under 50 ms on a mid-range phone. Cache the graph.
- Contrast: instruction card and bottom panel must meet WCAG AA in sunlight-style high contrast. Support dynamic text size. Give the arrow, buttons and map controls accessible labels. Respect reduced motion.
- Do not use colour alone to show the route versus the completed part.

### 8. Error handling and edge cases

Cover: permission denied, permission granted later, GPS timeout, user outside campus, user inside a building footprint, user standing on no edge within 25 m, destination with no reachable door, destination whose only door is stairs-only while step-free is on, two doors tied on distance, sensor missing, compass jitter when stationary, app backgrounded and resumed mid-navigation, device offline, data file fails validation, user ends navigation, user taps a different destination during navigation.

### 9. Startup validation report

On load, build the graph and log a validation report: number of islands, unreachable doors, doors more than 7 m from the network, and any destination whose `door_ids` are all unreachable. Show nothing to students, but expose it in a developer panel or console and make a test fail if a new data file introduces a worse result than the numbers above.

### 10. Testing

- Unit tests for graph building, A\*, step-free routing, turn classification and the distance and time formulas.
- The regression values listed in section 3.
- A route test for every door from ENT-1 that asserts a route exists, except D038 (expected unreachable) and, step-free, D031.
- A simulated-walk tool: a dev-only screen that replays a recorded or generated sequence of positions along a route with about 5 to 10 m random noise, so you can test turn advance, off-route recalculation and arrival without walking. Use it to test the full journey.
- Component tests for the search, the route preview and the navigation card states.
- A manual device checklist on a real Android phone and a real iPhone: permission flow, heading rotation, voice, battery drain over a 10-minute walk, behaviour in direct sunlight.

### 11. Working rules

Work in small, tested stages. Do not add dependencies unless a stage cannot be done without them, and justify each one. Preserve existing functionality. Never fabricate coordinates, paths, floors or room positions. Never describe a route as accurate or verified; use “estimated”. After each stage report what is done, what is outstanding, and what you could not test. At the end, list technical limits honestly.

### 12. Acceptance criteria

1. Searching “Library”, “lab 3”, “studio 5” and a misspelling like “canten” each finds the right destination.
2. From a simulated start at each gate, a route to every destination renders along the network, never as a straight line through buildings from a centroid.
3. During a simulated walk the instruction and distance update, the arrow turns, and the active step advances at each turn.
4. Walking 25 m off route triggers a recalculation within about 5 seconds.
5. The arrival screen appears within 15 m of the door and never claims room-level accuracy.
6. Step-free mode excludes all stairs and says so when no step-free route exists.
7. Poor GPS, denied permission and off-campus states each show a clear message and a next action.
8. All regression tests pass, and the app runs offline after the first load.

## Part 5: Implementation priorities

**Phase 1: Foundation (no dependencies).** Inspect the repo and report. Load the data, build the graph, add the validation report and the unit tests. Done when the regression values pass.

**Phase 2: Routing and map (needs Phase 1).** Map layers from the GeoJSON, destination search, route preview, turn instruction generation, step-free option. Done when acceptance criteria 1, 2 and 6 pass.

**Phase 3: Live navigation (needs Phase 2).** GPS watching, snapping, heading logic, instruction advance, rerouting, arrival, simulated-walk tool. Done when criteria 3, 4 and 5 pass in simulation.

**Phase 4: Polish and states (needs Phase 3).** Splash, settings, dark mode, voice, interruption states, accessibility, offline cache. Done when criterion 7 and 8 pass and the device checklist is completed.

**Phase 5: Field check (needs Phase 4, done by you).** Walk the main routes with a phone. Fix the network where it is wrong and re-export. Only after this should the “estimated” wording be softened.

## Open items before you send this to the agent

1. Which stack is the real deliverable: the web app in your screenshot, or the React Native app in the technical specification?
2. Your member’s README, which I did not receive.
3. Which gate is the main entrance, so the preview can default to it when GPS is unavailable.
4. Whether the nine paths that run inside building outlines are covered verandas and corridors (I assumed so), and whether the print shop has another door nearer a path (D038).
5. The scribbles in P001 and P002 and the long return line at the end of P005: re-draw them in the sketcher, or tell me to remove them.
