import type { GeographicCoordinate } from "./localProjection";

const EARTH_RADIUS_M = 6_371_000;

function segmentLengthM(first: GeographicCoordinate, second: GeographicCoordinate) {
  const firstLatitude = (first[1] * Math.PI) / 180;
  const secondLatitude = (second[1] * Math.PI) / 180;
  const deltaLatitude = secondLatitude - firstLatitude;
  const deltaLongitude = ((second[0] - first[0]) * Math.PI) / 180;
  const haversine =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(deltaLongitude / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(haversine));
}

export type SimulatedWalkSample = {
  coordinate: GeographicCoordinate;
  routeProgressM: number;
  noiseM: number;
};

export function createSimulatedWalk(
  route: readonly GeographicCoordinate[],
  spacingM = 20,
  seed = 0x5eed1234,
): SimulatedWalkSample[] {
  if (route.length < 2) {
    throw new Error("A simulated walk requires at least two route coordinates.");
  }
  if (!Number.isFinite(spacingM) || spacingM <= 0) {
    throw new Error("Simulated walk spacing must be a positive distance.");
  }

  const lengths = route.slice(1).map((point, index) =>
    segmentLengthM(route[index], point),
  );
  const cumulative = [0];
  for (const length of lengths) {
    cumulative.push(cumulative[cumulative.length - 1] + length);
  }
  const totalDistanceM = cumulative[cumulative.length - 1];
  if (totalDistanceM <= 0) {
    throw new Error("A simulated walk route must have nonzero length.");
  }

  let state = seed >>> 0;
  const random = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
  const distances: number[] = [];
  for (let distance = 0; distance < totalDistanceM; distance += spacingM) {
    distances.push(distance);
  }
  if (distances.at(-1) !== totalDistanceM) distances.push(totalDistanceM);

  return distances.map((routeProgressM) => {
    let segmentIndex = 0;
    while (
      segmentIndex < lengths.length - 1 &&
      cumulative[segmentIndex + 1] < routeProgressM
    ) {
      segmentIndex += 1;
    }
    const segmentLength = lengths[segmentIndex];
    const fraction = segmentLength
      ? (routeProgressM - cumulative[segmentIndex]) / segmentLength
      : 0;
    const start = route[segmentIndex];
    const end = route[segmentIndex + 1];
    const latitude = start[1] + (end[1] - start[1]) * fraction;
    const longitude = start[0] + (end[0] - start[0]) * fraction;
    const latitudeScale = 111_320;
    const longitudeScale = latitudeScale * Math.cos((latitude * Math.PI) / 180);
    const deltaEast = (end[0] - start[0]) * longitudeScale;
    const deltaNorth = (end[1] - start[1]) * latitudeScale;
    const headingLength = Math.hypot(deltaEast, deltaNorth);
    const noiseM = 5 + random() * 5;
    const side = random() < 0.5 ? -1 : 1;
    const noiseEast = headingLength ? (-deltaNorth / headingLength) * noiseM * side : 0;
    const noiseNorth = headingLength ? (deltaEast / headingLength) * noiseM * side : 0;
    return {
      coordinate: [
        longitude + noiseEast / longitudeScale,
        latitude + noiseNorth / latitudeScale,
      ] as const,
      routeProgressM,
      noiseM,
    };
  });
}
