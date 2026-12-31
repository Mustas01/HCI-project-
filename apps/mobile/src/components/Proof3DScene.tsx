import { useEffect, useMemo, useRef } from "react";
import {
  BufferGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
} from "three";

import {
  createLocalProjection,
  type GeographicCoordinate,
} from "@lku/campus-data";
import { useFrame, useThree } from "@react-three/fiber";
import { colors } from "../theme/tokens";
import type { MapManifest } from "../types/api";
import {
  proofCameraPresets,
  type ProofCameraPreset,
} from "./proofCameraPresets";

export const proof3DLayerList = [
  "campus ground plane",
  "campus boundary polygon",
  "parking polygon",
  "white footpath, ramp, stair, and connector ribbons with paved casing",
  "extruded building footprints",
  "deterministic tree InstancedMesh",
  "outlined route ribbon with walked and remaining colors",
  "user arrow and accuracy disc",
  "destination pin",
  "projected building labels",
  "hemisphere and directional lights",
  "scene fog and horizon haze",
  "gate markers (intentionally deferred to gate selection)",
] as const;

function readPosition(value: unknown): GeographicCoordinate {
  if (
    !Array.isArray(value) ||
    typeof value[0] !== "number" ||
    typeof value[1] !== "number"
  ) {
    throw new Error("Building footprint contains an invalid coordinate.");
  }
  return [value[0], value[1]];
}

function readRing(value: unknown): GeographicCoordinate[] {
  if (!Array.isArray(value)) {
    throw new Error("Building footprint contains an invalid polygon ring.");
  }
  return value.map(readPosition);
}

function readPolygonRings(value: unknown): GeographicCoordinate[][] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("Building footprint contains no polygon rings.");
  }
  return value.map(readRing);
}

function readPolygons(
  feature: MapManifest["buildings"][number],
): GeographicCoordinate[][][] {
  const geometry = feature.geometry;
  if (!geometry) {
    throw new Error("Building footprint geometry is missing.");
  }
  if (geometry.type === "Polygon") {
    return [readPolygonRings(geometry.coordinates)];
  }
  if (geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)) {
    return geometry.coordinates.map(readPolygonRings);
  }
  throw new Error(`Unsupported building footprint geometry: ${geometry.type}`);
}

function projectionForManifest(manifest: MapManifest) {
  return createLocalProjection([
    ...manifest.campus_boundary,
    ...manifest.buildings,
    ...manifest.facilities,
    ...manifest.entrances,
  ]);
}

export function getProof3DCenter(
  manifest: MapManifest,
  routeCoordinates: readonly GeographicCoordinate[] = [],
): readonly [x: number, y: number, z: number] {
  const projection = projectionForManifest(manifest);
  const points =
    routeCoordinates.length > 1
      ? routeCoordinates.map((point) => projection.project(point))
      : [
          ...manifest.campus_boundary,
          ...manifest.buildings,
          ...manifest.facilities,
        ].flatMap((feature) =>
          polygonRings(feature)
            .flat()
            .map((point) => projection.project(point)),
        );
  if (points.length === 0) {
    throw new Error("Cannot frame the 3D proof without building footprints.");
  }
  const eastings = points.map((point) => point.x);
  const northings = points.map((point) => point.northing);
  return [
    (Math.min(...eastings) + Math.max(...eastings)) / 2,
    0,
    -((Math.min(...northings) + Math.max(...northings)) / 2),
  ];
}

function CameraPresetController({
  target,
  preset,
  twoD,
  heading,
}: {
  target: readonly [number, number, number];
  preset: ProofCameraPreset;
  twoD: boolean;
  heading: number;
}) {
  const camera = useThree((state) => state.camera);
  const height = useThree((state) => state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  const desiredPosition = useRef(new Vector3());
  const desiredTarget = useRef(new Vector3());

  useEffect(() => {
    const configuration = proofCameraPresets[preset];
    const distance =
      height /
      (2 * configuration.pixelsPerMetre * Math.tan((48 * Math.PI) / 360));
    const pitch = twoD ? 0 : configuration.pitch;
    const bearing =
      preset === "navigation"
        ? -heading
        : (configuration.bearing * Math.PI) / 180;
    const horizontal = distance * Math.sin((pitch * Math.PI) / 180);
    const vertical = distance * Math.cos((pitch * Math.PI) / 180);
    desiredPosition.current.set(
      target[0] + horizontal * Math.sin(bearing),
      target[1] + vertical,
      target[2] + horizontal * Math.cos(bearing),
    );
    desiredTarget.current.set(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, height, heading, invalidate, preset, target, twoD]);

  useFrame((state, delta) => {
    const alpha = 1 - Math.exp(-delta / 0.45);
    camera.position.lerp(desiredPosition.current, alpha);
    camera.lookAt(desiredTarget.current);
    if (camera.position.distanceToSquared(desiredPosition.current) > 0.01) {
      state.invalidate();
    }
  });

  return null;
}

function ProjectedBuildingLabels({
  buildings,
  projection,
  onChange,
}: {
  buildings: readonly MapManifest["buildings"][number][];
  projection: ReturnType<typeof createLocalProjection>;
  onChange: (
    labels: Array<{ id: string; name: string; x: number; y: number; width: number }>,
  ) => void;
}) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const signature = useRef("");

  useFrame((state) => {
    const labels = buildings.flatMap((feature) => {
      const rings = readPolygons(feature)[0];
      const ring = rings?.[0];
      if (!ring?.length) return [];
      const local = ring.reduce(
        (center, point) => {
          const projected = projection.project(point);
          center.x += projected.x;
          center.northing += projected.northing;
          return center;
        },
        { x: 0, northing: 0 },
      );
      const height = feature.properties.height_m;
      if (typeof height !== "number") return [];
      const roof = new Vector3(
        local.x / ring.length,
        height + 0.4,
        -(local.northing / ring.length),
      ).project(camera);
      if (roof.z < -1 || roof.z > 1 || Math.abs(roof.x) > 1.15 || Math.abs(roof.y) > 1.15) {
        return [];
      }
      const name = feature.properties.name;
      const labelName =
        typeof name === "string" ? name : String(feature.properties.building_id);
      const labelWidth = Math.min(180, Math.max(76, labelName.length * 8 + 20));
      const x = (roof.x * 0.5 + 0.5) * size.width;
      if (
        x - labelWidth / 2 < 12 ||
        x + labelWidth / 2 > size.width - 12
      ) {
        return [];
      }
      return [
        {
          id: String(feature.properties.building_id),
          name: labelName,
          width: labelWidth,
          x,
          y: Math.max(
            20,
            Math.min(size.height - 20, (-roof.y * 0.5 + 0.5) * size.height),
          ),
        },
      ];
    });

    const visible: typeof labels = [];
    for (const label of labels) {
      const estimateWidth = label.width;
      const overlaps = visible.some((other) => {
        return (
          Math.abs(other.x - label.x) < (other.width + estimateWidth) / 2 &&
          Math.abs(other.y - label.y) < 42
        );
      });
      if (!overlaps) visible.push(label);
    }

    const nextSignature = visible
      .map((label) => `${label.id}:${Math.round(label.x)}:${Math.round(label.y)}:${label.width}`)
      .join("|");
    if (signature.current !== nextSignature) {
      signature.current = nextSignature;
      onChange(visible);
      state.invalidate();
    }
  });

  return null;
}

function InstancedTrees({
  trees,
  lite,
  dark,
}: {
  trees: readonly { x: number; z: number; scale: number }[];
  lite: boolean;
  dark: boolean;
}) {
  const trunk = useRef<InstancedMesh>(null);
  const canopy = useRef<InstancedMesh>(null);
  const trunkGeometry = useMemo(() => new SphereGeometry(0.22, 6, 5), []);
  const canopyGeometry = useMemo(() => new SphereGeometry(0.95, 7, 5), []);
  const trunkMaterial = useMemo(
    () => new MeshStandardMaterial({
      color: dark ? colors.dark.treeTrunk : colors.light.treeTrunk,
    }),
    [dark],
  );
  const canopyMaterial = useMemo(
    () => new MeshStandardMaterial({
      color: dark ? colors.dark.treeCanopy : colors.light.treeCanopy,
    }),
    [dark],
  );

  useEffect(() => {
    if (lite || !trunk.current || !canopy.current) return;
    const matrix = new Matrix4();
    trees.forEach((tree, index) => {
      matrix.makeScale(tree.scale, tree.scale * 3, tree.scale);
      matrix.setPosition(tree.x, tree.scale * 1.5, tree.z);
      trunk.current?.setMatrixAt(index, matrix);
      matrix.makeScale(tree.scale, tree.scale, tree.scale);
      matrix.setPosition(tree.x, tree.scale * 4.1, tree.z);
      canopy.current?.setMatrixAt(index, matrix);
    });
    trunk.current.instanceMatrix.needsUpdate = true;
    canopy.current.instanceMatrix.needsUpdate = true;
  }, [lite, trees]);

  if (lite || trees.length === 0) return null;
  return (
    <>
      <instancedMesh
        ref={trunk}
        args={[trunkGeometry, trunkMaterial, trees.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={canopy}
        args={[canopyGeometry, canopyMaterial, trees.length]}
        frustumCulled={false}
      />
    </>
  );
}

function createShape(
  rings: readonly (readonly GeographicCoordinate[])[],
  projection: ReturnType<typeof createLocalProjection>,
): Shape {
  const shape = new Shape();
  appendRing(shape, rings[0], projection);
  for (const ring of rings.slice(1)) {
    const hole = new Path();
    appendRing(hole, ring, projection);
    shape.holes.push(hole);
  }
  return shape;
}

function createSurfaceGeometry(
  feature: MapManifest["campus_boundary"][number] | MapManifest["facilities"][number],
  projection: ReturnType<typeof createLocalProjection>,
) {
  if (!feature.geometry) {
    throw new Error("Campus surface geometry is missing.");
  }
  if (feature.geometry.type === "Polygon") {
    return new ShapeGeometry(
      createShape(readPolygonRings(feature.geometry.coordinates), projection),
    );
  }
  if (
    feature.geometry.type === "MultiPolygon" &&
    Array.isArray(feature.geometry.coordinates)
  ) {
    return new ShapeGeometry(
      feature.geometry.coordinates.map((rings) =>
        createShape(readPolygonRings(rings), projection),
      ),
    );
  }
  throw new Error(`Unsupported campus surface geometry: ${feature.geometry.type}`);
}

function lineCoordinates(feature: MapManifest["network_edges"][number]) {
  if (
    feature.geometry?.type !== "LineString" ||
    !Array.isArray(feature.geometry.coordinates)
  ) {
    return [];
  }
  return feature.geometry.coordinates.map(readPosition);
}

function dashedLineSegments(points: readonly GeographicCoordinate[], dashM = 1.1, gapM = 1.1) {
  const segments: GeographicCoordinate[][] = [];
  let remainingDash = dashM;
  let drawing = true;
  let current: GeographicCoordinate[] = [];
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const length = distanceMeters(start, end, (start[1] + end[1]) / 2);
    if (length <= 0) continue;
    let travelled = 0;
    while (travelled < length) {
      const advance = Math.min(remainingDash, length - travelled);
      const startFraction = travelled / length;
      const endFraction = (travelled + advance) / length;
      const first: GeographicCoordinate = [
        start[0] + (end[0] - start[0]) * startFraction,
        start[1] + (end[1] - start[1]) * startFraction,
      ];
      const last: GeographicCoordinate = [
        start[0] + (end[0] - start[0]) * endFraction,
        start[1] + (end[1] - start[1]) * endFraction,
      ];
      if (drawing) {
        if (!current.length) current.push(first);
        current.push(last);
      }
      travelled += advance;
      remainingDash -= advance;
      if (remainingDash <= 0.001) {
        if (drawing && current.length > 1) segments.push(current);
        current = [];
        drawing = !drawing;
        remainingDash = drawing ? dashM : gapM;
      }
    }
  }
  if (drawing && current.length > 1) segments.push(current);
  return segments;
}

function polygonRings(feature: MapManifest["campus_boundary"][number] | MapManifest["buildings"][number]) {
  const geometry = feature.geometry;
  if (!geometry) return [] as GeographicCoordinate[][];
  if (geometry.type === "Polygon") return readPolygonRings(geometry.coordinates);
  if (geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)) {
    return geometry.coordinates.flatMap(readPolygonRings);
  }
  return [] as GeographicCoordinate[][];
}

function distanceMeters(
  first: GeographicCoordinate,
  second: GeographicCoordinate,
  latitude: number,
) {
  const east = (second[0] - first[0]) * 111_320 * Math.cos((latitude * Math.PI) / 180);
  const north = (second[1] - first[1]) * 110_574;
  return Math.hypot(east, north);
}

function pointInRing(point: GeographicCoordinate, ring: readonly GeographicCoordinate[]) {
  let inside = false;
  const [x, y] = point;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const [xi, yi] = ring[index];
    const [xj, yj] = ring[previous];
    const crosses = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

function pointSegmentDistance(
  point: GeographicCoordinate,
  start: GeographicCoordinate,
  end: GeographicCoordinate,
  latitude: number,
) {
  const scaleEast = 111_320 * Math.cos((latitude * Math.PI) / 180);
  const scaleNorth = 110_574;
  const px = point[0] * scaleEast;
  const py = point[1] * scaleNorth;
  const ax = start[0] * scaleEast;
  const ay = start[1] * scaleNorth;
  const bx = end[0] * scaleEast;
  const by = end[1] * scaleNorth;
  const dx = bx - ax;
  const dy = by - ay;
  const denominator = dx * dx + dy * dy;
  const fraction = denominator
    ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / denominator))
    : 0;
  return Math.hypot(px - (ax + fraction * dx), py - (ay + fraction * dy));
}

function seededTrees(manifest: MapManifest, projection: ReturnType<typeof createLocalProjection>) {
  const boundary = manifest.campus_boundary[0];
  if (!boundary) return [] as Array<{ x: number; z: number; scale: number }>;
  const ring = polygonRings(boundary)[0];
  if (!ring?.length) return [] as Array<{ x: number; z: number; scale: number }>;

  const buildings = manifest.buildings.flatMap((feature) =>
    polygonRings(feature).filter((points) => points.length >= 3),
  );
  const paths = manifest.network_edges.flatMap((feature) => {
    const kind = feature.properties.type ?? feature.properties.route_type;
    return kind === "footpath" || kind === "ramp" || kind === "stairs" || kind === "connector"
      ? [lineCoordinates(feature)]
      : [];
  });
  const longitudes = ring.map(([longitude]) => longitude);
  const latitudes = ring.map(([, latitude]) => latitude);
  const minLongitude = Math.min(...longitudes);
  const maxLongitude = Math.max(...longitudes);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  const referenceLatitude = (minLatitude + maxLatitude) / 2;
  let seed = 0x5eed1234;
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 0x1_0000_0000;
  };
  const result: Array<{ x: number; z: number; scale: number }> = [];
  for (let attempt = 0; attempt < 1600 && result.length < 30; attempt += 1) {
    const point: GeographicCoordinate = [
      minLongitude + random() * (maxLongitude - minLongitude),
      minLatitude + random() * (maxLatitude - minLatitude),
    ];
    if (!pointInRing(point, ring)) continue;
    if (buildings.some((building) => pointInRing(point, building))) continue;
    const nearPath = paths.some((line) =>
      line.slice(1).some(
        (endpoint, index) =>
          pointSegmentDistance(point, line[index], endpoint, referenceLatitude) < 3.2,
      ),
    );
    if (nearPath) continue;
    const local = projection.project(point);
    result.push({ x: local.x, z: local.z, scale: 0.75 + random() * 0.5 });
  }
  return result;
}

function routePointAtDistance(
  coordinates: readonly GeographicCoordinate[],
  distance: number,
  projection: ReturnType<typeof createLocalProjection>,
) {
  if (!coordinates.length) return null;
  if (distance <= 0) return projection.project(coordinates[0]);
  let travelled = 0;
  for (let index = 1; index < coordinates.length; index += 1) {
    const start = coordinates[index - 1];
    const end = coordinates[index];
    const segmentLength = distanceMeters(start, end, (start[1] + end[1]) / 2);
    if (travelled + segmentLength >= distance) {
      const fraction = segmentLength
        ? (distance - travelled) / segmentLength
        : 0;
      return projection.project([
        start[0] + (end[0] - start[0]) * fraction,
        start[1] + (end[1] - start[1]) * fraction,
      ]);
    }
    travelled += segmentLength;
  }
  return projection.project(coordinates[coordinates.length - 1]);
}

function splitRouteAtDistance(
  coordinates: readonly GeographicCoordinate[],
  distance: number,
) {
  if (coordinates.length < 2) {
    return { walked: [] as GeographicCoordinate[], remaining: [] as GeographicCoordinate[] };
  }
  const walked: GeographicCoordinate[] = [coordinates[0]];
  const remaining: GeographicCoordinate[] = [];
  let travelled = 0;
  let split = false;
  for (let index = 1; index < coordinates.length; index += 1) {
    const start = coordinates[index - 1];
    const end = coordinates[index];
    const segmentLength = distanceMeters(start, end, (start[1] + end[1]) / 2);
    if (!split && travelled + segmentLength >= distance) {
      const fraction = segmentLength
        ? Math.max(0, Math.min(1, (distance - travelled) / segmentLength))
        : 0;
      const splitPoint: GeographicCoordinate = [
        start[0] + (end[0] - start[0]) * fraction,
        start[1] + (end[1] - start[1]) * fraction,
      ];
      walked.push(splitPoint);
      remaining.push(splitPoint, end);
      split = true;
    } else if (split) {
      remaining.push(end);
    } else {
      walked.push(end);
    }
    travelled += segmentLength;
  }
  if (!split) {
    return { walked, remaining: [] as GeographicCoordinate[] };
  }
  return { walked, remaining };
}

function createPathRibbon(
  points: readonly GeographicCoordinate[],
  projection: ReturnType<typeof createLocalProjection>,
  width: number,
  elevation: number,
) {
  const positions: number[] = [];
  const indices: number[] = [];
  const halfWidth = width / 2;
  for (let index = 0; index < points.length; index += 1) {
    const current = projection.project(points[index]);
    const previous = projection.project(points[Math.max(0, index - 1)]);
    const next = projection.project(points[Math.min(points.length - 1, index + 1)]);
    const tangent = new Vector3(next.x - previous.x, 0, next.z - previous.z);
    if (tangent.lengthSq() === 0) continue;
    tangent.normalize();
    const sideX = -tangent.z * halfWidth;
    const sideZ = tangent.x * halfWidth;
    positions.push(
      current.x + sideX,
      elevation,
      current.z + sideZ,
      current.x - sideX,
      elevation,
      current.z - sideZ,
    );
  }

  const vertexCount = positions.length / 3;
  for (let index = 0; index < vertexCount / 2 - 1; index += 1) {
    const left = index * 2;
    indices.push(left, left + 1, left + 2, left + 1, left + 3, left + 2);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function appendRing(
  path: Path,
  ring: readonly GeographicCoordinate[],
  projection: ReturnType<typeof createLocalProjection>,
): void {
  const points =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.slice(0, -1)
      : ring;
  if (points.length < 3) {
    throw new Error("Building footprint ring must contain at least three points.");
  }

  const first = projection.project(points[0]);
  path.moveTo(first.x, first.northing);
  for (const point of points.slice(1)) {
    const local = projection.project(point);
    path.lineTo(local.x, local.northing);
  }
  path.lineTo(first.x, first.northing);
}

function createBuildingGeometry(
  feature: MapManifest["buildings"][number],
  projection: ReturnType<typeof createLocalProjection>,
) {
  const height = feature.properties.height_m;
  if (typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
    throw new Error(
      `Building ${String(feature.properties.building_id)} has no valid height_m.`,
    );
  }

  const shapes = readPolygons(feature).map((rings) => {
    const outer = new Shape();
    appendRing(outer, rings[0], projection);
    for (const ring of rings.slice(1)) {
      const hole = new Path();
      appendRing(hole, ring, projection);
      outer.holes.push(hole);
    }
    return outer;
  });

  return new ExtrudeGeometry(shapes, {
    depth: height,
    steps: 1,
    bevelEnabled: false,
  });
}

export function Proof3DScene({
  manifest,
  preset = "home",
  twoD = false,
  routeCoordinates = [],
  routeEdgeIds = [],
  routeProgressM = 0,
  userCoordinate,
  positionUncertaintyM = 6,
  selectedFeatureId,
  highContrast = false,
  dark = false,
  lite = false,
  showGateMarkers = false,
  onLabelsChange,
}: {
  manifest: MapManifest;
  preset?: ProofCameraPreset;
  twoD?: boolean;
  routeCoordinates?: readonly GeographicCoordinate[];
  routeEdgeIds?: readonly string[];
  routeProgressM?: number;
  userCoordinate?: GeographicCoordinate;
  positionUncertaintyM?: number;
  selectedFeatureId?: string;
  highContrast?: boolean;
  dark?: boolean;
  lite?: boolean;
  showGateMarkers?: boolean;
  onLabelsChange?: (
    labels: Array<{ id: string; name: string; x: number; y: number; width: number }>,
  ) => void;
}) {
  const projection = useMemo(
    () => projectionForManifest(manifest),
    [
      manifest.campus_boundary,
      manifest.buildings,
      manifest.facilities,
      manifest.entrances,
    ],
  );
  const buildings = useMemo(
    () =>
      manifest.buildings.map((feature) => ({
        id: String(feature.properties.building_id),
        geometry: createBuildingGeometry(feature, projection),
      })),
    [manifest.buildings, projection],
  );
  const surfaces = useMemo(
    () => [
      ...manifest.campus_boundary.map((feature) => ({
        id: String(feature.properties.feature_id ?? "campus-boundary"),
        role: "boundary" as const,
        geometry: createSurfaceGeometry(feature, projection),
      })),
      ...manifest.facilities
        .filter((feature) => feature.geometry?.type === "Polygon" || feature.geometry?.type === "MultiPolygon")
        .map((feature) => ({
          id: String(feature.properties.feature_id ?? feature.properties.name ?? "facility"),
          role: feature.properties.type === "parking" ? "parking" as const : "facility" as const,
          geometry: createSurfaceGeometry(feature, projection),
        })),
    ],
    [manifest.campus_boundary, manifest.facilities, projection],
  );
  const paths = useMemo(
    () =>
      manifest.network_edges.flatMap((feature) => {
        const kind = feature.properties.type ?? feature.properties.route_type;
        if (
          kind !== "footpath" &&
          kind !== "ramp" &&
          kind !== "stairs" &&
          kind !== "connector"
        ) {
          return [];
        }
        const coordinates = lineCoordinates(feature);
        if (coordinates.length < 2) return [];
        return [
          {
            id: String(feature.properties.id ?? feature.properties.edge_id),
            kind,
            casing: createPathRibbon(coordinates, projection, 2.1, 0.11),
            surface: createPathRibbon(coordinates, projection, 1.7, 0.14),
            stairMarks:
              kind === "stairs"
                ? dashedLineSegments(coordinates).map((segment, index) => ({
                    id: `${String(feature.properties.id ?? feature.properties.edge_id)}-${index}`,
                    geometry: createPathRibbon(segment, projection, 1.2, 0.16),
                  }))
                : [],
          },
        ];
      }),
    [manifest.network_edges, projection],
  );
  const resolvedRouteCoordinates = useMemo(() => {
    if (routeCoordinates.length > 1) return [...routeCoordinates];
    const remaining = routeEdgeIds.flatMap((id) => {
      const baseId = id.split(":")[0];
      const edge = manifest.network_edges.find(
        (feature) =>
          feature.properties.edge_id === id ||
          feature.properties.edge_id === baseId,
      );
      return edge ? [lineCoordinates(edge)] : [];
    }).filter((line) => line.length > 1);
    if (!remaining.length) return [] as GeographicCoordinate[];

    const ordered: GeographicCoordinate[] = [...remaining.shift()!];
    while (remaining.length) {
      const end = ordered[ordered.length - 1];
      const nextIndex = remaining.findIndex((line) =>
        distanceMeters(end, line[0], end[1]) < 3 ||
        distanceMeters(end, line[line.length - 1], end[1]) < 3,
      );
      if (nextIndex < 0) break;
      const [next] = remaining.splice(nextIndex, 1);
      if (distanceMeters(end, next[next.length - 1], end[1]) <
        distanceMeters(end, next[0], end[1])) {
        next.reverse();
      }
      ordered.push(...next.slice(1));
    }
    return ordered;
  }, [manifest.network_edges, routeCoordinates, routeEdgeIds]);
  const routeParts = useMemo(
    () =>
      splitRouteAtDistance(
        resolvedRouteCoordinates,
        routeProgressM,
      ),
    [projection, resolvedRouteCoordinates, routeProgressM],
  );
  const routeGeometry = useMemo(
    () =>
      resolvedRouteCoordinates.length > 1
        ? createPathRibbon(resolvedRouteCoordinates, projection, 5.2, 0.32)
        : null,
    [projection, resolvedRouteCoordinates],
  );
  const walkedRouteGeometry = useMemo(
    () =>
      routeParts.walked.length > 1
        ? createPathRibbon(routeParts.walked, projection, 4, 0.43)
        : null,
    [projection, routeParts.walked],
  );
  const remainingRouteGeometry = useMemo(
    () =>
      routeParts.remaining.length > 1
        ? createPathRibbon(routeParts.remaining, projection, 3.2, 0.4)
        : null,
    [projection, routeParts.remaining],
  );
  const userPoint = userCoordinate
    ? projection.project(userCoordinate)
    : resolvedRouteCoordinates.length > 1
      ? routePointAtDistance(resolvedRouteCoordinates, routeProgressM, projection)
      : null;
  const routeEnd = resolvedRouteCoordinates.at(-1)
    ? projection.project(resolvedRouteCoordinates.at(-1)!)
    : null;
  const headingPoints = resolvedRouteCoordinates.length > 1
    ? splitRouteAtDistance(resolvedRouteCoordinates, routeProgressM + 1).walked
    : [];
  const headingPoint = headingPoints.at(-1)
    ? projection.project(headingPoints.at(-1)!)
    : null;
  const routeHeading =
    userPoint && headingPoint
      ? Math.atan2(headingPoint.x - userPoint.x, userPoint.z - headingPoint.z)
      : 0;
  const routeCenter = getProof3DCenter(manifest, resolvedRouteCoordinates);
  const cameraTarget =
    preset === "navigation" && userPoint
      ? ([
          userPoint.x + Math.sin(routeHeading) * 4,
          0,
          userPoint.z - Math.cos(routeHeading) * 4,
        ] as const)
      : routeCenter;
  const trees = useMemo(() => seededTrees(manifest, projection), [manifest, projection]);
  const labelCallback = onLabelsChange ?? (() => {});
  const routeColor = highContrast
    ? colors.highContrast.routeBlue
    : dark
      ? colors.dark.routeBlue
      : colors.light.routeBlue;
  const arrowShape = useMemo(() => {
    const shape = new Shape();
    shape.moveTo(0, 3.1);
    shape.lineTo(1.7, -0.5);
    shape.lineTo(0.65, -0.15);
    shape.lineTo(0.65, -2.2);
    shape.lineTo(-0.65, -2.2);
    shape.lineTo(-0.65, -0.15);
    shape.lineTo(-1.7, -0.5);
    shape.closePath();
    return shape;
  }, []);
  const arrowGeometry = useMemo(
    () => new ExtrudeGeometry(arrowShape, { depth: 0.28, bevelEnabled: false }),
    [arrowShape],
  );
  const routeMaterial = useMemo(
    () => new MeshBasicMaterial({
      color: routeColor,
      side: DoubleSide,
      depthTest: false,
      depthWrite: false,
    }),
    [routeColor],
  );
  const completedRouteMaterial = useMemo(
    () => new MeshBasicMaterial({
      color: highContrast
        ? colors.highContrast.completedRoute
        : dark
          ? colors.dark.completedRoute
          : colors.light.completedRoute,
      side: DoubleSide,
      depthTest: false,
      depthWrite: false,
    }),
    [dark, highContrast],
  );
  const arrowOutlineMaterial = useMemo(
    () => new MeshStandardMaterial({
      color: dark ? colors.dark.surface : colors.light.surface,
      side: DoubleSide,
      depthTest: false,
      depthWrite: false,
    }),
    [dark],
  );
  const userArrowMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: routeColor,
        side: DoubleSide,
        depthTest: false,
        depthWrite: false,
      }),
    [routeColor],
  );
  const userArrowOutlineMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: dark ? colors.dark.surface : colors.light.surface,
        side: DoubleSide,
        depthTest: false,
        depthWrite: false,
      }),
    [dark],
  );
  const accuracyMaterial = useMemo(
    () => new MeshBasicMaterial({
      color: routeColor,
      transparent: true,
      opacity: highContrast ? 0.3 : 0.16,
      side: DoubleSide,
    }),
    [highContrast, routeColor],
  );
  const entranceMarkers = showGateMarkers
    ? manifest.entrances.flatMap((feature) => {
        if (feature.geometry?.type !== "Point") return [];
        const point = projection.project(readPosition(feature.geometry.coordinates));
        return [{ id: String(feature.properties.entrance_id ?? feature.properties.feature_id), point }];
      })
    : [];
  const labelBuildings = manifest.buildings;
  const mapGround = highContrast
    ? colors.highContrast.mapGround
    : dark
      ? colors.dark.mapGround
      : colors.light.mapGround;
  const mapGrass = highContrast
    ? colors.highContrast.mapGrass
    : dark
      ? colors.dark.mapGrass
      : colors.light.mapGrass;
  const mapPaved = highContrast
    ? colors.highContrast.mapPaved
    : dark
      ? colors.dark.mapPaved
      : colors.light.mapPaved;

  return (
    <>
      <ProjectedBuildingLabels
        buildings={labelBuildings}
        projection={projection}
        onChange={labelCallback}
      />
      <CameraPresetController
        target={cameraTarget}
        preset={preset}
        twoD={twoD}
        heading={routeHeading}
      />
      <fog
        attach="fog"
        args={[dark ? colors.dark.appBackground : colors.light.appBackground, 180, 520]}
      />
      <hemisphereLight
        args={[
          colors.light.surface,
          dark ? colors.dark.secondary : colors.light.secondary,
          1,
        ]}
      />
      <directionalLight
        color={colors.light.surface}
        intensity={lite ? 0.7 : 1.1}
        position={[90, 180, 120]}
      />
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2000, 2000]} />
        <meshStandardMaterial color={mapGround} side={DoubleSide} />
      </mesh>
      {surfaces.map((surface) => (
        <mesh
          key={surface.id}
          geometry={surface.geometry}
          position={[0, surface.role === "boundary" ? 0.02 : 0.05, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <meshStandardMaterial
            color={surface.role === "boundary" ? mapGrass : mapPaved}
            side={DoubleSide}
            roughness={1}
          />
        </mesh>
      ))}
      {paths.map((path) => (
        <group key={path.id}>
          <mesh geometry={path.casing}>
            <meshStandardMaterial color={mapPaved} side={DoubleSide} />
          </mesh>
          <mesh geometry={path.surface}>
            <meshStandardMaterial
              color={highContrast ? colors.highContrast.routeBlue : colors.light.surface}
              side={DoubleSide}
            />
          </mesh>
          {path.stairMarks.map((mark) => (
            <mesh key={mark.id} geometry={mark.geometry}>
              <meshBasicMaterial color={colors.light.warningText} side={DoubleSide} />
            </mesh>
          ))}
        </group>
      ))}
      <InstancedTrees trees={trees} lite={lite} dark={dark} />
      {routeGeometry ? (
        <>
          <mesh geometry={routeGeometry} renderOrder={7}>
            <primitive object={arrowOutlineMaterial} attach="material" />
          </mesh>
          {remainingRouteGeometry ? (
            <mesh
              geometry={remainingRouteGeometry}
              material={routeMaterial}
              renderOrder={8}
            />
          ) : null}
          {walkedRouteGeometry ? (
            <mesh
              geometry={walkedRouteGeometry}
              material={completedRouteMaterial}
              renderOrder={9}
            />
          ) : null}
        </>
      ) : null}
      {userPoint ? (
        <>
          <mesh
            position={[userPoint.x, 0.13, userPoint.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[Math.max(3, Math.min(20, positionUncertaintyM)), 32]} />
            <primitive object={accuracyMaterial} attach="material" />
          </mesh>
          <group
            position={[userPoint.x, 0.42, userPoint.z]}
            rotation={[0, -routeHeading, 0]}
          >
            <mesh
              geometry={arrowGeometry}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={[2.8, 2.8, 1.05]}
              renderOrder={10}
            >
              <primitive object={userArrowOutlineMaterial} attach="material" />
            </mesh>
            <mesh
              geometry={arrowGeometry}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={[2, 2, 1.05]}
              renderOrder={11}
            >
              <primitive object={userArrowMaterial} attach="material" />
            </mesh>
          </group>
        </>
      ) : null}
      {routeEnd ? (
        <group position={[routeEnd.x, 0, routeEnd.z]} renderOrder={12}>
          <mesh position={[0, 1.7, 0]} renderOrder={12}>
            <sphereGeometry args={[0.8, 12, 10]} />
            <meshBasicMaterial
              color={highContrast
                ? colors.highContrast.danger
                : dark
                  ? colors.dark.danger
                  : colors.light.danger}
              depthTest={false}
              depthWrite={false}
            />
          </mesh>
          <mesh
            position={[0, 0.75, 0]}
            rotation={[0, 0, Math.PI]}
            renderOrder={12}
          >
            <coneGeometry args={[0.72, 1.5, 12]} />
            <meshBasicMaterial
              color={highContrast
                ? colors.highContrast.danger
                : dark
                  ? colors.dark.danger
                  : colors.light.danger}
              depthTest={false}
              depthWrite={false}
            />
          </mesh>
        </group>
      ) : null}
      {entranceMarkers.map((marker) => (
        <mesh key={marker.id} position={[marker.point.x, 0.5, marker.point.z]}>
          <sphereGeometry args={[0.8, 10, 8]} />
          <meshStandardMaterial color={colors.light.brandBlue} />
        </mesh>
      ))}
      {buildings.map((building) => (
        <mesh
          key={building.id}
          geometry={building.geometry}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <meshStandardMaterial
            attach="material-0"
            color={
              building.id === selectedFeatureId && !highContrast
                ? (dark ? colors.dark.destinationBuilding : colors.light.destinationBuilding)
                : dark
                  ? colors.dark.buildingWalls
                  : colors.light.buildingWalls
            }
            side={DoubleSide}
            roughness={0.9}
          />
          <meshStandardMaterial
            attach="material-1"
            color={
              building.id === selectedFeatureId && !highContrast
                ? (dark ? colors.dark.destinationBuilding : colors.light.destinationBuilding)
                : dark
                  ? colors.dark.buildingRoof
                  : colors.light.buildingRoof
            }
            side={DoubleSide}
            roughness={0.9}
          />
        </mesh>
      ))}
    </>
  );
}
