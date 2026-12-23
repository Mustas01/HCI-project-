export type GeographicCoordinate = readonly [
  longitude: number,
  latitude: number,
];

export type LocalPoint = {
  x: number;
  y: 0;
  z: number;
  northing: number;
};

type GeometryFeature = {
  geometry: { coordinates: unknown } | null;
};

function collectPositions(value: unknown, output: GeographicCoordinate[]): void {
  if (!Array.isArray(value)) return;
  if (
    value.length >= 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  ) {
    output.push([value[0], value[1]]);
    return;
  }
  value.forEach((item) => collectPositions(item, output));
}

export function createLocalProjection(features: readonly GeometryFeature[]) {
  const positions: GeographicCoordinate[] = [];
  for (const feature of features) {
    if (feature.geometry) {
      collectPositions(feature.geometry.coordinates, positions);
    }
  }
  if (positions.length === 0) {
    throw new Error("Cannot project campus features without coordinates.");
  }

  const longitudes = positions.map(([longitude]) => longitude);
  const latitudes = positions.map(([, latitude]) => latitude);
  const originLongitude =
    (Math.min(...longitudes) + Math.max(...longitudes)) / 2;
  const originLatitude = (Math.min(...latitudes) + Math.max(...latitudes)) / 2;
  const metresPerDegreeEast =
    111_320 * Math.cos((originLatitude * Math.PI) / 180);
  const metresPerDegreeNorth = 110_574;

  return {
    origin: [originLongitude, originLatitude] as GeographicCoordinate,
    project([longitude, latitude]: GeographicCoordinate): LocalPoint {
      const x = (longitude - originLongitude) * metresPerDegreeEast;
      const northing = (latitude - originLatitude) * metresPerDegreeNorth;
      return { x, y: 0, z: -northing, northing };
    },
  };
}
