# AGENTS.md: Limkokwing Smart Campus, verified 3D navigation build

Read this whole file before doing anything. It overrides your usual habits. The goal is a finished, working app, built once, with every claim backed by evidence.

Where to put it: save it in the repository root as `AGENTS.md`, and also copy it to `.github/copilot-instructions.md`. If your tool ignores both files, paste it at the start of the chat and tell the agent to follow it for every message.

---

## Revision 2: read this first (the renderer changes)

The first build used MapLibre. The screenshot of the "Campus home" screen shows it does not match the target (`campus-app-ui-concept.png`):

- The map is a small, flat card inside a scrolling page, not a full-screen 3D map.
- Every door and gate is drawn as an orange dot, so they pile up into a smear.
- Developer statistics ("9 building footprints, 43 mapped network sections, 37 doors and gates") are shown to students.
- The page looks like a dashboard, with a header, cards and stacked buttons. The target is map-first: a full-screen map with a search pill on top and one bottom card, as in the concept image.

A map library that only draws extruded polygons cannot produce the target look: trees, soft shading, painted footpaths, a large arrow, haze toward the horizon and a camera that follows the user. So:

1. **The renderer is now react-three-fiber (three.js)**, described in section 3. It renders the same bundled campus data in real 3D on web and, through its native build, on iPhone and Android.
2. **Reopen Gates 1, 2 and 3** (3D proof, layers, camera presets) and the **home screen of Gate 4**. Redo them with the new renderer and new proof.
3. **Keep** everything that is not drawing: the routing engine, the data and validation, search, step-free logic, settings storage, the simulated-walk tool, and all tests (10 routing tests and any added since).
4. **Remove the MapLibre packages and code once the new renderer replaces them.** There must be one renderer in the repo, not two. Show `npm ls` proving it.
5. Fix every problem listed in section 8b.

---

## 0. What you are building

A mobile-first campus walking-navigation app for Limkokwing University of Creative Technology, Freetown, Sierra Leone, with a live-tracking 3D map. The UI is rebuilt from the attached 8-screen reference image and the attached `campus-app-ui-concept.png`. The routing, search, validation and tests already exist and must be kept.

Work on branch `ui/rebuild-3d`, created from `merge/real-data`. Never touch or merge `main`.

---

## 1. Rules that cannot be broken

1. **Never guess an API.** Before you call any function from a library, confirm it exists in the installed version by reading its type definitions or source in `node_modules` (for example `grep -rn "FillExtrusion" node_modules/<package>`) or the official documentation for that exact version. If you cannot confirm it, say so and stop. Do not write code from memory and hope it compiles.
2. **Never claim something works unless you ran it.** "Should work", "likely works" and "implemented" are not results. A result is a command you ran, its real output, or a screenshot you captured. Paste the evidence.
3. **Never fake a feature.** No placeholder buildings, no hard-coded routes, no mock coordinates, no static image standing in for the 3D map, no `TODO` left in a finished feature, no empty handlers.
4. **Never silently downgrade.** If 3D cannot run, do not switch to a flat 2D map and report success. Report `BLOCKED: 3D not working`, with the exact error, and stop at that gate.
5. **Never invent data.** Use only the supplied files (section 5). Do not make up coordinates, room positions, floors, building heights or paths. If something is missing, list it as an open item.
6. **Never rewrite what already works.** (Exception: the MapLibre renderer and the home screen are replaced by Revision 2.) Do not change the routing engine, the data loaders, the validation, the search logic, the GPS and gate-fallback logic or the existing tests, except for a minimal change you can justify and cover with a test.
7. **Never move on with a failing gate.** Finish each gate in section 4 and show its proof before starting the next one.
8. **Never add a dependency without checking it.** Run `npm view <package> version peerDependencies` first. Say what you chose and why. Pin the version. Prefer the smallest set of dependencies.
9. **Never claim device results.** Do not say anything was tested on a real iPhone or Android phone unless you actually ran it on one. Say `NOT VERIFIED ON DEVICE`.
10. **Stop and ask** when two reasonable readings of the task would lead to different results, rather than picking one silently.

---

## 1b. The QR code is a link, not a scanner

The QR code only holds the app's public web address. A person points their normal phone camera at it, taps the link, and the app opens in their browser at the splash or home screen. **The app never scans anything.**

**Remove everything about scanning inside the app:**

- Any QR or barcode scanner screen, button, route or tab.
- Camera permission code and settings (web `getUserMedia`, Expo camera or barcode-scanner permissions in the app config, Android `CAMERA`, iOS `NSCameraUsageDescription`).
- Any scanning dependency that nothing else uses.

Prove it: run a search for `camera`, `scanner`, `barcode`, `qr`, `getUserMedia` and `NSCameraUsageDescription` over the source and config, list every match, remove or justify each one, then run `npm ls` and show the scanning dependencies are gone.

**Add the QR code as a build-time asset:**

1. One config value, `PUBLIC_APP_URL`, holds the live address. Do not hard-code it in screens. If you do not know the address, ask the human. Never invent one.
2. A script (for example `npm run qr`) generates `qr/campus-app-qr.svg` and `qr/campus-app-qr.png` from that value. Choose a well-known QR generation library, check it with `npm view <package> version`, pin it as a dev dependency, and name it in your report.
3. Print-safe settings: error correction level Q or H, a quiet zone of at least 4 modules, black on white, PNG at least 1024 px wide, SVG for print. No logo in the middle unless error correction is H and the decode test below passes.
4. A test decodes the generated PNG with a separate QR-reading library and asserts that the decoded text equals `PUBLIC_APP_URL`. Paste the output.

**Rules for the address itself:**

- It must be **HTTPS**. Browsers only allow location and motion sensors on secure pages, so over plain HTTP navigation would not work.
- It must be **stable**. A printed QR code cannot be changed. Prefer a custom domain or a permanent short address, and use a redirect if the host changes.
- It must open the splash or home screen with no login.
- An optional `?src=qr` parameter may be used to count visits. The app must ignore it, collect no personal data and set no cookies because of it.
- Optional: a "Share this app" row in More that shows the same QR image so one student can show it to another. It displays a picture. It never opens the camera.

**Evidence needed:** the decoded text from the test; a Playwright screenshot at 390 by 844 of `PUBLIC_APP_URL` showing the splash screen; and a note on whether the location permission prompt appeared. A scan with a real iPhone Camera and a real Android Camera is `NOT VERIFIED` until a human does it.

---

## 1c. Git: identity, small commits, frequent pushes

**Identity.** Every commit must be authored and committed as:

- Name: `tecxboy`
- Email: `koromamohamdlamin728@gmail.com`

Set it for this repository only (never `--global`), then prove it:

```
git config user.name "tecxboy"
git config user.email "koromamohamdlamin728@gmail.com"
git config --get user.name && git config --get user.email
git log -1 --format='author: %an <%ae> | committer: %cn <%ce>'
```

Both the author and the committer must show that name and email on every commit. Do not add `Co-authored-by` lines, "generated by" notes or any other trailer that names a tool or another person. Do not change the git identity of anyone else.

**Existing commits.** Run `git log --format='%h %an <%ae> | %cn <%ce> | %s' ui/rebuild-3d -15` and show the output. If any commit on `ui/rebuild-3d` has a different name or email, report it and ask the human before changing anything. Never rewrite history on `main`. Never force-push without explicit permission. If a rewrite is approved, use `git push --force-with-lease` on `ui/rebuild-3d` only.

**Little by little.**

1. One logical change per commit. A commit should be small enough to explain in one line. A typical commit changes a few files and well under 200 lines. Split larger work.
2. Stage deliberately: `git add <file>` or `git add -p`. Do not use `git add -A` or `git add .`. Check `git status` and `git diff --staged` before each commit.
3. Every commit must leave the project working: the type check and the tests pass. Run them before committing. Put a test in the same commit as the code it covers.
4. **Push after every commit** (`git push origin ui/rebuild-3d`). Do not let more than one unpushed commit build up. Do not force-push.
5. Never commit `node_modules`, build output, `.env` files, keys, tokens or personal data. Check `.gitignore` first. Keep proof screenshots in `docs/proof/` and keep each image small.
6. Messages use `type(scope): short summary`, in the present tense, under 72 characters. Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`. Examples: `feat(map): add extruded building layer`, `fix(camera): clamp navigation pitch`, `test(route): cover D042 walk`, `chore(deps): remove expo-camera`.
7. The work already in the tree that is uncommitted must be split into small logical commits (for example: projection code, building meshes, path ribbons, trees, route ribbon, camera presets, each with its tests), not saved as one large commit.
8. After each gate, show `git log --oneline -10` and `git status`. The working tree should be clean at the end of a gate.

---

## 2. Gate 0: inspect and report (no code changes)

Run these commands and paste what they print. Do not summarise from memory.

```
git status && git branch --show-current && git log --oneline -5
cat package.json            # also each workspace package.json (mobile app, web, shared)
node -v && npm -v
ls -la && ls -R src app 2>/dev/null | head -150
npm ls --depth=0
```

Then answer these in a short table, with the file path that proves each answer:

| Question                                                             | Answer | Proof (file or command) |
| -------------------------------------------------------------------- | ------ | ----------------------- |
| App framework and version (Expo, React Native, Next.js, Vite, other) |        |                         |
| Targets (iOS, Android, web)                                          |        |                         |
| Map library today and version                                        |        |                         |
| Does it support pitch, bearing and extruded polygons?                |        |                         |
| Where are the current screens?                                       |        |                         |
| Where are the routing engine and its tests?                          |        |                         |
| Which command runs type checks and tests?                            |        |                         |

Do not continue until the table is complete and the working tree is clean.

---

## 3. Gate 1: the 3D renderer is react-three-fiber. Prove it before building screens

**Decision.** For one small campus with a custom look (extruded buildings, trees, painted paths, route ribbon, large user arrow, haze, a follow camera), the best-fitting React 3D stack is **three.js with `@react-three/fiber`** (the React renderer for three.js), with `@react-three/drei` for helpers. Map libraries such as MapLibre are built for world-scale tiled maps. They remain a possible later add-on for a satellite basemap, but they do not draw the target look. Do not use Mapbox (needs a token), Google Maps (needs a key), Cesium (heavy) or Babylon (a different ecosystem). Do not switch libraries again without telling the human why.

**Before you install anything, verify (paste the output):**

```
npm view three version
npm view @react-three/fiber version peerDependencies
npm view @react-three/drei version peerDependencies
npm view expo-gl version peerDependencies
```

Then check that the versions fit this project's React, React Native and Expo versions. Read the `@react-three/fiber` documentation for the installed version, especially its React Native / Expo section. Pin exact versions. If any peer dependency conflicts, report it and stop. Do not use `--force` or `--legacy-peer-deps` to hide a conflict.

**Packages (confirm each exists and is compatible first):** `three`, `@react-three/fiber`, `@react-three/drei` (web), and for native `expo-gl` with `@react-three/fiber/native`. Native needs a development build, not Expo Go. Native does not support every drei helper. Read the docs and test each helper you use on the platform you use it on.

**Coordinates.** Convert every longitude and latitude to local metres around the campus centre using a simple local projection (x = east, y = up, z = minus north in three.js). Over 300 m this is accurate to centimetres. Prove it with a test: the Library door route must still measure about 122 m (3% tolerance) and the distance between two known doors must match the UTM distance from the data. Check the orientation against `campus-app-ui-concept.png`: Block A is the largest building, the Library is the small building at the far end of the long block group, and north must not be flipped. A mirrored or upside-down campus is the most common mistake. Look for it.

**Scene (all drawn from the supplied data, nothing hand-typed):**

- Ground: a large plane in the pale ground colour; the campus boundary polygon in the grass tint; the parking polygon in paved grey.
- Footpaths: flat ribbons about 1.7 m wide in white with a slightly wider pale grey ribbon beneath, a few centimetres above the ground. Stairs dashed or marked.
- Buildings: extrude each footprint upward by `height_m` (8 for BLK-A, BLK-B, BLK-C; 4 for the others), with light grey walls and near-white roofs, so walls and roofs read differently. The destination building takes a blue tint while a route is active.
- Trees: about 30 low-poly spheres (or sphere on trunk) placed from a fixed seed, never random per load, kept away from buildings and paths. Use `InstancedMesh`.
- Route: a blue ribbon with a white outline, hovering 0.4 m above the ground, with the walked part grey. White chevrons along the remaining route are optional.
- User: a large 3D blue arrow (cone or chevron mesh with a white edge) and a pale blue accuracy disc.
- Destination: a red pin (a teardrop mesh or a sprite that always faces the camera) at the door.
- Gates: small markers shown only on the gate-picker screen, never as a dot cloud on the home map.
- Labels: building names ("Block A", "Library") as overlay text positioned by projecting each building's roof centre to the screen each frame. On web, `Html` from drei may be used. On native, use React Native views. Hide labels that overlap.
- Light and haze: one hemisphere light plus one soft directional light, scene fog or a gradient in the haze colour (`#F5F7FA`) toward the horizon. Shadows only if the frame rate holds. Lite mode turns them off.

**Camera.** A perspective camera, field of view about 45 to 50 degrees. Pitch is measured from straight down.

- Home: pitch 50, aligned to the campus long axis, framed to the campus with padding.
- Route preview: pitch 45 to 48, framed to the route.
- Navigation: pitch 55, heading follows the direction of travel, the user arrow sits about 68% down the screen.
- Distance: choose the camera distance R from the target so the scale is right: `px_per_metre = viewport_height / (2 * R * tan(fov / 2))`. Aim for about 5.5 px per metre in navigation, 3 in home. Set `near` and `far` so nothing clips.
- Smooth the follow camera (damped position and heading, about 0.3 to 0.6 s). Detaching on touch and the Recenter pill work as in the UI spec. 2D toggle sets pitch 0.

**Performance.** `frameloop="demand"` when nothing moves, always-on only during navigation. Limit the pixel ratio to 2. Merge or instance static geometry. Frame budget: 30 fps or better on a mid-range phone. If the frame rate drops below 24 for 5 seconds, switch to Lite mode automatically (no shadows, no trees, lower pixel ratio).

### Gate 1 proof (do this before any real screen)

A throwaway `Proof3D` route that loads the supplied data and renders the buildings extruded with different heights. Show `docs/proof/gate1-3d.png` at 390 by 844, pitch 55, where taller and shorter buildings are visibly different, walls are visible, and the layout is not mirrored. Show the printed `npm ls` for the 3D packages. If you cannot capture WebGL in headless Chromium, check the Playwright documentation for software WebGL flags and test `canvas.getContext('webgl2')` first. If you still cannot, say `NOT VERIFIED` and give the human exact steps.

### Gate 3b: look match (new, required)

Take screenshots of the Home, Route preview, Navigation and Arrival screens at 390 by 844 and place each next to the matching phone in `campus-app-ui-concept.png`. Fill in this checklist from the screenshots, yes or no for each, and fix any "no" before moving on:

1. The map fills the whole screen behind the overlays, with no card frame around it.
2. Buildings are extruded with visible walls, and Blocks A, B, C are taller than the others.
3. Footpaths are white on pale green ground.
4. Trees are visible and sit beside paths, not on buildings.
5. The route is blue with a white outline, and the walked part is grey.
6. The user is a large blue arrow, not a dot.
7. There is haze toward the horizon.
8. Building names are readable and not overlapping.
9. The camera is tilted about 50 to 56 degrees in navigation.
10. There are no developer numbers, no orange dots and no debug text anywhere a student can see.

---

## 4. Gates 2 to 8: build in this order

Each gate needs its proof before the next. Save screenshots to `docs/proof/` at a 390 by 844 viewport, in light and dark where the screen supports both.

**Gate 2: map layers.** Ground and campus boundary, parking, footpaths (white lines with a grey casing), 3D buildings, trees (optional, from a fixed seed, never random per load), gates. Proof: screenshot plus the layer list printed from code.

**Gate 3: camera presets.** Home (pitch 40 to 50, north-up or aligned to the campus long axis, fitted to the campus), route preview (pitch 45 to 48, fitted to the route with padding), navigation (pitch 55, zoom about 19.5, bearing follows heading, user arrow about 68% down the map area). A 2D / 3D toggle sets pitch to 0 or back. Proof: three screenshots and the code constants for each preset.

**Gate 3b: look match** (section 3). Proof: the 10-point checklist with side-by-side screenshots.

**Gate 4: screens 1 to 5** (splash, home, search, destination details, route preview) exactly as in the reference and in `campus-app-ui-concept.png`. Proof: a screenshot of each, and a smoke test that searches "Library" and reaches the route preview.

**Gate 5: live navigation.** The instruction card, the ETA bar with the "Estimated" tag, the user arrow, camera follow, Recenter pill, compass, voice toggle, and progress (the walked part of the route turns grey). Proof: a recorded or stepped simulated walk (see section 7) with screenshots at the start, 20 m before a turn, and at arrival.

**Gate 6: turn alert, off-route, arrival, interruption states.** Proof: screenshots plus tests for off-route recalculation and arrival.

**Gate 7: settings and polish.** Dark mode, 3D on/off, Lite map, step-free default, About notice, accessibility labels, reduced motion. Proof: screenshots and a list of accessibility checks run.

**Gate 7b: native build.** Make a development build of the app for iOS and Android with the same renderer (native GL through `expo-gl`). Proof: the commands run, their output, and a simulator or emulator screenshot of the 3D home screen. If it cannot be built or run in this environment, report `NOT VERIFIED ON DEVICE`, give the exact commands for the human, and do not claim native works. Web remains the release target (the QR code opens the web app), so a native problem must not block Gates 1 to 8 on web, but it must be reported honestly.

**Gate 8: cleanup and final report.** Delete the old UI files, all MapLibre packages and code, and all in-app scanner code and camera permissions (section 1b). Run the type check and all tests. Confirm that `git status` is clean and the branch is pushed. Produce the final report (section 9).

---

## 5. Data you must use, and what is known about it

Files (all WGS84 longitude, latitude):

- `campus_buildings.geojson`: 9 polygons (`BLK-A` to `BLK-F`, `BLK-CAN`, `BLK-CAN-PRT`, `BLK-CAN-CNT`). Hand-digitised from satellite imagery.
- `campus_site_features.geojson`: campus boundary, parking, one toilet, gates `ENT-1`, `ENT-2`, `ENT-3`.
- `campus-network.geojson`: 47 walkable line features, 34 doors, 3 gates. Line `type` is `footpath`, `ramp`, `stairs` or `connector`. Properties include `accessible`, `length_m`, `under_roof_building`, `island` and `verified` (all false).
- `destinations.geojson`: 9 buildings and 36 rooms, each with `building_id`, `floor` and `door_ids`. Its point geometry is for display only. Never route to it.
- `rooms.csv`: the same 36 rooms.

Known facts the code must handle:

- All coordinates are estimates. Nothing has been walked on site. Show routes as "Estimated". Keep the notice in Settings, About.
- 4 line features are islands (P008, P013, P019, P021). Exclude them from routing.
- Door D038 (printing shop) is not connected. Door D031 (Block A) is stairs-only. Both must be handled, not hidden.
- 9 paths run partly inside building outlines. They are probably covered walkways. Do not delete them.
- Regression values (3% tolerance): routable network about 836 m; from `ENT-1`, the Library door route is about 120 m; the farthest doors are D042 about 268 m, D040 about 254 m, D041 about 249 m, D032 about 236 m, D039 about 231 m. Every door except D038 is reachable from every gate. Every door except D031 and D038 is reachable step-free.

---

## 6. Navigation behaviour (testable rules)

- Start point: project the GPS position onto the nearest walkable edge. If the nearest edge is over 25 m away, show the off-campus state.
- End point: the cheapest door in the destination's `door_ids`. Never the building centre.
- Cost: edge length, with stairs times 2.5. Walking speed 1.3 m/s (78 m per minute) for time estimates.
- Step-free: exclude every edge with `accessible: false`. If there is no step-free route, say so and offer the normal route.
- Turn classes by change of bearing: under 20 degrees straight, 20 to 60 slight, 60 to 120 turn, over 120 sharp. Simplify each path (about 1 to 2 m tolerance) before computing turns.
- Announce at 50 m, 20 m and at the turn. Advance when within about 8 m of the turn.
- Off route: more than max(15 m, 2 times GPS accuracy) from the route for 3 fixes in a row, then recalculate.
- Arrival: within 15 m of the target door. Never claim room-level accuracy. Show "Indoor directions are not available yet."
- Heading: use direction of travel when speed is over 0.8 m/s and accuracy is under 20 m, otherwise a smoothed compass. Never treat the compass as proof of walking direction.
- Do not store or send the user's location.

---

## 7. Tests you must write and run

- Keep all 10 existing routing tests passing. Run the project's own scripts from `package.json`. Do not invent script names.
- Add tests for turn classification, instruction advance, off-route recalculation and arrival.
- Build a **dev-only simulated-walk tool** that replays positions along a route with 5 to 10 m random noise (fixed seed). Use it to drive the whole navigation screen without walking. Include a run from `ENT-1` to the Library door and one from `ENT-1` to `D042`.
- Add a browser or component smoke test: splash, Get Started, search "Library", details, route preview, active navigation, arrival, settings.
- A startup validation report logs islands, unreachable doors and doors over 7 m from the network. A test must fail if the result is worse than section 5.

---

## 8. Design rules

Use the attached reference image for structure and `campus-app-ui-concept.png` for the finished look. Colours, type and shape come from one tokens file. No hard-coded colours in screens.

- Brand blue `#1456D6` for buttons, `#2F6FED` for the route and user. Ink `#101828`. Success `#12A150`. Danger `#D92D20`. Arrival gradient `#0B3D2E` to `#0F6B4B`.
- Type scale 12, 14, 16, 20, 24, 28, 34. Instruction text never below 24. Touch targets at least 44 by 44.
- Radii: 12 chips and inputs, 16 cards, 24 sheets, full for pills.
- The next action is the largest thing on the navigation screen.
- Do not copy placeholder content from the reference (a student name, "UniHub", photos).
- WCAG AA contrast in light and dark. Respect reduced motion. Every control has an accessible name.

### 8b. Mistakes already seen in the build (fix all of them)

- The home screen is a scrolling page with a "Campus home" header, cards and stacked buttons. It must be a full-screen map with a search pill and one bottom card, and no page scroll.
- The map is small and flat. It must fill the screen at pitch 50.
- Orange dots for all doors and gates. Show only the destination door, the user, and the pin.
- Developer statistics and the "3D heights are illustrative" caption on the home screen. Move the caption to Settings, About. Move statistics to a developer panel.
- Buttons titled "Switch to 2D" and "Search campus locations" as large white cards. Use the small layer button and the search pill from the concept.
- Anything a student sees must read like a finished consumer app, not a prototype.

---

## 9. How to report, after every gate

Use exactly this format. Keep it short and honest.

```
GATE <n>: <name>
Status: PASSED | BLOCKED | PARTIAL
Done: <what changed, with file paths>
Evidence: <commands run and their real output, or screenshot paths>
Not verified: <anything you did not run, including all real-device behaviour>
Risks or open questions: <anything the human must decide>
```

Every report also shows `git log --oneline -10` with the author and email proof from section 1c. The final report also lists the commit hash, the branch, the test count, the type-check result, and the "not verified" list: real iPhone and Android GPS and compass, voice on devices, scanning the QR code with a real iPhone and Android camera, real-world route accuracy, 10-minute battery and sunlight testing, and 3D performance on a low-end Android phone.

---

## 10. Common failures and how to check them

Verify each against the installed versions before assuming it is the cause.

- **Black or empty canvas:** the `Canvas` parent has no height; the camera is inside the scene or looking the wrong way; `near` and `far` clip everything; the web WebGL context was lost.
- **Campus mirrored or rotated:** longitude and latitude swapped, or north mapped to plus z instead of minus z. Compare with the concept image.
- **Buildings invisible from above, or inside out:** polygon winding order; extrusion axis. Extrude, then rotate the geometry so it goes up. Check `side` on the material.
- **Roofs and walls look the same:** missing lights; use a hemisphere light plus a directional light, and different colours for roof and wall materials.
- **Route hidden under buildings or flickering:** z-fighting. Raise the route by 0.3 to 0.5 m and use a small polygon offset or render order.
- **Text labels fail on native:** `Html` from drei is not supported on native. Use React Native overlay views from projected positions.
- **Native crash or blank view:** running in Expo Go; the development build was not rebuilt after installing `expo-gl`; a version mismatch between `three`, `@react-three/fiber` and React Native.
- **Slow on phones:** too many separate meshes, shadows on, pixel ratio above 2, continuous rendering when idle.
- **Compass not working on iOS web:** motion permission must be requested from a user tap.

---

## 11. Definition of done

All of these, with evidence:

1. Gates 0 to 8 each show `PASSED`.
2. The 3D scene renders real extruded buildings from the supplied data, in a screenshot, and the look-match checklist is all yes.
3. A simulated walk from `ENT-1` to the Library, and to `D042`, advances every instruction, follows with the camera, reroutes when pushed off course, and arrives.
4. Searching "Library", "lab 3", "studio 5" and a misspelling such as "canten" each finds the right destination.
5. Step-free mode excludes stairs, and D031 and D038 behave as in section 5.
6. All tests pass, type checks pass, old UI files are deleted, and the branch is pushed with a clean working tree.
7. No scanner code or camera permission remains. The QR script produces the SVG and PNG from `PUBLIC_APP_URL`, and the decode test passes.
8. The final report lists everything that was not verified. Do not hide it.

If any item cannot be completed, say which one and why. A clear BLOCKED report is better than an invented success.
