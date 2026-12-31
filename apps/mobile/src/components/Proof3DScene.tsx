import { useEffect, useMemo } from "react";
import {
  BufferGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Path,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";

import {
  createLocalProjection,
  type GeographicCoordinate,
} from "@lku/campus-data";
import { useThree } from "@react-three/fiber";
import { colors } from "../theme/tokens";
import type { MapManifest } from "../types/api";
import {
  proofCameraPresets,
  type ProofCameraPreset,
} from "./proofCameraPresets";

export const proof3DLayerList = [
  "campus ground plane",
  "campus boundary polygon",
  "parking and facility polygons",
  "footpath, ramp, stair, and connector ribbons",
  "extruded building footprints",
  "route ribbon (empty unless a route is supplied)",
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
      : manifest.buildings.flatMap((feature) =>
          readPolygons(feature).flat(2).map((point) => projection.project(point)),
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
    camera.position.set(
      target[0] + horizontal * Math.sin(bearing),
      target[1] + vertical,
      target[2] + horizontal * Math.cos(bearing),
    );
    camera.lookAt(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, height, heading, invalidate, preset, target, twoD]);

  return null;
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
}: {
  manifest: MapManifest;
  preset?: ProofCameraPreset;
  twoD?: boolean;
  routeCoordinates?: readonly GeographicCoordinate[];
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
        const kind = feature.properties.type;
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
          },
        ];
      }),
    [manifest.network_edges, projection],
  );
  const routeGeometry = useMemo(
    () =>
      routeCoordinates.length > 1
        ? createPathRibbon(routeCoordinates, projection, 3.4, 0.42)
        : null,
    [projection, routeCoordinates],
  );
  const routeStart = routeCoordinates[0]
    ? projection.project(routeCoordinates[0])
    : null;
  const routeNext = routeCoordinates[1]
    ? projection.project(routeCoordinates[1])
    : null;
  const routeEnd = routeCoordinates.at(-1)
    ? projection.project(routeCoordinates.at(-1)!)
    : null;
  const routeHeading =
    routeStart && routeNext
      ? Math.atan2(routeNext.x - routeStart.x, routeStart.z - routeNext.z)
      : 0;
  const routeCenter = getProof3DCenter(manifest, routeCoordinates);
  const cameraTarget =
    preset === "navigation" && routeStart
      ? ([routeStart.x, 0, routeStart.z - 45] as const)
      : routeCenter;

  return (
    <>
      <CameraPresetController
        target={cameraTarget}
        preset={preset}
        twoD={twoD}
        heading={routeHeading}
      />
      <fog attach="fog" args={[colors.light.appBackground, 180, 520]} />
      <hemisphereLight
        args={[colors.light.surface, colors.light.secondary, 1]}
      />
      <directionalLight
        color={colors.light.surface}
        intensity={1.1}
        position={[90, 180, 120]}
      />
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2000, 2000]} />
        <meshStandardMaterial color={colors.light.mapGround} side={DoubleSide} />
      </mesh>
      {surfaces.map((surface) => (
        <mesh
          key={surface.id}
          geometry={surface.geometry}
          position={[0, surface.role === "boundary" ? 0.02 : 0.05, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <meshStandardMaterial
            color={
              surface.role === "boundary"
                ? colors.light.mapGrass
                : colors.light.mapPaved
            }
            side={DoubleSide}
            roughness={1}
          />
        </mesh>
      ))}
      {paths.map((path) => (
        <group key={path.id}>
          <mesh geometry={path.casing}>
            <meshStandardMaterial color={colors.light.mapPaved} side={DoubleSide} />
          </mesh>
          <mesh geometry={path.surface}>
            <meshStandardMaterial color={colors.light.surface} side={DoubleSide} />
          </mesh>
        </group>
      ))}
      {routeGeometry ? (
        <mesh geometry={routeGeometry}>
          <meshStandardMaterial
            color={colors.light.routeBlue}
            side={DoubleSide}
          />
        </mesh>
      ) : null}
      {routeStart ? (
        <>
          <mesh
            position={[routeStart.x, 0.8, routeStart.z]}
            rotation={[-Math.PI / 2, -routeHeading, 0]}
          >
            <coneGeometry args={[1.3, 3.2, 4]} />
            <meshStandardMaterial
              color={colors.light.routeBlue}
              side={DoubleSide}
            />
          </mesh>
          <mesh
            position={[routeStart.x, 0.12, routeStart.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[3, 32]} />
            <meshBasicMaterial
              color={colors.light.routeBlue}
              transparent
              opacity={0.16}
              side={DoubleSide}
            />
          </mesh>
        </>
      ) : null}
      {routeEnd ? (
        <mesh position={[routeEnd.x, 1.2, routeEnd.z]}>
          <sphereGeometry args={[1.2, 16, 16]} />
          <meshStandardMaterial color={colors.light.danger} />
        </mesh>
      ) : null}
      {buildings.map((building) => (
        <mesh
          key={building.id}
          geometry={building.geometry}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <meshStandardMaterial
            attach="material-0"
            color={colors.light.buildingWalls}
            side={DoubleSide}
            roughness={0.9}
          />
          <meshStandardMaterial
            attach="material-1"
            color={colors.light.buildingRoof}
            side={DoubleSide}
            roughness={0.9}
          />
        </mesh>
      ))}
    </>
  );
}
