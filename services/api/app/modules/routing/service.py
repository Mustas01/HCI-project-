import heapq
import math
from dataclasses import dataclass
from typing import Iterable

from fastapi import HTTPException, status

from app.core.config import get_settings
from app.modules.campuses.data import CampusData, NetworkEdge

BLOCKED_RESTRICTIONS = {"blocked", "closed", "restricted", "prohibited"}


@dataclass(frozen=True)
class RouteResult:
    node_ids: list[str]
    edge_ids: list[str]
    distance_m: float
    step_free_status: str
    warnings: list[str]
    used_unverified_data: bool


class CampusRouter:
    def __init__(self, campus_data: CampusData, dev_allow_unverified: bool):
        self.campus_data = campus_data
        self.dev_allow_unverified = dev_allow_unverified
        self.adjacency: dict[str, list[tuple[str, NetworkEdge]]] = {
            node_id: [] for node_id in campus_data.node_by_id
        }
        self.blocked_building_edges: set[str] = set()
        building_geometries = [
            feature.geometry
            for feature in campus_data.buildings
            if feature.geometry is not None
        ]
        for edge in campus_data.edge_by_id.values():
            if any(edge.geometry.intersects(building) for building in building_geometries):
                self.blocked_building_edges.add(edge.edge_id)
                continue
            self.adjacency.setdefault(edge.from_node, []).append((edge.to_node, edge))
            if not edge.directed:
                self.adjacency.setdefault(edge.to_node, []).append((edge.from_node, edge))
        ratios = []
        for edge in campus_data.edge_by_id.values():
            start = campus_data.local_point(edge.from_node, campus_data)
            end = campus_data.local_point(edge.to_node, campus_data)
            if start is not None and end is not None:
                straight_distance = start.distance(end)
                if straight_distance > 0:
                    ratios.append(edge.length_m / straight_distance)
        self.heuristic_scale = min([1.0, *ratios]) if ratios else 0.0

    def calculate(
        self,
        origin_node_id: str,
        destination_node_id: str,
        *,
        step_free_only: bool = False,
        avoid_stairs: bool = False,
        algorithm: str = "astar",
    ) -> RouteResult:
        if origin_node_id not in self.adjacency or destination_node_id not in self.adjacency:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Origin or destination node is not in the campus graph.",
            )
        if algorithm not in {"astar", "dijkstra"}:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Routing algorithm must be astar or dijkstra.",
            )
        if not self.dev_allow_unverified:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No approved campus graph is available for routing.",
            )

        edge_path = self._shortest_path(
            origin_node_id,
            destination_node_id,
            step_free_only=step_free_only,
            avoid_stairs=avoid_stairs,
            algorithm=algorithm,
        )
        if edge_path is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No route is available for the requested constraints.",
            )
        node_path = [origin_node_id]
        distance = 0.0
        warnings: set[str] = set()
        for next_node, edge in edge_path:
            node_path.append(next_node)
            distance += edge.length_m
            if edge.verification_status != "approved":
                warnings.add("Route uses unverified map data.")
            if edge.step_free not in {"yes", "true"}:
                warnings.add("Step-free access is unknown for one or more route edges.")
            if edge.confidence == "low":
                warnings.add("One or more route edges have low source confidence.")
        return RouteResult(
            node_ids=node_path,
            edge_ids=[edge.edge_id for _, edge in edge_path],
            distance_m=round(distance, 2),
            step_free_status=(
                "confirmed_step_free"
                if all(
                    edge.step_free in {"yes", "true"} for _, edge in edge_path
                )
                else "unknown"
            ),
            warnings=sorted(warnings),
            used_unverified_data=any(
                edge.verification_status != "approved" for _, edge in edge_path
            ),
        )

    def _shortest_path(
        self,
        origin: str,
        destination: str,
        *,
        step_free_only: bool,
        avoid_stairs: bool,
        algorithm: str,
    ) -> list[tuple[str, NetworkEdge]] | None:
        if origin == destination:
            return []
        frontier: list[tuple[float, float, str]] = [(0.0, 0.0, origin)]
        best_cost = {origin: 0.0}
        previous: dict[str, tuple[str, NetworkEdge]] = {}
        while frontier:
            _, cost, current = heapq.heappop(frontier)
            if cost != best_cost.get(current):
                continue
            if current == destination:
                break
            for next_node, edge in self.adjacency.get(current, []):
                if not self._edge_allowed(edge, step_free_only, avoid_stairs):
                    continue
                candidate = cost + edge.length_m
                if candidate >= best_cost.get(next_node, math.inf):
                    continue
                best_cost[next_node] = candidate
                previous[next_node] = (current, edge)
                heuristic = (
                    self._heuristic(next_node, destination)
                    if algorithm == "astar"
                    else 0.0
                )
                heapq.heappush(frontier, (candidate + heuristic, candidate, next_node))
        if destination not in previous:
            return None
        path: list[tuple[str, NetworkEdge]] = []
        current = destination
        while current != origin:
            parent, edge = previous[current]
            path.append((current, edge))
            current = parent
        path.reverse()
        return path

    def _edge_allowed(
        self, edge: NetworkEdge, step_free_only: bool, avoid_stairs: bool
    ) -> bool:
        if edge.edge_id in self.blocked_building_edges:
            return False
        if edge.verification_status == "retired":
            return False
        if edge.verification_status != "approved":
            if not self.dev_allow_unverified:
                return False
            if edge.verification_status not in {"unverified", "proposed"}:
                return False
        if edge.access_restriction in BLOCKED_RESTRICTIONS:
            return False
        if step_free_only and edge.step_free not in {"yes", "true"}:
            return False
        if avoid_stairs and edge.edge_type == "stairs":
            return False
        return True

    def _heuristic(self, node_a: str, node_b: str) -> float:
        point_a = self.campus_data.local_point(node_a, self.campus_data)
        point_b = self.campus_data.local_point(node_b, self.campus_data)
        if point_a is None or point_b is None:
            return 0.0
        return point_a.distance(point_b) * self.heuristic_scale

    def all_routes(self, *, step_free_only: bool = False) -> Iterable[tuple[str, str, float]]:
        node_ids = sorted(self.adjacency)
        for origin in node_ids:
            for destination in node_ids:
                if origin == destination:
                    continue
                result = self.calculate(
                    origin,
                    destination,
                    step_free_only=step_free_only,
                    algorithm="dijkstra",
                )
                yield origin, destination, result.distance_m


def get_router(campus_data: CampusData) -> CampusRouter:
    return CampusRouter(campus_data, get_settings().dev_allow_unverified_map_data)
