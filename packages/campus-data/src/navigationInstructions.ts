import type { GeographicCoordinate } from "./localProjection";

export type TurnClass = "straight" | "slight" | "turn" | "sharp";

export type TurnInstruction = {
  distanceM: number;
  className: TurnClass;
  text: string;
  arrow: "up" | "left" | "right" | "u";
};

const EARTH_RADIUS_M = 6_371_000;

function haversine(first: GeographicCoordinate, second: GeographicCoordinate): number {
  const lat1 = first[1] * Math.PI / 180;
  const lat2 = second[1] * Math.PI / 180;
  const dLat = lat2 - lat1;
  const dLon = (second[0] - first[0]) * Math.PI / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function classifyTurn(changeDeg: number): TurnClass {
  const change = Math.abs(((changeDeg + 180) % 360) - 180);
  if (change < 20) return "straight";
  if (change <= 60) return "slight";
  if (change <= 120) return "turn";
  return "sharp";
}

function bearing(first: GeographicCoordinate, second: GeographicCoordinate): number {
  const lat1 = first[1] * Math.PI / 180;
  const lat2 = second[1] * Math.PI / 180;
  const dLon = (second[0] - first[0]) * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function pointSegmentDistance(
  point: GeographicCoordinate,
  start: GeographicCoordinate,
  end: GeographicCoordinate,
): number {
  const latScale = 111_320;
  const lonScale = latScale * Math.cos(((start[1] + end[1]) / 2) * Math.PI / 180);
  const px = (point[0] - start[0]) * lonScale;
  const py = (point[1] - start[1]) * latScale;
  const dx = (end[0] - start[0]) * lonScale;
  const dy = (end[1] - start[1]) * latScale;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return haversine(point, start);
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared));
  const sx = start[0] + (end[0] - start[0]) * t;
  const sy = start[1] + (end[1] - start[1]) * t;
  return haversine(point, [sx, sy]);
}

function simplifyRoute(
  route: readonly GeographicCoordinate[],
  toleranceM = 2,
): GeographicCoordinate[] {
  if (route.length <= 2) return [...route];
  let keepIndex = 0;
  let maxDistance = 0;
  for (let index = 1; index < route.length - 1; index += 1) {
    const distance = pointSegmentDistance(route[index], route[0], route[route.length - 1]);
    if (distance > maxDistance) {
      keepIndex = index;
      maxDistance = distance;
    }
  }
  if (maxDistance <= toleranceM) return [route[0], route[route.length - 1]];
  const left = simplifyRoute(route.slice(0, keepIndex + 1), toleranceM);
  const right = simplifyRoute(route.slice(keepIndex), toleranceM);
  return [...left.slice(0, -1), ...right];
}

export function buildTurnInstructions(
  route: readonly GeographicCoordinate[],
): TurnInstruction[] {
  const points = simplifyRoute(route);
  if (points.length < 2) return [];
  const instructions: TurnInstruction[] = [];
  let cumulative = 0;
  let routeLength = 0;
  for (let index = 1; index < route.length; index += 1) {
    routeLength += haversine(route[index - 1], route[index]);
  }
  for (let index = 1; index < points.length - 1; index += 1) {
    cumulative += haversine(points[index - 1], points[index]);
    const incoming = bearing(points[index - 1], points[index]);
    const outgoing = bearing(points[index], points[index + 1]);
    let change = outgoing - incoming;
    while (change > 180) change -= 360;
    while (change < -180) change += 360;
    const className = classifyTurn(change);
    if (className === "straight") continue;
    const arrow = className === "sharp" && Math.abs(change) > 150
      ? "u"
      : change > 0
        ? "right"
        : "left";
    instructions.push({
      distanceM: cumulative,
      className,
      arrow,
      text: `${className === "slight" ? "Slight" : className === "turn" ? "Turn" : "Sharp turn"} ${change > 0 ? "right" : "left"} in ${Math.round(cumulative)} m`,
    });
  }
  instructions.push({
    distanceM: routeLength,
    className: "straight",
    arrow: "up",
    text: "Arrive at the destination",
  });
  return instructions;
}
