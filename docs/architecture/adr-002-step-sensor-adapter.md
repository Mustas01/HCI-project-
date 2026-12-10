# ADR 002: Use Expo Pedometer behind a typed service

- Status: Accepted for the development vertical slice
- Decision date: 2026-12-09

## Context

The mobile app needs a shared step interface while targeting the Expo SDK
and React Native versions recorded in `apps/mobile/package.json`. Native
platform APIs must not leak into navigation business logic, and step
permission must remain independent from camera and location permission.

## Decision

Use the Expo SDK-matched `expo-sensors` Pedometer package, wrapped by
`StepSensorService`. The adapter checks both sensor availability and
permission, and translates native readings to the locating engine's
typed `StepReading`. Android uses the OS step counter and iOS uses
`CMPedometer`; navigation stays usable when a sensor is absent or access
is denied.

## Consequences

- The package version is selected through `npx expo install` for the
  project's SDK; the app does not directly bind business logic to Kotlin
  or Swift.
- The Expo adapter reports OS cumulative counts and keeps step-derived
  distance separate from graph progress.
- Expo Pedometer updates stop in the background. Pause/resume and device
  behavior require native-device testing; this limitation is displayed
  in the activity experience.
- This decision does not imply that a physical device or iOS build was
  tested. See the [verification report](../testing/test-report.md).
