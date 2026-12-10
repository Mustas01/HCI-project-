# Limkokwing Smart Campus Navigation & Movement Platform

## Finalized Architecture, Technical Specification, Database Schema & Execution Plan

**Document status:** Proposed implementation baseline\
**Institution:** Limkokwing University, Regent Road Campus, Freetown,
Sierra Leone\
**Product type:** Cross-platform campus navigation and
movement-measurement platform\
**Mobile platform:** React Native\
**Coverage:** Outdoor campus + indoor buildings, floors, corridors and
rooms\
**Step-counting mode:** Both (active navigation sessions and a
separately permissioned on-campus activity mode)\
**Access model:** Registered university users + guest access\
**Mapping approach:** Existing maps/floor plans combined with physical
surveying and field verification\
**Building coverage:** All campus buildings and mapped internal rooms\
**Document purpose:** A consolidated engineering reference for product
planning, implementation, field mapping, testing, deployment and future
expansion.

------------------------------------------------------------------------

# 1. Executive summary

The Limkokwing Smart Campus platform is a mobile-first wayfinding and
movement-measurement system. It will help students and visitors find
registered campus destinations, navigate outdoor and indoor pedestrian
routes, and view step and distance measurements.

A user can enter through a campus QR code or open the app, select a
destination, receive walking directions, and view movement information.
Registered users can access the full set of permitted features. Guests
can use approved guest functionality without requiring a university
account.

The platform combines six capabilities:

1.  **Campus digitalization:** A verified digital representation of the
    campus boundary, buildings, entrances, pedestrian paths, floors,
    corridors, rooms and facilities.
2.  **Pedestrian navigation:** A routable graph of walkable connections,
    with route calculation and accessibility preferences.
3.  **QR checkpoint infrastructure:** Registered QR checkpoints used to
    establish or confirm known locations.
4.  **Movement measurement:** Step counting using supported native
    Android and iOS sensor APIs.
5.  **Positioning:** QR confirmation, outdoor GPS estimates, and
    optional future BLE/UWB or pedestrian dead-reckoning capabilities.
6.  **Administration and analytics:** Tools for maintaining campus
    geography, destinations, QR codes, map versions, permissions and
    aggregated usage statistics.

**Core engineering principle:** The quality of the verified campus map
and pedestrian graph determines whether navigation works. The app is
only the interface to that underlying geographic dataset.

## 1.1 Finalized product decisions

  -----------------------------------------------------------------------
  Decision                            Finalized direction
  ----------------------------------- -----------------------------------
  Mobile framework                    React Native

  Step counting                       Both: during active navigation
                                      sessions and a separately
                                      permissioned on-campus activity
                                      mode

  User access                         Registered university users and
                                      guests

  Mapping                             Existing maps/floor plans plus
                                      physical survey and field
                                      verification

  Building coverage                   All buildings, floors and internal
                                      rooms, subject to obtaining and
                                      verifying source data

  Outdoor navigation                  Yes

  Indoor navigation                   Yes

  Initial positioning                 QR checkpoints; GPS as an outdoor
                                      estimate

  Advanced indoor positioning         Optional future BLE/UWB, only after
                                      a pilot establishes need

  Backend                             Python + FastAPI

  Spatial database                    PostgreSQL + PostGIS

  GIS tooling                         QGIS

  Admin dashboard                     React + TypeScript

  Offline capability                  Local map/data cache, SQLite
                                      persistence and queued
                                      synchronization
  -----------------------------------------------------------------------

## 1.2 Important distinction: steps versus location

Step counting is not geographical tracking.

-   A phone can count steps without knowing where those steps occurred.
-   GPS can estimate geographical position but does not reliably count
    physical steps.
-   A QR scan confirms that a registered code was scanned; it does not
    continuously track movement between scans.
-   Exact path reconstruction between checkpoints requires positioning
    evidence and sensor-fusion logic.

The system must keep these concepts separate in both the user interface
and database. A step count must never be presented as proof that a
student walked a particular route.

------------------------------------------------------------------------

# 2. Product objectives and scope

## 2.1 Primary objectives

-   Help new students and visitors find campus destinations without
    requiring a human guide.
-   Provide reliable pedestrian routing across approved outdoor paths.
-   Support indoor navigation through mapped buildings, corridors,
    floors, stairs, elevators and rooms.
-   Count physical steps during active navigation sessions.
-   Offer an optional, separately permissioned on-campus activity mode.
-   Estimate distance and display route progress.
-   Confirm selected locations through QR checkpoints.
-   Provide an administrative interface for maintaining the campus map
    and destination directory.
-   Provide aggregated analytics that help the institution understand
    general navigation demand without exposing individual movement
    histories unnecessarily.
-   Work during temporary internet interruptions using locally cached
    data.

## 2.2 User groups

  -----------------------------------------------------------------------
  User group                          Main needs
  ----------------------------------- -----------------------------------
  Registered students                 Search destinations, navigate, use
                                      step features, view permitted
                                      history

  Staff / lecturers                   Find offices, rooms and facilities;
                                      use navigation

  Guests / visitors                   Access approved public destinations
                                      without university registration

  Mapping operators                   Survey, edit and validate map
                                      features

  Campus administrators               Manage destinations, buildings, QR
                                      checkpoints, map versions and
                                      reports

  System administrators               Manage roles, configuration,
                                      security and audit records
  -----------------------------------------------------------------------

## 2.3 Scope

### MVP / first deployable release

The first release should provide an end-to-end, tested navigation
experience for the full approved campus map, while indoor detail can be
published progressively as floor-plan data is verified.

-   Registered and guest access.
-   Campus map and destination search.
-   Outdoor pedestrian routing.
-   Indoor mapping and routing for published buildings/floors/rooms.
-   QR entry and checkpoint validation.
-   Navigation sessions.
-   Step counting on supported Android and iOS devices.
-   Separate opt-in on-campus activity mode.
-   Distance estimates with clearly identified source.
-   Route progress and arrival confirmation.
-   Admin dashboard for campus data and QR management.
-   Offline map/data cache and event synchronization.
-   Privacy, access control, consent and audit foundations.

### Later enhancements

-   BLE indoor positioning.
-   Pedestrian dead reckoning and sensor fusion.
-   UWB positioning where device compatibility and infrastructure cost
    justify it.
-   More sophisticated route preference and accessibility features.
-   Aggregated footfall and congestion analysis.
-   Additional campuses using the same platform architecture.
-   Predictive analytics after sufficient reliable data has been
    collected and reviewed.

### Explicitly not required for the first release

-   Training an AI model to make the basic navigation engine work.
-   Continuous individual tracking without explicit opt-in.
-   Treating step count as proof of geographical movement.
-   Claiming room-level indoor positioning from GPS alone.
-   Installing BLE/UWB infrastructure across every building before a
    pilot demonstrates the need.

------------------------------------------------------------------------

# 3. Core user journeys

## 3.1 Guest journey

1.  Guest scans a public campus QR code or opens the app.
2.  The app resolves the checkpoint or displays the campus
    selection/entry screen.
3.  Guest enters guest mode and accepts the applicable privacy notice.
4.  Guest searches approved public destinations.
5.  The app calculates a route from the known checkpoint or a selected
    map origin.
6.  Guest follows directions.
7.  Guest may scan public checkpoints to confirm arrival or progress.
8.  Guest ends the session and receives a summary if movement
    measurement was enabled.

Guest access must be limited to public campus information and permitted
features. It must not expose student records, private building
information, staff-only rooms or individual student histories.

## 3.2 Registered student journey

1.  Student signs in using the institution's approved authentication
    method.
2.  Student sees the campus map and destination search.
3.  Student scans an entrance QR code or selects an origin.
4.  Student selects a destination.
5.  App calculates a route and displays route details.
6.  Student chooses whether to enable step measurement for the
    navigation session.
7.  Student starts navigation.
8.  The mobile app records step measurements using supported native
    APIs.
9.  Optional QR scans confirm intermediate checkpoints.
10. App confirms arrival using a QR scan, suitable positioning evidence,
    or explicit user confirmation.
11. Student sees steps, estimated distance, duration and checkpoint
    visits.
12. Session data is synchronized according to the user's consent and
    retention settings.

## 3.3 On-campus activity mode

This is separate from navigation.

1.  Registered student explicitly enables the on-campus activity
    feature.
2.  App explains what is measured, when measurement is active, and what
    data is stored.
3.  App requests only the permissions needed for the selected platform
    and implementation.
4.  Step measurements are collected while the feature is enabled and
    supported by the operating system.
5.  The app may use a campus boundary/geofence to classify a session as
    on-campus, but geofence events are estimates and must not be treated
    as exact location proof.
6.  The user can pause or disable the feature.
7.  The app stores only the minimum data required for the stated
    purpose.

**Privacy requirement:** On-campus step counting does not automatically
require continuous precise location tracking. Keep step measurement and
location collection as separate permissions and data streams.

------------------------------------------------------------------------

# 4. Functional requirements

  -----------------------------------------------------------------------
  ID                Requirement       Description       Priority
  ----------------- ----------------- ----------------- -----------------
  FR-01             Guest entry       Allow approved    P0
                                      guest access      
                                      without           
                                      university        
                                      credentials       

  FR-02             Student           Authenticate      P0
                    authentication    registered users  
                                      through the       
                                      approved provider 

  FR-03             QR entry          Resolve a         P0
                                      registered campus 
                                      checkpoint from a 
                                      QR code           

  FR-04             Destination       Search buildings, P0
                    search            floors, rooms,    
                                      offices and       
                                      facilities        

  FR-05             Campus map        Display approved  P0
                                      outdoor and       
                                      indoor map data   

  FR-06             Route calculation Calculate valid   P0
                                      pedestrian routes 

  FR-07             Navigation        Present route     P0
                    instructions      segments and      
                                      directional       
                                      instructions      

  FR-08             Session step      Count steps       P0
                    counting          during active     
                                      navigation on     
                                      supported devices 

  FR-09             Activity step     Provide           P1
                    counting          separately        
                                      permissioned      
                                      on-campus         
                                      activity mode     

  FR-10             Distance          Estimate distance P0
                    estimation        and identify the  
                                      source            

  FR-11             Route progress    Display progress  P0
                                      without falsely   
                                      equating steps to 
                                      geographic        
                                      progress          

  FR-12             Checkpoint visits Record validated  P0
                                      QR checkpoint     
                                      events            

  FR-13             Arrival           Record            P0
                    confirmation      confirmation      
                                      method and        
                                      confidence        

  FR-14             Session history   Show permitted    P1
                                      user session      
                                      summaries         

  FR-15             Admin management  Manage buildings, P0
                                      floors, rooms,    
                                      paths, locations  
                                      and checkpoints   

  FR-16             Analytics         Generate          P1
                                      aggregate         
                                      navigation and    
                                      destination       
                                      statistics        

  FR-17             Indoor navigation Support mapped    P0
                                      floors,           
                                      corridors,        
                                      stairs, elevators 
                                      and rooms         

  FR-18             Accessibility     Support hard      P1
                                      constraints such  
                                      as avoiding       
                                      stairs when an    
                                      accessible        
                                      alternative       
                                      exists            

  FR-19             Offline operation Use cached data   P1
                                      and queue events  
                                      without           
                                      connectivity      

  FR-20             Map versioning    Track published   P0
                                      map versions and  
                                      update clients    

  FR-21             Consent           Capture separate  P0
                    management        consent for step  
                                      and location      
                                      features          

  FR-22             Audit             Record sensitive  P0
                                      administrative    
                                      changes and       
                                      access            
  -----------------------------------------------------------------------

## 4.1 Non-functional requirements

-   All position observations must identify source and accuracy when
    available.
-   Step counting must be tested against manually counted steps across
    multiple devices.
-   Sensor unavailability and permission denial must be handled
    gracefully.
-   The application must tolerate intermittent internet connectivity.
-   The app must support an agreed matrix of low-, mid- and high-range
    Android devices and representative iPhones.
-   Battery usage must be measured during realistic navigation and
    activity sessions.
-   Student-private data must be protected through authentication,
    authorization and retention rules.
-   The map must remain usable on small screens.
-   Campus data must be updateable without requiring a full app release
    wherever possible.
-   Synchronization must be idempotent and resilient to
    duplicate/out-of-order events.
-   Administrative changes must be auditable.
-   APIs must be versioned and documented.
-   Backups and restore procedures must be tested before production
    launch.

------------------------------------------------------------------------

# 5. Campus mapping and geospatial data programme

The supplied Google Maps screenshot with a yellow-marked area is a
preliminary visual reference only. It is not a verified campus boundary
or survey. The perimeter, buildings, paths, entrances and internal
features must be checked in the field.

## 5.1 Required geographic data

  -----------------------------------------------------------------------
  Feature                             Required information
  ----------------------------------- -----------------------------------
  Campus boundary                     Verified polygon geometry

  Buildings                           Footprint, name, stable ID and
                                      access attributes

  Entrances/exits                     Coordinates, building association
                                      and access status

  Pedestrian paths                    Walkable lines connecting
                                      intersections and destinations

  Intersections                       Graph nodes where paths meet

  Stairs                              Position, direction and floor
                                      connections

  Ramps                               Position and accessibility
                                      attributes

  Elevators                           Position and floor connections

  Floors                              Floor identifier, order and
                                      optional elevation

  Corridors                           Walkable indoor geometry

  Rooms                               Room number/name, floor,
                                      destination point or polygon

  Facilities                          Library, labs, toilets, offices,
                                      food outlets and other destinations

  Obstacles                           Walls, fences, closures and
                                      restricted areas

  Checkpoints                         QR location, type, status and
                                      maintenance details
  -----------------------------------------------------------------------

A building centroid is not a valid navigation entrance. Routes must
connect to actual accessible entrances and must not pass through walls,
fences, buildings or restricted areas.

## 5.2 Mapping method: existing sources + field verification

The project will combine available maps and plans with physical
surveying.

1.  Request existing campus maps, building plans, floor plans, room
    lists and access information from the university.
2.  Inspect available aerial imagery and public map data as references.
3.  Use QGIS to digitize and organize geographic features.
4.  Conduct a field survey to verify building outlines, entrances,
    walkways, corridors, stairs, elevators and rooms.
5.  Record source, collection date and verification status for each
    feature.
6.  Walk every candidate route with a field tester.
7.  Correct errors and publish an approved map version.

Existing drawings may be outdated or schematic. They must not be treated
as ground truth until verified.

## 5.3 Recommended GIS tools and formats

  -----------------------------------------------------------------------
  Tool / format                       Purpose
  ----------------------------------- -----------------------------------
  QGIS                                Digitizing, editing, validation and
                                      survey management

  GeoJSON                             Portable geographic data
                                      interchange

  PostgreSQL + PostGIS                Authoritative spatial database

  MapLibre                            Map rendering

  OpenStreetMap                       Reference data where suitable;
                                      verify licensing and attribution

  Floor-plan source files             Indoor layout reference

  GPS-capable phones / survey         Field coordinate collection
  equipment                           
  -----------------------------------------------------------------------

Use WGS84 / EPSG:4326 for latitude/longitude exchange. Use a suitable
projected coordinate reference system for local metric geometry and
distance calculations. Confirm the appropriate local CRS during GIS
setup.

## 5.4 Mapping data standards

Every feature should have:

-   Stable UUID.
-   Name or label where applicable.
-   Feature type.
-   Geometry or coordinates.
-   Source/provenance.
-   Verification status.
-   Date last verified.
-   Map version.
-   Access restrictions.
-   Accessibility attributes where relevant.

Suggested statuses:

-   `draft`
-   `field_verified`
-   `approved`
-   `restricted`
-   `retired`

Only approved features should be available to the production routing
engine.

## 5.5 Mapping fieldwork deliverables

-   Campus boundary GeoJSON.
-   Building footprint GeoJSON.
-   Outdoor pedestrian network.
-   Building entrance and exit register.
-   Building/floor register.
-   Indoor floor plans with known scale/orientation where possible.
-   Room and facility directory.
-   Stairs, ramps and elevator register.
-   QR checkpoint register.
-   Survey issue log.
-   Field verification report.
-   Initial map version and change log.

------------------------------------------------------------------------

# 6. Pedestrian routing design

## 6.1 Graph model

Represent walkable space as a graph:

-   **Nodes:** path intersections, building entrances, corridor
    junctions, room access points, stairs, ramps and elevators.
-   **Edges:** walkable connections between nodes.

Each edge should store:

-   Length in metres.
-   Geometry.
-   Path type.
-   Expected walking time if known.
-   Directionality.
-   Accessibility attributes.
-   Stair/elevator/ramp information.
-   Floor transition information.
-   Access restrictions.
-   Closure/availability status.

## 6.2 Routing algorithm

Use A\* as the proposed production algorithm, with Dijkstra's algorithm
as a correctness baseline and test oracle.

A route cost can be defined as:

\[ C(e) = d(e) + P(e) \]

Where:

-   (d(e)) is the base distance or travel-time cost.
-   (P(e)) is an optional penalty for preferences such as unpaved paths
    or difficult transitions.

Hard constraints must be filtered rather than merely penalized. For
example, if the user requests a step-free route, edges containing stairs
must be excluded unless the user changes that preference.

The heuristic should be admissible for the chosen cost function. If the
route cost is distance, straight-line distance in the appropriate
coordinate space is a suitable starting heuristic. If the cost includes
travel time or penalties, ensure the heuristic remains a lower bound.

## 6.3 Routing request

Example:

``` json
{
  "campus_id": "00000000-0000-0000-0000-000000000001",
  "origin": {
    "type": "checkpoint",
    "id": "00000000-0000-0000-0000-000000000010"
  },
  "destination_id": "00000000-0000-0000-0000-000000000020",
  "preferences": {
    "avoid_stairs": false,
    "step_free_only": false,
    "prefer_covered_paths": false
  }
}
```

## 6.4 Route response

Return:

-   Route ID or transient route identifier.
-   Map version.
-   Ordered node IDs.
-   Ordered edge IDs.
-   Route geometry.
-   Distance estimate.
-   Estimated duration, if supported.
-   Turn-by-turn instructions.
-   Floor transition instructions.
-   Accessibility warnings.
-   Route calculation timestamp.

The shortest geometric route is not always the best route. A longer
paved or step-free route may be more suitable.

------------------------------------------------------------------------

# 7. Step counting and movement measurement

## 7.1 Platform-specific implementation

### Android

Use native Android APIs through a React Native native module or a
maintained package that has been verified against the target React
Native version:

-   `SensorManager`
-   `TYPE_STEP_COUNTER`
-   `TYPE_STEP_DETECTOR`

Check sensor availability at runtime. Handle permissions, device reboot,
counter reset, application lifecycle and platform background
restrictions.

### iOS

Use native Core Motion through a React Native native module or
maintained package:

-   `CMPedometer`
-   Availability checks
-   Authorization status
-   Live updates and historical queries where supported

iOS may suspend applications and restrict background execution. Do not
promise uninterrupted background step updates until the behavior has
been tested on supported OS versions and devices.

### React Native decision

React Native is the finalized mobile framework. Prefer a maintained
native module/package for pedometer functionality, but verify:

-   New Architecture compatibility if enabled.
-   React Native version compatibility.
-   iOS deployment target.
-   Android minimum SDK and permissions.
-   Background behavior.
-   Device sensor availability.
-   Maintenance activity and issue history.
-   Behavior on physical devices.

If a package cannot meet requirements, implement a small native module
in Kotlin/Swift and expose a stable typed JavaScript interface. Do not
build the step algorithm entirely in JavaScript if the native OS
provides a step sensor/pedometer API.

Official documentation:

-   Android motion sensors:
    https://developer.android.com/develop/sensors-and-location/sensors/sensors_motion
-   Apple CMPedometer:
    https://developer.apple.com/documentation/coremotion/cmpedometer
-   Apple Core Motion:
    https://developer.apple.com/documentation/coremotion
-   React Native: https://reactnative.dev/docs/getting-started

## 7.2 Two step-counting modes

### Mode A: Navigation-session steps

-   Starts only when the user starts a navigation session and enables
    step measurement.
-   Stops when the session is completed, cancelled or explicitly paused.
-   Stores session-specific step deltas.
-   May store route and checkpoint references under the session's
    consent scope.
-   Does not imply continuous location tracking.

### Mode B: On-campus activity steps

-   Separate opt-in feature.
-   User can enable, pause or disable it.
-   Uses supported step APIs while permitted by OS lifecycle rules.
-   Does not require continuous precise GPS by default.
-   Campus geofence detection, if used, is approximate and must be
    disclosed.
-   Stores the minimum data needed for the activity summary.
-   Must have separate retention and consent controls from navigation
    sessions.

The user must be able to use navigation without enabling either step
mode if they choose.

## 7.3 Step counting and distance

A basic stride-based estimate is:

\[ D = S `\times `{=tex}L \]

Where:

-   \(D\) is estimated distance.
-   \(S\) is the detected step count.
-   \(L\) is estimated stride length.

A sample calculation of 450 steps × 0.71 m = 319.5 m is illustrative
only. The stride length must be calibrated or the app should use an
appropriate operating-system estimate where available.

Store the following as distinct measurements:

-   Planned route distance.
-   Step-derived estimated distance.
-   GPS-derived distance.
-   OS-reported distance, if used.

Do not silently merge measurements from different sources.

## 7.4 Sensor event processing

For a cumulative counter:

``` ts
type StepReading = {
  deviceId: string;
  cumulativeSteps: number;
  recordedAt: string;
  source: "android_step_counter" | "ios_pedometer" | "step_detector";
};

function calculateDelta(previous: number, current: number): number {
  if (!Number.isFinite(previous) || !Number.isFinite(current)) return 0;
  if (current < previous) return 0; // counter reset/reboot; re-baseline
  return current - previous;
}
```

Production logic must handle:

-   Device identity.
-   Session baseline.
-   Sensor availability.
-   Reboot/reset detection.
-   Duplicate and out-of-order events.
-   Delayed uploads.
-   App restart.
-   Pause/resume.
-   OS-specific counter semantics.
-   Data validation and rate limits.

For step-detector events, process event deltas rather than pretending
they are cumulative counter values.

## 7.5 Distance and route progress

Do not calculate geographic route progress by dividing session steps by
expected route steps unless it is clearly labelled as a rough estimate.
Steps do not reveal direction or route position.

Use the following distinctions:

-   `steps_counted`: physical step measurement.
-   `distance_estimated_m`: movement estimate from a stated source.
-   `route_distance_m`: planned route length.
-   `route_progress`: based on positioning/checkpoint evidence, not step
    count alone.

------------------------------------------------------------------------

# 8. Positioning strategy

  -----------------------------------------------------------------------
  Environment             Initial method          Limitation
  ----------------------- ----------------------- -----------------------
  Campus entrance         QR checkpoint           Confirms scan only

  Outdoor paths           GPS estimate            Accuracy varies,
                                                  especially near
                                                  buildings

  Building entrance       QR checkpoint           Requires a scan

  Indoor corridor         QR checkpoints          No continuous position
                                                  between scans

  Specific room           Room QR checkpoint or   Requires installed
                          user confirmation       checkpoint for
                                                  verification

  Future indoor           BLE / UWB / sensor      Requires deployment,
  positioning             fusion                  calibration and device
                                                  testing
  -----------------------------------------------------------------------

## 8.1 MVP approach

1.  QR code at the campus entrance.
2.  QR codes at selected building entrances.
3.  QR codes at important indoor junctions and destinations.
4.  GPS as an optional outdoor location estimate.
5.  Manual arrival confirmation where no destination checkpoint exists.

## 8.2 Future BLE/UWB

BLE beacons can provide proximity evidence but RSSI alone is not precise
indoor positioning. A deployment requires placement planning, signal
surveys, calibration, interference testing, maintenance and battery
replacement planning.

UWB should only be considered after a pilot proves a need and confirms
compatible devices and acceptable infrastructure cost.

## 8.3 Arrival confirmation types

Use explicit confirmation types:

-   `qr_verified`
-   `gps_estimated`
-   `ble_estimated`
-   `user_confirmed`

Record the evidence source, timestamp and accuracy/confidence where
available. Do not treat these methods as equally certain.

------------------------------------------------------------------------

# 9. QR checkpoint system

Each QR code identifies a registered checkpoint. It must not be trusted
to provide arbitrary coordinates or editable building details.

Example QR URL:

``` text
https://campus.example.edu/scan/CP-001
```

Example checkpoint:

``` text
Checkpoint ID: CP-001
Location: Main Campus Entrance
Type: Campus entrance
Status: Active
```

The backend resolves the identifier against the checkpoint registry and
validates its status.

Security requirements:

-   Unique checkpoint identifiers.
-   Active/inactive status.
-   Rate limiting.
-   Session and user association where applicable.
-   Protection against arbitrary coordinate injection.
-   Optional signed or rotating tokens where justified by the threat
    model.
-   Replay controls for sensitive use cases.
-   Scan timestamp and device/app context.
-   No assumption that QR scanning proves student identity.

------------------------------------------------------------------------

# 10. Application architecture

## 10.1 Logical architecture

``` text
REACT NATIVE MOBILE APP
  - TypeScript
  - Map interface
  - Destination search
  - QR scanner
  - Step-count service
  - Location service
  - Session manager
  - Offline cache
  - Local event queue
          |
          v
NATIVE PLATFORM MODULES
  - Android SensorManager
  - iOS Core Motion
  - Camera / QR
  - GPS / location APIs
  - Optional Bluetooth
          |
          v
PYTHON FASTAPI BACKEND
  - Authentication integration
  - Authorization
  - Campus/location APIs
  - Routing engine
  - QR validation
  - Session management
  - Measurement ingestion
  - Analytics
          |
          v
POSTGRESQL + POSTGIS
  - Campus geography
  - Indoor/outdoor graph
  - Buildings/floors/rooms
  - Checkpoints
  - Sessions/events
  - Consent/audit
          |
          +-------------------------+
          |                         |
          v                         v
OBJECT STORAGE              REACT ADMIN DASHBOARD
  - Floor plans               - Campus map editor workflow
  - Map assets                - Location directory
  - Supporting documents      - QR management
                              - Map publishing
                              - Analytics
```

## 10.2 Technology choices

  -----------------------------------------------------------------------
  Layer                   Technology              Notes
  ----------------------- ----------------------- -----------------------
  Mobile                  React Native +          Android and iOS
                          TypeScript              

  Navigation              React Navigation        Screen/navigation
                                                  structure

  Server state            TanStack Query          API caching and
                                                  synchronization

  Local state             Zustand or Redux        Choose one; avoid
                          Toolkit                 redundant state systems

  Forms/validation        React Hook Form + Zod   Typed validation

  Maps                    MapLibre-compatible     Verify current
                          React Native SDK        maintenance and native
                                                  compatibility

  QR scanning             Maintained              Verify permissions and
                          camera/barcode package  device support

  Step sensors            Native Android/iOS      Must be tested on
                          module or verified      physical devices
                          package                 

  Offline DB              SQLite                  Local cache and event
                                                  queue

  Backend                 Python + FastAPI        Modular monolith

  Spatial DB              PostgreSQL + PostGIS    Spatial queries and
                                                  relational records

  GIS                     QGIS                    Source mapping and
                                                  quality control

  Routing                 A\* graph engine        Dijkstra baseline tests

  Admin                   React + TypeScript      Browser-based dashboard

  File storage            S3-compatible or        Floor plans and map
                          Supabase Storage        assets

  Authentication          Supabase Auth or        Must support guest and
                          equivalent              registered flows

  Hosting                 Suitable managed        Confirm backup, region,
                          backend +               limits and operational
                          static/frontend hosting requirements
  -----------------------------------------------------------------------

Avoid microservices for the MVP. Start with a modular monolith with
clear domain boundaries. Confirm the selected React Native map and
sensor packages against the exact React Native version before locking
dependencies.

------------------------------------------------------------------------

# 11. Repository structure

Use a monorepo so mobile, backend, admin, shared contracts and mapping
assets can evolve together.

``` text
limkokwing-smart-campus/
│
├── apps/
│   ├── mobile/
│   │   ├── android/
│   │   ├── ios/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── navigation/
│   │   │   │   ├── providers/
│   │   │   │   └── config/
│   │   │   ├── features/
│   │   │   │   ├── authentication/
│   │   │   │   ├── guest-access/
│   │   │   │   ├── campus-map/
│   │   │   │   ├── destination-search/
│   │   │   │   ├── routing/
│   │   │   │   ├── qr-checkpoints/
│   │   │   │   ├── navigation-sessions/
│   │   │   │   ├── step-counting/
│   │   │   │   ├── activity-mode/
│   │   │   │   ├── history/
│   │   │   │   └── settings/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   │   ├── api/
│   │   │   │   ├── location/
│   │   │   │   ├── sensors/
│   │   │   │   ├── offline/
│   │   │   │   └── analytics/
│   │   │   ├── storage/
│   │   │   ├── theme/
│   │   │   ├── types/
│   │   │   └── utils/
│   │   ├── __tests__/
│   │   ├── app.json
│   │   └── package.json
│   │
│   └── admin/
│       ├── src/
│       │   ├── app/
│       │   ├── features/
│       │   │   ├── dashboard/
│       │   │   ├── campus/
│       │   │   ├── buildings/
│       │   │   ├── floors/
│       │   │   ├── rooms/
│       │   │   ├── pedestrian-network/
│       │   │   ├── checkpoints/
│       │   │   ├── map-publishing/
│       │   │   ├── users/
│       │   │   ├── analytics/
│       │   │   └── audit/
│       │   ├── components/
│       │   ├── services/
│       │   └── types/
│       └── package.json
│
├── services/
│   └── api/
│       ├── app/
│       │   ├── main.py
│       │   ├── core/
│       │   │   ├── config.py
│       │   │   ├── security.py
│       │   │   ├── permissions.py
│       │   │   └── logging.py
│       │   ├── api/
│       │   │   └── v1/
│       │   │       ├── router.py
│       │   │       └── endpoints/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── campuses/
│       │   │   ├── buildings/
│       │   │   ├── locations/
│       │   │   ├── mapping/
│       │   │   ├── routing/
│       │   │   ├── checkpoints/
│       │   │   ├── navigation/
│       │   │   ├── movement/
│       │   │   ├── consent/
│       │   │   ├── analytics/
│       │   │   └── audit/
│       │   ├── db/
│       │   │   ├── models/
│       │   │   ├── repositories/
│       │   │   └── session.py
│       │   ├── schemas/
│       │   └── workers/
│       ├── migrations/
│       ├── tests/
│       ├── pyproject.toml
│       └── Dockerfile
│
├── packages/
│   ├── api-client/
│   ├── shared-types/
│   ├── validation/
│   └── design-tokens/
│
├── gis/
│   ├── source/
│   ├── qgis/
│   ├── field-surveys/
│   ├── geojson/
│   ├── floor-plans/
│   ├── validation/
│   └── published/
│
├── infra/
│   ├── docker/
│   ├── deployment/
│   ├── monitoring/
│   └── backup/
│
├── docs/
│   ├── product/
│   ├── architecture/
│   ├── api/
│   ├── database/
│   ├── mapping/
│   ├── security/
│   ├── testing/
│   └── operations/
│
├── scripts/
├── .env.example
├── .gitignore
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

### Repository conventions

-   Use TypeScript strict mode for mobile, admin and shared packages.
-   Keep feature code inside its domain.
-   Do not put business logic in React components.
-   Keep native sensor integration behind a typed service interface.
-   Generate or share API types from an OpenAPI contract where
    practical.
-   Keep secrets out of Git.
-   Keep raw survey files separate from approved/published GIS data.
-   Use database migrations for every schema change.
-   Include unit, integration and end-to-end tests in the relevant
    packages.

------------------------------------------------------------------------

# 12. Detailed database schema

The schema below is a proposed relational baseline for PostgreSQL +
PostGIS. It is intended to be converted into versioned migrations and
reviewed before production. UUIDs are used for stable identifiers.
Authentication-provider IDs may be stored as text to support the
selected identity provider.

## 12.1 Database extensions and common enums

``` sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TYPE record_status AS ENUM (
  'draft', 'field_verified', 'approved', 'restricted', 'retired'
);

CREATE TYPE user_role AS ENUM (
  'student', 'staff', 'guest', 'mapping_operator',
  'campus_admin', 'system_admin'
);

CREATE TYPE session_status AS ENUM (
  'active', 'paused', 'completed', 'cancelled', 'expired'
);

CREATE TYPE measurement_source AS ENUM (
  'android_step_counter', 'android_step_detector',
  'ios_pedometer', 'accelerometer_fallback',
  'gps', 'os_distance', 'stride_estimate'
);

CREATE TYPE confirmation_method AS ENUM (
  'qr_verified', 'gps_estimated', 'ble_estimated', 'user_confirmed'
);

CREATE TYPE consent_scope AS ENUM (
  'navigation_steps', 'on_campus_activity',
  'precise_location', 'analytics'
);

CREATE TYPE checkpoint_type AS ENUM (
  'campus_entrance', 'building_entrance',
  'indoor_junction', 'room', 'facility', 'other'
);

CREATE TYPE graph_node_type AS ENUM (
  'path_intersection', 'building_entrance',
  'corridor_junction', 'room_access',
  'stair_landing', 'elevator_lobby',
  'ramp_connection', 'checkpoint', 'other'
);

CREATE TYPE graph_edge_type AS ENUM (
  'outdoor_path', 'corridor', 'stairs',
  'ramp', 'elevator', 'doorway', 'other'
);
```

## 12.2 Campus and geography tables

``` sql
CREATE TABLE campuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  boundary GEOMETRY(MultiPolygon, 4326),
  timezone TEXT NOT NULL DEFAULT 'Africa/Freetown',
  status record_status NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE map_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  version_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  change_summary TEXT,
  status TEXT NOT NULL CHECK (
    status IN ('draft', 'review', 'published', 'archived')
  ),
  published_at TIMESTAMPTZ,
  published_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campus_id, version_number)
);

CREATE TABLE buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  map_version_id UUID REFERENCES map_versions(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  footprint GEOMETRY(MultiPolygon, 4326),
  primary_entrance GEOMETRY(Point, 4326),
  access_status record_status NOT NULL DEFAULT 'draft',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  source_reference TEXT,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campus_id, code)
);

CREATE TABLE building_floors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  floor_code TEXT NOT NULL,
  floor_name TEXT NOT NULL,
  floor_order INTEGER NOT NULL,
  elevation_m NUMERIC(8,2),
  floor_plan_asset_key TEXT,
  plan_width_m NUMERIC(10,2),
  plan_height_m NUMERIC(10,2),
  north_rotation_deg NUMERIC(7,2) DEFAULT 0,
  status record_status NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (building_id, floor_code),
  UNIQUE (building_id, floor_order)
);

CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id UUID NOT NULL REFERENCES building_floors(id) ON DELETE CASCADE,
  room_code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  room_type TEXT,
  geometry GEOMETRY(Geometry, 4326),
  access_point GEOMETRY(Point, 4326),
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  status record_status NOT NULL DEFAULT 'draft',
  source_reference TEXT,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (floor_id, room_code)
);

CREATE TABLE campus_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  building_id UUID REFERENCES buildings(id),
  floor_id UUID REFERENCES building_floors(id),
  room_id UUID REFERENCES rooms(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  location_point GEOMETRY(Point, 4326),
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  searchable BOOLEAN NOT NULL DEFAULT TRUE,
  status record_status NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campus_id, code)
);
```

## 12.3 Pedestrian graph tables

``` sql
CREATE TABLE pedestrian_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  map_version_id UUID NOT NULL REFERENCES map_versions(id),
  building_id UUID REFERENCES buildings(id),
  floor_id UUID REFERENCES building_floors(id),
  node_type graph_node_type NOT NULL,
  label TEXT,
  position GEOMETRY(Point, 4326) NOT NULL,
  accessible BOOLEAN NOT NULL DEFAULT TRUE,
  status record_status NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE pedestrian_edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  map_version_id UUID NOT NULL REFERENCES map_versions(id),
  from_node_id UUID NOT NULL REFERENCES pedestrian_nodes(id),
  to_node_id UUID NOT NULL REFERENCES pedestrian_nodes(id),
  edge_type graph_edge_type NOT NULL,
  path_geometry GEOMETRY(LineString, 4326) NOT NULL,
  length_m NUMERIC(10,2) NOT NULL CHECK (length_m >= 0),
  estimated_seconds INTEGER CHECK (estimated_seconds >= 0),
  bidirectional BOOLEAN NOT NULL DEFAULT TRUE,
  step_free BOOLEAN NOT NULL DEFAULT TRUE,
  covered BOOLEAN,
  surface_type TEXT,
  access_status record_status NOT NULL DEFAULT 'draft',
  closure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (from_node_id <> to_node_id)
);
```

A production routing implementation should validate that the connected
nodes and edge belong to the same campus and map version. This can be
enforced through application validation or database triggers/composite
constraints. Do not rely solely on foreign keys to individual node IDs
for this invariant.

## 12.4 Users, guests, roles and consent

``` sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_provider TEXT,
  auth_subject TEXT,
  email TEXT,
  display_name TEXT,
  university_identifier TEXT,
  account_type TEXT NOT NULL CHECK (
    account_type IN ('registered', 'guest')
  ),
  status TEXT NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'suspended', 'deleted')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (auth_provider, auth_subject)
);

CREATE TABLE profile_roles (
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  campus_id UUID REFERENCES campuses(id),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  granted_by UUID REFERENCES profiles(id),
  PRIMARY KEY (profile_id, role, campus_id)
);

CREATE TABLE consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  scope consent_scope NOT NULL,
  consent_version TEXT NOT NULL,
  granted BOOLEAN NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  capture_method TEXT,
  policy_reference TEXT
);
```

Guest access may use an anonymous identity/session issued by the
authentication layer. Define guest expiration and data deletion
behavior. Do not give guest accounts a `student` role.

## 12.5 Checkpoint and QR tables

``` sql
CREATE TABLE checkpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  building_id UUID REFERENCES buildings(id),
  floor_id UUID REFERENCES building_floors(id),
  location_id UUID REFERENCES campus_locations(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  checkpoint_type checkpoint_type NOT NULL,
  position GEOMETRY(Point, 4326),
  status record_status NOT NULL DEFAULT 'draft',
  public_access BOOLEAN NOT NULL DEFAULT TRUE,
  installed_at TIMESTAMPTZ,
  last_inspected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campus_id, code)
);

CREATE TABLE qr_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checkpoint_id UUID NOT NULL REFERENCES checkpoints(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  token_version INTEGER NOT NULL DEFAULT 1,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  valid_from TIMESTAMPTZ,
  valid_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

Store a hash or otherwise protect sensitive token material; do not store
reusable secrets in plain text. For static printed QR codes, use an
opaque random identifier and apply server-side validation/rate limiting.
Rotating tokens are optional and may not be operationally suitable for
fixed printed signs.

## 12.6 Navigation sessions and route records

``` sql
CREATE TABLE navigation_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  map_version_id UUID NOT NULL REFERENCES map_versions(id),
  origin_location_id UUID REFERENCES campus_locations(id),
  origin_checkpoint_id UUID REFERENCES checkpoints(id),
  destination_location_id UUID NOT NULL REFERENCES campus_locations(id),
  status session_status NOT NULL DEFAULT 'active',
  step_tracking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  location_tracking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paused_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  total_steps BIGINT NOT NULL DEFAULT 0 CHECK (total_steps >= 0),
  estimated_distance_m NUMERIC(12,2),
  distance_source TEXT,
  arrival_method confirmation_method,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE navigation_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES navigation_sessions(id) ON DELETE CASCADE,
  map_version_id UUID NOT NULL REFERENCES map_versions(id),
  route_geometry GEOMETRY(LineString, 4326),
  distance_m NUMERIC(12,2) NOT NULL,
  estimated_seconds INTEGER,
  algorithm TEXT NOT NULL DEFAULT 'astar',
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE route_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id UUID NOT NULL REFERENCES navigation_routes(id) ON DELETE CASCADE,
  sequence_number INTEGER NOT NULL,
  edge_id UUID REFERENCES pedestrian_edges(id),
  instruction TEXT,
  floor_from_id UUID REFERENCES building_floors(id),
  floor_to_id UUID REFERENCES building_floors(id),
  distance_m NUMERIC(10,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (route_id, sequence_number)
);
```

## 12.7 Step measurements, activity sessions and position observations

``` sql
CREATE TABLE activity_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  status session_status NOT NULL DEFAULT 'active',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  total_steps BIGINT NOT NULL DEFAULT 0 CHECK (total_steps >= 0),
  estimated_distance_m NUMERIC(12,2),
  distance_source TEXT,
  consent_record_id UUID REFERENCES consent_records(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE step_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id),
  navigation_session_id UUID REFERENCES navigation_sessions(id) ON DELETE CASCADE,
  activity_session_id UUID REFERENCES activity_sessions(id) ON DELETE CASCADE,
  device_key TEXT NOT NULL,
  event_id UUID NOT NULL,
  cumulative_steps BIGINT,
  step_delta INTEGER NOT NULL CHECK (step_delta >= 0),
  source measurement_source NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (profile_id, device_key, event_id),
  CHECK (
    (navigation_session_id IS NOT NULL AND activity_session_id IS NULL)
    OR
    (navigation_session_id IS NULL AND activity_session_id IS NOT NULL)
  )
);

CREATE TABLE position_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id),
  navigation_session_id UUID REFERENCES navigation_sessions(id) ON DELETE CASCADE,
  activity_session_id UUID REFERENCES activity_sessions(id) ON DELETE CASCADE,
  position GEOMETRY(Point, 4326) NOT NULL,
  accuracy_m NUMERIC(10,2),
  altitude_m NUMERIC(10,2),
  heading_deg NUMERIC(7,2),
  source TEXT NOT NULL CHECK (
    source IN ('gps', 'ble', 'qr', 'manual', 'dead_reckoning')
  ),
  observed_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
```

The `CHECK` on `step_measurements` ensures each event belongs to exactly
one session type. Add application/database validation to ensure the
session belongs to the same profile and campus. Use idempotency keys to
prevent duplicate uploads.

## 12.8 Checkpoint visits, arrival and audit

``` sql
CREATE TABLE checkpoint_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id),
  checkpoint_id UUID NOT NULL REFERENCES checkpoints(id),
  navigation_session_id UUID REFERENCES navigation_sessions(id),
  activity_session_id UUID REFERENCES activity_sessions(id),
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  validation_status TEXT NOT NULL CHECK (
    validation_status IN ('accepted', 'rejected', 'review')
  ),
  validation_reason TEXT,
  device_key TEXT,
  event_id UUID,
  UNIQUE (profile_id, device_key, event_id)
);

CREATE TABLE arrival_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  navigation_session_id UUID NOT NULL REFERENCES navigation_sessions(id) ON DELETE CASCADE,
  destination_location_id UUID NOT NULL REFERENCES campus_locations(id),
  method confirmation_method NOT NULL,
  confidence NUMERIC(5,4),
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_profile_id UUID REFERENCES profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  before_data JSONB,
  after_data JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

## 12.9 Indexes

``` sql
CREATE INDEX idx_buildings_campus ON buildings(campus_id);
CREATE INDEX idx_buildings_footprint ON buildings USING GIST(footprint);
CREATE INDEX idx_locations_point ON campus_locations USING GIST(location_point);
CREATE INDEX idx_nodes_position ON pedestrian_nodes USING GIST(position);
CREATE INDEX idx_edges_geometry ON pedestrian_edges USING GIST(path_geometry);
CREATE INDEX idx_rooms_geometry ON rooms USING GIST(geometry);
CREATE INDEX idx_checkpoints_position ON checkpoints USING GIST(position);
CREATE INDEX idx_sessions_profile_started
  ON navigation_sessions(profile_id, started_at DESC);
CREATE INDEX idx_activity_profile_started
  ON activity_sessions(profile_id, started_at DESC);
CREATE INDEX idx_steps_nav_session
  ON step_measurements(navigation_session_id, recorded_at);
CREATE INDEX idx_steps_activity_session
  ON step_measurements(activity_session_id, recorded_at);
CREATE INDEX idx_position_nav_session
  ON position_observations(navigation_session_id, observed_at);
CREATE INDEX idx_checkpoint_visits_session
  ON checkpoint_visits(navigation_session_id, scanned_at);
```

## 12.10 Schema implementation notes

-   Apply the schema through Alembic migrations.
-   Review cascade deletion carefully; legal and operational retention
    requirements may require soft deletion or anonymization instead.
-   Add triggers or application-level checks for same-campus and
    same-map-version graph integrity.
-   Add constraints to prevent publishing a map version with unapproved
    graph features.
-   Add row-level security if using Supabase directly from clients, but
    route privileged writes through the backend.
-   Never expose database service-role credentials to the mobile app or
    browser.
-   Use a separate analytics pipeline/view for aggregate reporting.
-   Partition high-volume measurement tables only when actual data
    volume warrants it.
-   Define retention and deletion jobs before collecting production
    student movement data.

------------------------------------------------------------------------

# 13. Backend API specification

Use versioned REST endpoints initially. Add WebSockets only for features
that genuinely need live server-pushed updates.

## 13.1 API endpoint inventory

  ------------------------------------------------------------------------------------------------------
  Method                  Endpoint                                               Purpose
  ----------------------- ------------------------------------------------------ -----------------------
  GET                     `/api/v1/campus`                                       List campuses available
                                                                                 to the user

  GET                     `/api/v1/campuses/{campus_id}/map`                     Retrieve published map
                                                                                 manifest

  GET                     `/api/v1/campuses/{campus_id}/locations`               Search destinations

  GET                     `/api/v1/locations/{location_id}`                      Retrieve destination
                                                                                 details

  POST                    `/api/v1/routes/calculate`                             Calculate pedestrian
                                                                                 route

  GET                     `/api/v1/checkpoints/{code}`                           Resolve checkpoint
                                                                                 information where
                                                                                 permitted

  POST                    `/api/v1/checkpoints/scan`                             Validate a QR scan
                                                                                 event

  POST                    `/api/v1/navigation/sessions`                          Start navigation
                                                                                 session

  GET                     `/api/v1/navigation/sessions/{session_id}`             Retrieve session

  PATCH                   `/api/v1/navigation/sessions/{session_id}`             Pause/resume or update
                                                                                 permitted state

  POST                    `/api/v1/navigation/sessions/{session_id}/steps`       Submit step events

  POST                    `/api/v1/navigation/sessions/{session_id}/positions`   Submit position
                                                                                 observations

  POST                    `/api/v1/navigation/sessions/{session_id}/complete`    Complete session

  GET                     `/api/v1/navigation/history`                           Retrieve user's
                                                                                 permitted history

  POST                    `/api/v1/activity/sessions`                            Start activity session

  POST                    `/api/v1/activity/sessions/{id}/steps`                 Submit activity step
                                                                                 events

  POST                    `/api/v1/activity/sessions/{id}/complete`              End activity session

  GET                     `/api/v1/activity/history`                             Retrieve permitted
                                                                                 activity summaries

  GET                     `/api/v1/admin/analytics`                              Authorized aggregate
                                                                                 analytics

  POST                    `/api/v1/admin/map-versions`                           Create map draft

  POST                    `/api/v1/admin/map-versions/{id}/publish`              Publish approved map
                                                                                 version
  ------------------------------------------------------------------------------------------------------

## 13.2 Step event request

``` json
{
  "event_id": "a4e7f3f2-0c77-4f60-96a8-3f4f8a2e1234",
  "device_key": "opaque-installation-id",
  "cumulative_steps": 12450,
  "step_delta": 120,
  "source": "android_step_counter",
  "recorded_at": "2026-12-09T11:50:00Z",
  "metadata": {
    "sensor_available": true,
    "app_version": "1.0.0"
  }
}
```

The backend must authenticate the caller, verify session ownership,
verify that the session is active and correctly scoped, validate the
event, and handle duplicate event IDs idempotently.

The server should not blindly trust a client-supplied cumulative total.
Store the reported observation and apply validation/rate/consistency
rules. Treat measurements as device-reported data, not cryptographic
proof of physical movement.

## 13.3 API conventions

-   JSON request/response bodies.
-   ISO 8601 timestamps in UTC.
-   UUID identifiers.
-   Consistent error envelope.
-   Pagination for history and admin lists.
-   Rate limiting for QR and event ingestion.
-   Idempotency keys for retryable writes.
-   OpenAPI documentation.
-   Correlation/request IDs in logs.
-   Role and campus-scoped authorization.
-   No secrets in client configuration.

------------------------------------------------------------------------

# 14. React Native mobile application design

## 14.1 Main screens

1.  **Welcome / access:** Sign in, continue as guest, privacy summary.
2.  **Campus home:** Map, search, scan checkpoint, nearby destinations.
3.  **Destination search:** Search buildings, rooms, offices and
    facilities.
4.  **Destination details:** Name, building, floor, access information
    and route action.
5.  **Route preview:** Origin, destination, route options and
    accessibility settings.
6.  **Active navigation:** Map, directions, floor transitions, steps and
    route progress.
7.  **QR scanner:** Scan and validate campus checkpoint.
8.  **Session summary:** Steps, estimated distance, duration, checkpoint
    visits and arrival method.
9.  **Activity mode:** Explicit opt-in, status, steps and pause/stop
    controls.
10. **History:** User's permitted navigation/activity summaries.
11. **Settings/privacy:** Permissions, consent, data controls and
    account.

## 14.2 Suggested feature boundaries

-   `auth`
-   `guest-access`
-   `campus-map`
-   `destination-search`
-   `routing`
-   `qr-checkpoints`
-   `navigation-sessions`
-   `step-counting`
-   `activity-mode`
-   `location`
-   `offline-sync`
-   `history`
-   `settings-and-consent`

Keep UI components separate from sensor processing, API calls, routing
state and persistence.

## 14.3 Mobile data flow

1.  User action creates or updates a session.
2.  Native sensor service emits readings.
3.  Typed service normalizes platform-specific readings.
4.  Domain layer validates the reading and calculates a session delta.
5.  Local database stores the event.
6.  UI reads local state and updates the step summary.
7.  Sync worker uploads queued events.
8.  Backend validates and stores the event idempotently.
9.  Local event is marked synchronized after confirmed server
    acceptance.

Do not require a network round-trip for every sensor event. Batch or
throttle uploads while preserving the local event record.

------------------------------------------------------------------------

# 15. Offline-first strategy

The app should remain useful when connectivity is interrupted.

Cache:

-   Published campus map manifest.
-   Outdoor pedestrian graph.
-   Approved building/floor/room directory.
-   Floor-plan assets.
-   QR checkpoint registry data needed for offline resolution.
-   Recently calculated routes.
-   User's active session state.
-   Pending measurement and checkpoint events.

Offline behavior:

1.  Load cached campus data.
2.  Search locally available destinations.
3.  Calculate routes locally if the required graph is cached.
4.  Count steps locally where the native sensor remains available.
5.  Persist events in SQLite.
6.  Queue events for synchronization.
7.  Retry with exponential backoff and jitter.
8.  Use idempotency IDs to prevent duplicate records.
9.  Detect map-version mismatch and request updated data when online.
10. Surface stale-map warnings when necessary.

QR scans made offline should be stored as pending observations. The app
must not display them as server-verified until validation succeeds,
unless the QR uses a locally verifiable signed payload and the
verification design has been implemented.

------------------------------------------------------------------------

# 16. Administration dashboard

The React + TypeScript dashboard should support:

## 16.1 Campus management

-   Create/edit campus record.
-   View campus boundary.
-   Manage buildings and entrances.
-   Manage floors and floor plans.
-   Manage rooms and facilities.
-   Manage pedestrian nodes and edges.
-   Manage stairs, ramps and elevators.
-   Manage restricted/closed routes.

## 16.2 Map quality and publishing

-   Import supported GeoJSON.
-   Review source/provenance.
-   View verification status.
-   Flag incomplete or conflicting data.
-   Validate graph connectivity.
-   Preview route calculations.
-   Create draft map versions.
-   Approve and publish map versions.
-   View map change history.

## 16.3 QR management

-   Create checkpoint.
-   Generate printable QR asset.
-   Associate checkpoint with building/floor/location.
-   Activate/deactivate checkpoint.
-   Record installation and inspection dates.
-   Revoke/replace compromised checkpoint identifiers.

## 16.4 Users and permissions

-   Manage authorized roles.
-   Grant campus-scoped mapping/admin access.
-   Suspend accounts where authorized.
-   Review audit logs.
-   Never expose private student movement records to general
    administrators by default.

## 16.5 Analytics

-   Most searched destinations.
-   Aggregate route usage.
-   Aggregate checkpoint scans.
-   Session completion rate.
-   Aggregate step totals only where appropriate.
-   Map coverage and data-quality status.

Analytics must apply minimum cohort thresholds and aggregation controls
where needed to reduce the risk of identifying individuals.

------------------------------------------------------------------------

# 17. Security, privacy and governance

Movement information can be sensitive. Privacy and access controls must
be designed before a student pilot.

## 17.1 Principles

-   Collect the minimum data needed for each feature.
-   Separate step-count permission from precise-location permission.
-   Make on-campus activity mode opt-in.
-   Make continuous location tracking a separate opt-in feature if ever
    introduced.
-   Allow users to pause or disable optional tracking.
-   Explain what is collected, why, when, and for how long.
-   Restrict individual history to the user and specifically authorized
    roles.
-   Prefer aggregate analytics for institutional reporting.
-   Define retention and deletion schedules.
-   Protect data in transit and at rest.
-   Keep administrative changes auditable.

## 17.2 Access control

  -----------------------------------------------------------------------
  Role                                Access
  ----------------------------------- -----------------------------------
  Guest                               Public map, approved destinations
                                      and guest navigation

  Student                             Public campus data and own
                                      permitted history

  Staff                               Approved campus information and own
                                      permitted history

  Mapping operator                    Assigned map editing and
                                      verification

  Campus administrator                Campus data publishing and
                                      authorized operational reports

  System administrator                Platform configuration and security
                                      operations
  -----------------------------------------------------------------------

Role checks must be enforced by the backend, not only hidden in the UI.

## 17.3 Security controls

-   HTTPS for all network traffic.
-   Secure token storage using platform-secure storage.
-   Short-lived access tokens and refresh-token rotation where
    supported.
-   Server-side authorization and campus scoping.
-   Database least privilege.
-   Row-level security where direct database access is used.
-   No service-role key in mobile or browser bundles.
-   Input validation and output encoding.
-   Rate limiting and abuse monitoring.
-   QR checkpoint validation and replay controls as appropriate.
-   Audit logging for sensitive administration.
-   Encrypted backups and restore tests.
-   Dependency scanning and secret scanning.
-   Defined incident response procedure.

## 17.4 Retention policy decisions required before pilot

The university/project owner must approve:

-   How long raw step events are retained.
-   How long position observations are retained.
-   Whether navigation session history is retained and for how long.
-   Whether guests' session records are deleted automatically.
-   How users revoke consent.
-   How deletion requests are handled.
-   Who can access aggregated analytics.
-   Whether any data is used for research, and under what approval.

Do not invent a retention period in code. Make it a documented,
configurable policy approved by the institution.

------------------------------------------------------------------------

# 18. Testing and acceptance strategy

## 18.1 Step-count tests

Test against manually counted steps on a representative device matrix.

  -----------------------------------------------------------------------
  Test                                Expected behavior
  ----------------------------------- -----------------------------------
  100 manually counted steps          Compare measured count with
                                      reference

  500 manually counted steps          Measure accumulated error

  Normal walking                      Detect steps consistently

  Running                             Characterize behavior and error

  Standing still                      No meaningful step increase

  Sitting and moving phone            Minimize false positives

  Phone in pocket                     Validate

  Phone in hand                       Validate

  Screen locked                       Verify actual platform behavior

  App backgrounded                    Verify actual platform behavior

  App restarted                       Recover active session correctly

  Device rebooted                     Re-baseline counter safely

  Permission denied                   Explain unavailable feature and
                                      continue navigation

  Sensor absent                       Graceful fallback or disable step
                                      feature
  -----------------------------------------------------------------------

Proposed initial target: step-count error within 5% in controlled
walking tests. This is a target to validate, not a guaranteed sensor
property.

## 18.2 Navigation tests

-   Main entrance to each priority destination.
-   Outdoor route around every mapped building.
-   Building entrance to ground-floor room.
-   Ground floor to upper floor.
-   Staircase and elevator alternatives.
-   Step-free route.
-   Restricted or closed path.
-   Wrong turn and reroute.
-   GPS unavailable.
-   QR scan at start and destination.
-   Offline navigation with cached graph.
-   Map version update.
-   Guest route to public destination.
-   Attempt to route to a restricted destination.

Every route used for acceptance must be physically walked and recorded
as valid or invalid.

## 18.3 QR tests

-   Valid active QR.
-   Unknown QR.
-   Inactive/revoked QR.
-   Malformed QR.
-   Repeated scan.
-   Duplicate event upload.
-   Scan without network.
-   Scan associated with wrong campus.
-   Expired/rotated token where implemented.
-   Printed QR damaged or partially obscured.

## 18.4 API/database tests

-   Authentication and role enforcement.
-   Cross-user session access denial.
-   Cross-campus access denial.
-   Duplicate event idempotency.
-   Out-of-order event handling.
-   Sensor reset handling.
-   Invalid negative step delta.
-   Invalid timestamps.
-   Session ownership validation.
-   Map-version consistency.
-   Graph connectivity and route correctness.
-   Retention/deletion jobs.
-   Backup and restore.

## 18.5 Proposed acceptance targets

  -----------------------------------------------------------------------
  Metric                              Initial target
  ----------------------------------- -----------------------------------
  Controlled step-count error         Within 5% on selected test devices

  Valid QR scan success               At least 99% under defined test
                                      conditions

  Registered destination retrieval    100% of approved test destinations

  Route validity                      All approved acceptance routes
                                      physically walkable

  Offline map access                  Available after successful download

  Event synchronization               No duplicate stored events after
                                      retries

  Unauthorized access                 No access to another user's private
                                      sessions

  Critical crash rate                 No known reproducible critical
                                      crash at pilot sign-off
  -----------------------------------------------------------------------

Targets must be measured and reported with device, environment, test
sample size and methodology.

------------------------------------------------------------------------

# 19. Development roadmap and execution plan

The proposed programme is 12 weeks for an initial MVP, assuming a small
focused team, timely university access to maps/floor plans, and a
limited first acceptance area. Full indoor detail for every room may
require a longer mapping workstream and should not be assumed complete
merely because the software is ready.

## Phase 0 --- Project setup and discovery

**Timing:** Week 1

Tasks: - Confirm product owner and university sponsor. - Confirm campus
access and survey permission. - Request existing maps, floor plans, room
lists and building access details. - Confirm privacy and consent
requirements. - Confirm target Android/iOS versions and device test
matrix. - Create repository, issue tracker and coding standards. - Write
initial product requirements and architecture decision records.

Deliverables: - Approved scope. - Stakeholder list. - Source-map
inventory. - Privacy requirements. - Repository initialized. - Risk
register.

## Phase 1 --- Campus survey and GIS foundation

**Timing:** Weeks 1--3 (can overlap with software setup)

Tasks: - Inspect existing campus map and floor-plan sources. - Establish
GIS project and coordinate reference systems. - Verify campus
boundary. - Digitize building footprints. - Record entrances and
exits. - Survey pedestrian paths and intersections. - Collect
building/floor/room inventory. - Survey stairs, ramps, elevators and
access restrictions. - Create QR checkpoint plan. - Validate initial
paths by walking them.

Deliverables: - Initial GeoJSON dataset. - QGIS project. - Campus
feature register. - Indoor floor-plan inventory. - Survey issue log. -
Verified pilot-area pedestrian graph.

## Phase 2 --- Backend and database foundation

**Timing:** Weeks 2--4

Tasks: - Create FastAPI modular monolith. - Configure PostgreSQL and
PostGIS. - Add Alembic migrations. - Implement authentication
integration. - Implement guest identity/session flow. - Implement
campus/building/location APIs. - Implement map-version model. -
Implement role and campus-scoped authorization. - Add audit logging and
API documentation. - Add automated tests and CI checks.

Deliverables: - Running development API. - Initial database
migrations. - Authentication and guest flow. - Campus/location API. -
OpenAPI documentation.

## Phase 3 --- Routing engine and map services

**Timing:** Weeks 4--6

Tasks: - Import approved pilot GIS data. - Build graph nodes and
edges. - Validate graph topology and connectivity. - Implement A\*
routing. - Implement Dijkstra baseline tests. - Add accessibility
filters. - Return route geometry and instructions. - Implement map
manifest and version endpoint. - Add route integration tests. -
Physically walk calculated routes.

Deliverables: - Working routing API. - Route validation report. -
Published pilot map version. - Destination search API.

## Phase 4 --- React Native application foundation

**Timing:** Weeks 4--7

Tasks: - Initialize React Native + TypeScript application. - Configure
navigation and design system. - Implement registered and guest entry. -
Implement campus map screen. - Implement destination search. - Implement
route preview and navigation screens. - Integrate QR scanning. -
Integrate API client and local persistence. - Implement permission
explanations and consent UI.

Deliverables: - Android/iOS development builds. - Guest and registered
access. - Campus map and destination search. - QR checkpoint scanning. -
Route preview/navigation UI.

## Phase 5 --- Step counting and activity modes

**Timing:** Weeks 7--9

Tasks: - Evaluate maintained React Native pedometer packages. -
Implement Android native step adapter. - Implement iOS Core Motion
adapter. - Define typed normalized sensor event contract. - Implement
navigation-session step mode. - Implement separate on-campus activity
mode. - Implement permission and availability handling. - Implement
local event persistence. - Implement session baseline/reset logic. -
Test app background, restart and device reboot behavior.

Deliverables: - Cross-platform step-count service. - Session step
measurement. - Separate activity mode. - Device test report. -
Documented platform limitations.

## Phase 6 --- Offline support and administration dashboard

**Timing:** Weeks 8--10

Tasks: - Cache published map manifest and graph. - Cache destination
directory and required floor plans. - Implement SQLite event queue. -
Implement idempotent synchronization. - Implement map-version update
flow. - Build admin dashboard. - Implement building/floor/room
management. - Implement graph/checkpoint management. - Implement
draft/review/publish workflow. - Implement QR asset generation and
checkpoint register.

Deliverables: - Offline-capable pilot app. - Admin dashboard. - Map
publishing workflow. - QR management workflow.

## Phase 7 --- QA, field pilot and deployment

**Timing:** Weeks 10--12

Tasks: - Run step-count device matrix. - Run QR and API test suite. -
Physically walk acceptance routes. - Test indoor floor transitions. -
Test guest and registered permissions. - Test offline operation and
synchronization. - Perform security and privacy review. - Test backup
and restore. - Train mapping/admin operators. - Run controlled student
pilot. - Collect defects and prioritize fixes. - Approve production
release.

Deliverables: - QA and field validation report. - Approved map
version. - Pilot release. - Admin/user guide. - Operational runbook. -
Post-pilot improvement backlog.

------------------------------------------------------------------------

# 20. Development backlog

Priorities:

-   **P0:** Required for the first usable pilot.
-   **P1:** Important for a reliable MVP; may follow the first vertical
    slice.
-   **P2:** Future enhancement.

## Epic A --- Project foundation

  ------------------------------------------------------------------------
  ID                Task               Priority          Acceptance
                                                         criteria
  ----------------- ------------------ ----------------- -----------------
  A-01              Create monorepo    P0                Mobile, admin,
                                                         API, packages and
                                                         docs initialized

  A-02              Configure          P0                CI runs checks on
                    lint/format/type                     pull requests
                    checks                               

  A-03              Configure          P0                No secrets
                    environment                          committed;
                    variables                            `.env.example`
                                                         exists

  A-04              Configure CI       P0                Tests and build
                                                         checks run
                                                         automatically

  A-05              Create             P1                Key technical
                    architecture                         decisions
                    decision records                     documented
  ------------------------------------------------------------------------

## Epic B --- GIS and campus data

  -----------------------------------------------------------------------------------
  ID                Task                     Priority          Acceptance criteria
  ----------------- ------------------------ ----------------- ----------------------
  B-01              Collect existing maps    P0                Source inventory
                                                               documented

  B-02              Establish QGIS           P0                Project and CRS
                    project/CRS                                documented

  B-03              Verify campus boundary   P0                Boundary field-checked
                                                               and approved

  B-04              Digitize building        P0                Buildings have stable
                    footprints                                 IDs and status

  B-05              Survey entrances/exits   P0                Each pilot building
                                                               has verified access
                                                               nodes

  B-06              Digitize outdoor paths   P0                Walkable graph can be
                                                               generated

  B-07              Collect floor plans      P0                Source and
                                                               scale/orientation
                                                               documented

  B-08              Map floors and rooms     P0                Approved rooms have
                                                               floor/building
                                                               associations

  B-09              Map                      P0                Floor transitions
                    stairs/ramps/elevators                     represented

  B-10              Field-validate routes    P0                Acceptance routes
                                                               physically walked

  B-11              Define map versioning    P0                Draft/review/publish
                                                               lifecycle works

  B-12              Expand GIS QA rules      P1                Invalid
                                                               geometry/topology is
                                                               flagged
  -----------------------------------------------------------------------------------

## Epic C --- Database and backend

  -----------------------------------------------------------------------------------
  ID                Task              Priority          Acceptance criteria
  ----------------- ----------------- ----------------- -----------------------------
  C-01              Provision PostGIS P0                Spatial database available

  C-02              Create Alembic    P0                Schema reproducible from
                    migrations                          migrations

  C-03              Implement         P0                Registered identity validated
                    authentication                      
                    integration                         

  C-04              Implement guest   P0                Guest can access public
                    sessions                            endpoints only

  C-05              Implement         P0                Cross-role and cross-campus
                    role/campus                         tests pass
                    authorization                       

  C-06              Implement         P0                Approved data searchable
                    campus/location                     
                    APIs                                

  C-07              Implement map     P0                Client receives published
                    manifest API                        version

  C-08              Implement QR      P0                Valid/invalid/revoked QR
                    validation API                      behavior tested

  C-09              Implement         P0                Start/pause/resume/complete
                    navigation                          lifecycle works
                    session APIs                        

  C-10              Implement         P0                Ownership, validation and
                    measurement                         idempotency enforced
                    ingestion                           

  C-11              Implement routing P0                Valid route returned for test
                    API                                 pairs

  C-12              Implement audit   P0                Sensitive admin changes
                    logging                             recorded

  C-13              Implement         P1                Reports do not expose private
                    aggregate                           user histories
                    analytics                           

  C-14              Implement         P0                Approved policy can be
                    retention jobs                      enforced
  -----------------------------------------------------------------------------------

## Epic D --- Routing engine

  ----------------------------------------------------------------------------
  ID                Task              Priority          Acceptance criteria
  ----------------- ----------------- ----------------- ----------------------
  D-01              Define graph data P0                Nodes/edges schema
                    contract                            documented

  D-02              Import graph from P0                Approved GIS data
                    GIS                                 generates graph

  D-03              Validate graph    P0                Disconnected/invalid
                    connectivity                        edges flagged

  D-04              Implement A\*     P0                Route returned for
                                                        connected test nodes

  D-05              Implement         P0                A\* cost checked
                    Dijkstra test                       against baseline
                    baseline                            

  D-06              Implement         P1                Step-free routes
                    accessibility                       exclude stairs
                    filters                             

  D-07              Implement floor   P0                Route can move between
                    transitions                         floors

  D-08              Generate          P1                Instructions align
                    navigation                          with route geometry
                    instructions                        

  D-09              Implement route   P1                Updated origin can
                    recalculation                       produce new route
  ----------------------------------------------------------------------------

## Epic E --- React Native mobile

  ------------------------------------------------------------------------
  ID                Task               Priority          Acceptance
                                                         criteria
  ----------------- ------------------ ----------------- -----------------
  E-01              Initialize React   P0                Android/iOS
                    Native TypeScript                    builds run
                    app                                  

  E-02              Implement app      P0                Main screens
                    navigation                           reachable

  E-03              Implement guest    P0                Guest can use
                    entry                                public features

  E-04              Implement          P0                Authenticated
                    registered sign-in                   user can access
                                                         permitted
                                                         features

  E-05              Implement map      P0                Published map
                    screen                               renders

  E-06              Implement          P0                Approved
                    destination search                   destinations
                                                         searchable

  E-07              Implement route    P0                Route geometry
                    preview                              and details
                                                         visible

  E-08              Implement active   P0                Instructions and
                    navigation UI                        route visible

  E-09              Implement QR       P0                Checkpoint scan
                    scanner                              resolves
                                                         correctly

  E-10              Implement          P0                User can control
                    consent/settings                     optional
                                                         measurement

  E-11              Implement session  P0                Steps and
                    summary                              distance sources
                                                         clearly labelled

  E-12              Implement history  P1                User sees only
                                                         own permitted
                                                         records
  ------------------------------------------------------------------------

## Epic F --- Sensors and movement

  -----------------------------------------------------------------------
  ID                Task              Priority          Acceptance
                                                        criteria
  ----------------- ----------------- ----------------- -----------------
  F-01              Evaluate native   P0                Compatibility
                    pedometer                           decision recorded
                    packages                            

  F-02              Implement Android P0                Supported Android
                    adapter                             device reports
                                                        readings

  F-03              Implement iOS     P0                Supported iPhone
                    adapter                             reports readings

  F-04              Normalize sensor  P0                Common typed
                    events                              event contract

  F-05              Implement session P0                Session delta
                    baseline                            calculated
                                                        correctly

  F-06              Handle            P0                Counter reset
                    reboot/reset                        does not create
                                                        negative/huge
                                                        delta

  F-07              Implement         P0                Steps counted
                    navigation step                     only when enabled
                    mode                                and session
                                                        active

  F-08              Implement         P1                Separate consent
                    activity mode                       and lifecycle

  F-09              Implement         P1                Source and
                    distance estimate                   assumptions shown

  F-10              Test background   P0                Platform
                    behavior                            limitations
                                                        documented

  F-11              Measure battery   P1                Results recorded
                    impact                              on device matrix
  -----------------------------------------------------------------------

## Epic G --- Offline and synchronization

  -----------------------------------------------------------------------
  ID                Task              Priority          Acceptance
                                                        criteria
  ----------------- ----------------- ----------------- -----------------
  G-01              Add SQLite        P1                Local schema and
                    storage                             migrations work

  G-02              Cache map         P1                Previously
                    manifest/data                       downloaded map
                                                        opens offline

  G-03              Cache destination P1                Cached
                    directory                           destinations
                                                        searchable

  G-04              Store pending     P1                Events survive
                    events                              app restart

  G-05              Implement sync    P1                Pending events
                    worker                              upload when
                                                        online

  G-06              Implement         P0                Retry does not
                    idempotency                         create duplicate
                                                        events

  G-07              Handle map        P1                User notified and
                    version mismatch                    update requested
  -----------------------------------------------------------------------

## Epic H --- Admin dashboard

  -------------------------------------------------------------------------
  ID                Task                Priority          Acceptance
                                                          criteria
  ----------------- ------------------- ----------------- -----------------
  H-01              Initialize React    P0                Dashboard builds
                    admin app                             and authenticates

  H-02              Implement           P0                Authorized admin
                    campus/building                       can edit records
                    management                            

  H-03              Implement           P0                Room associations
                    floor/room                            validated
                    management                            

  H-04              Implement graph     P0                Nodes/edges can
                    management workflow                   be reviewed

  H-05              Implement           P0                QR checkpoints
                    checkpoint                            created and
                    management                            revoked

  H-06              Implement map       P0                Only approved map
                    review/publishing                     can be published

  H-07              Implement audit     P1                Admin actions
                    viewer                                reviewable

  H-08              Implement aggregate P1                Privacy-safe
                    analytics                             summary available
  -------------------------------------------------------------------------

## Epic I --- QA, security and deployment

  --------------------------------------------------------------------------
  ID                Task                 Priority          Acceptance
                                                           criteria
  ----------------- -------------------- ----------------- -----------------
  I-01              Unit tests           P0                Core business
                                                           logic covered

  I-02              API integration      P0                Auth, routing, QR
                    tests                                  and session tests
                                                           pass

  I-03              Mobile device matrix P0                Supported devices
                                                           tested

  I-04              Field route tests    P0                Acceptance routes
                                                           walked

  I-05              Permission-denial    P0                App degrades
                    tests                                  safely

  I-06              Security review      P0                No known critical
                                                           authorization
                                                           issue

  I-07              Backup/restore test  P0                Recovery
                                                           procedure
                                                           demonstrated

  I-08              Monitoring/logging   P1                Errors and
                                                           service health
                                                           observable

  I-09              Pilot training       P0                Admins/mappers
                                                           can operate
                                                           workflows

  I-10              Release checklist    P0                Sign-off evidence
                                                           recorded
  --------------------------------------------------------------------------

------------------------------------------------------------------------

# 21. Team structure and responsibilities

A small team can combine roles, but each workstream needs an accountable
owner.

  -----------------------------------------------------------------------
  Role                                Responsibilities
  ----------------------------------- -----------------------------------
  Product / Project Lead              Scope, stakeholders, priorities,
                                      approvals and delivery

  GIS / Mapping Engineer              QGIS, surveys, GeoJSON, indoor
                                      mapping and map QA

  Backend Engineer                    FastAPI, PostGIS, APIs, routing,
                                      authorization and data integrity

  React Native Engineer               Mobile app, QR, native sensors,
                                      offline behavior and UI

  Admin / Frontend Engineer           React dashboard and mapping
                                      administration workflows

  QA / Field Tester                   Device tests, route walks, QR
                                      tests, defect reports and
                                      acceptance
  -----------------------------------------------------------------------

Suggested ownership:

-   GIS engineer owns source and approved geographic data.
-   Backend engineer owns authoritative database and API contracts.
-   Mobile engineer owns sensor adapters and mobile lifecycle behavior.
-   Product lead obtains university approvals and resolves access/data
    dependencies.
-   QA tester signs off physical route and device validation.

------------------------------------------------------------------------

# 22. Risks, dependencies and mitigations

  ------------------------------------------------------------------------
  Risk / dependency       Impact                  Mitigation
  ----------------------- ----------------------- ------------------------
  No accurate campus      Indoor mapping delayed  Request plans early;
  floor plans                                     field-survey and
                                                  digitize

  Incorrect building      Invalid routes          Verify entrances
  entrances                                       physically

  Incomplete pedestrian   Routing failure         Connectivity validation
  graph                                           and route walks

  Different phone sensor  Step-count variation    Device matrix and
  quality                                         transparent limitations

  Background restrictions Missing sensor updates  Native testing; do not
                                                  promise unsupported
                                                  behavior

  GPS inaccuracy indoors  Wrong location estimate QR/indoor checkpoints;
                                                  label estimates

  QR code damage or       Checkpoint failure      Inspection process and
  replacement                                     revocation/replacement

  Weak connectivity       Failed live requests    Offline cache and sync
                                                  queue

  Guest abuse             API/QR misuse           Rate limits and
                                                  restricted guest scope

  Privacy concerns        Loss of trust /         Consent, minimization
                          deployment blocker      and approved retention
                                                  policy

  Map changes             Stale routes            Map versioning and
                                                  controlled publishing

  Scope too broad         Delayed release         Prioritize vertical
                                                  slice and publish
                                                  buildings progressively

  Package incompatibility Mobile integration      Verify React Native
                          delays                  native dependencies
                                                  early
  ------------------------------------------------------------------------

------------------------------------------------------------------------

# 23. Release strategy

Do not wait until every internal room has been surveyed before proving
the system. However, do not label unmapped areas as fully navigable.

Recommended rollout:

### Internal prototype

-   Small verified outdoor area.
-   One mapped building.
-   A small set of destinations.
-   QR checkpoints.
-   Step counting on selected devices.
-   Basic admin tools.

### Controlled campus pilot

-   Full verified outdoor pedestrian network.
-   All buildings represented.
-   Priority buildings with verified indoor floors/rooms.
-   Registered and guest access.
-   Navigation sessions and step modes.
-   Field-tested routes and privacy review.

### Campus-wide release

-   All intended buildings/floors/rooms verified and published.
-   Operational QR maintenance process.
-   Device compatibility statement.
-   Offline map coverage.
-   Admin training.
-   Monitoring, backups and support process.

### Expansion

-   BLE/UWB pilot if needed.
-   Advanced indoor positioning.
-   Additional campuses.
-   Aggregate campus movement insights under approved governance.

------------------------------------------------------------------------

# 24. Definition of done

A feature is not complete merely because the UI is implemented.

A feature is done when:

-   Requirements and acceptance criteria are documented.
-   API/database changes are migrated and tested.
-   Authorization is enforced server-side.
-   Error and offline states are handled.
-   Unit/integration tests pass.
-   Relevant device or field tests pass.
-   Accessibility and privacy implications are reviewed.
-   Documentation is updated.
-   Monitoring/logging is in place where appropriate.
-   Product owner accepts the behavior.

A route is not production-ready until it has been physically validated.
A step-counting feature is not production-ready until it has been tested
on real devices and its limitations are documented.

------------------------------------------------------------------------

# 25. Immediate execution checklist

The first actions should be:

-   [ ] Appoint product owner and technical owners.
-   [ ] Obtain university permission for mapping and QR installation.
-   [ ] Request existing campus map, building plans and room directory.
-   [ ] Confirm all buildings and indoor areas included in the intended
    scope.
-   [ ] Establish QGIS project and coordinate reference system.
-   [ ] Conduct a physical survey of the marked campus area.
-   [ ] Create the first verified building and entrance register.
-   [ ] Select the initial React Native version and validate
    map/QR/pedometer packages.
-   [ ] Create the monorepo and CI pipeline.
-   [ ] Provision development PostgreSQL + PostGIS.
-   [ ] Implement campus/location schema and map versioning.
-   [ ] Build one end-to-end route from a known QR checkpoint to a
    verified destination.
-   [ ] Validate Android and iOS step counting on physical devices.
-   [ ] Review consent, guest access and retention before collecting
    real user data.

------------------------------------------------------------------------

# 26. Final engineering recommendation

Build a reliable vertical slice before expanding every feature:

1.  Survey and verify one campus entrance, one outdoor route, one
    building entrance, one indoor floor and a few rooms.
2.  Digitize those features in QGIS and load them into PostGIS.
3.  Build the pedestrian graph and validate A\* routes against Dijkstra.
4.  Build the React Native app with guest and registered access.
5.  Scan a QR checkpoint and calculate a route.
6.  Start a navigation session and count steps using native Android/iOS
    APIs.
7.  Confirm arrival with a destination QR code.
8.  Store the session and synchronize it safely.
9.  Manage the locations and checkpoints through the admin dashboard.
10. Test the complete journey with real users and devices.

Once this vertical slice works, expand the verified campus dataset
building by building.

The most valuable long-term asset is not the mobile app itself. It is
the verified, versioned digital representation of the campus and its
pedestrian network. That dataset, combined with reusable routing,
checkpoint and movement services, can become a platform that supports
other universities.

**The system should be judged by whether a new student can reliably find
a real destination---not by the number of screens, technologies or
sensors it contains.**

------------------------------------------------------------------------

# Appendix A --- Key technical references

-   React Native documentation:
    https://reactnative.dev/docs/getting-started
-   Android motion sensors:
    https://developer.android.com/develop/sensors-and-location/sensors/sensors_motion
-   Apple Core Motion:
    https://developer.apple.com/documentation/coremotion
-   Apple CMPedometer:
    https://developer.apple.com/documentation/coremotion/cmpedometer
-   PostgreSQL: https://www.postgresql.org/docs/
-   PostGIS: https://postgis.net/documentation/
-   QGIS documentation: https://docs.qgis.org/
-   MapLibre: https://maplibre.org/
-   FastAPI: https://fastapi.tiangolo.com/
-   GeoJSON specification: https://www.rfc-editor.org/rfc/rfc7946

## Appendix B --- Open decisions requiring institutional approval

The architecture is finalized at the high level, but the following
operational decisions must be confirmed before production:

1.  The university's approved identity provider and student account
    verification method.
2.  Which destinations are public to guests and which are restricted.
3.  The authoritative campus boundary and the exact
    buildings/floors/rooms to publish.
4.  The university-approved privacy notice, consent wording and data
    retention periods.
5.  The supported Android/iOS device and OS version matrix.
6.  The QR checkpoint installation and maintenance owner.
7.  The map approval/publishing authority.
8.  Hosting region, backup policy, incident response and support
    ownership.
9.  Whether on-campus activity mode needs any location/geofence
    functionality at all.
10. Whether future BLE/UWB deployment is justified by pilot evidence.

These are deployment dependencies, not reasons to delay the initial
mapping and vertical-slice work.
