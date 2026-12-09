import json
import sqlite3
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any
from uuid import NAMESPACE_URL, uuid5

from shapely.geometry import LineString, Point, shape

from app.core.config import get_settings

CAMPUS_ID = uuid5(NAMESPACE_URL, "limkokwing-campus:freetown")
MAP_VERSION_ID = uuid5(NAMESPACE_URL, "limkokwing-campus:freetown:draft:v1")
CAMPUS_CODE = "LKU-FREETOWN"


@dataclass(frozen=True)
class CampusFeature:
    layer: str
    properties: dict[str, Any]
    geometry: Any


@dataclass(frozen=True)
class NetworkEdge:
    edge_id: str
    from_node: str
    to_node: str
    length_m: float
    geometry: LineString
    verification_status: str
    confidence: str | None
    edge_type: str
    step_free: str
    access_restriction: str
    directed: bool


class CampusData:
    def __init__(self, gis_root: Path):
        self.gis_root = gis_root
        self.buildings = self._load_layer("buildings", "geojson/buildings.geojson")
        self.facilities = self._load_layer("facilities", "geojson/facilities.geojson")
        self.legend_items = self._load_legend_items()
        self.nodes = self._load_layer(
            "network_nodes", "network/network_nodes.geojson"
        )
        self.edges = self._load_layer(
            "network_edges", "network/network_edges.geojson"
        )
        self.pathways = self._load_layer(
            "outdoor_pathways", "geojson/pathways.geojson"
        )
        self.roads = self._load_layer("outdoor_roads", "geojson/outdoor_roads.geojson")
        self.restricted_areas = self._load_layer(
            "restricted_areas", "geojson/restricted_areas.geojson"
        )
        self.checkpoints = self._load_layer(
            "qr_checkpoints", "geojson/qr_checkpoints.geojson"
        )
        self.site_areas = self._load_layer("site_areas", "geojson/site_areas.geojson")
        self.campus_boundary = self._load_layer(
            "campus_boundary", "geojson/campus_boundary.geojson"
        )
        self.node_by_id = {
            str(feature.properties["node_id"]): feature for feature in self.nodes
        }
        self.edge_by_id = {
            str(feature.properties["edge_id"]): self._network_edge(feature)
            for feature in self.edges
        }
        self.checkpoint_by_code = {
            str(feature.properties["qr_payload"]): feature
            for feature in self.checkpoints
        }

    def _load_layer(self, layer: str, relative_path: str) -> list[CampusFeature]:
        path = self.gis_root / relative_path
        if not path.is_file():
            raise FileNotFoundError(f"Required campus data file is missing: {path}")
        with path.open(encoding="utf-8") as source_file:
            collection = json.load(source_file)
        if collection.get("type") != "FeatureCollection":
            raise ValueError(f"{path} is not a GeoJSON FeatureCollection")
        features = []
        for item in collection["features"]:
            properties = item.get("properties") or {}
            geometry_data = item.get("geometry")
            geometry = shape(geometry_data) if geometry_data is not None else None
            features.append(CampusFeature(layer, properties, geometry))
        return features

    @staticmethod
    def _network_edge(feature: CampusFeature) -> NetworkEdge:
        properties = feature.properties
        geometry = feature.geometry
        if not isinstance(geometry, LineString):
            raise ValueError(f"Edge {properties.get('edge_id')} has no line geometry")
        direction = str(properties.get("directed") or "").lower()
        return NetworkEdge(
            edge_id=str(properties["edge_id"]),
            from_node=str(properties["from_node"]),
            to_node=str(properties["to_node"]),
            length_m=float(properties["length_m_approx"]),
            geometry=geometry,
            verification_status=str(properties.get("verification_status") or "unverified"),
            confidence=properties.get("confidence"),
            edge_type=str(properties.get("route_type") or "unknown").lower(),
            step_free=str(properties.get("step_free") or "unknown").lower(),
            access_restriction=str(
                properties.get("access_restriction") or "unknown"
            ).lower(),
            directed=direction.startswith("yes"),
        )

    def _load_legend_items(self) -> list[CampusFeature]:
        path = self.gis_root / "qgis" / "campus-data.gpkg"
        if not path.is_file():
            raise FileNotFoundError(f"Required campus data file is missing: {path}")
        with sqlite3.connect(path) as connection:
            connection.row_factory = sqlite3.Row
            rows = connection.execute(
                "SELECT * FROM legend_items ORDER BY legend_id"
            ).fetchall()
        return [
            CampusFeature(
                "legend_items",
                {key: value for key, value in dict(row).items() if key not in {"fid", "geom"}},
                None,
            )
            for row in rows
        ]

    def manifest(self, dev_enabled: bool) -> dict[str, Any]:
        return {
            "campus_id": str(CAMPUS_ID),
            "campus_code": CAMPUS_CODE,
            "map_version_id": str(MAP_VERSION_ID),
            "map_version": "draft v1",
            "map_status": "draft",
            "coordinate_space": "LOCAL_DRAWING_METRES",
            "srid": 0,
            "georeferenced": False,
            "gps_available": False,
            "gps_status": "unavailable until campus is georeferenced",
            "dev_unverified_data_enabled": dev_enabled,
            "contains_unverified_data": True,
            "banner": "Unverified map data",
            "counts": {
                "buildings": len(self.buildings),
                "facilities": len(self.facilities),
                "legend_items": len(self.legend_items),
                "network_nodes": len(self.nodes),
                "network_edges": len(self.edges),
                "checkpoints": len(self.checkpoints),
                "pathways": len(self.pathways),
                "roads": len(self.roads),
            },
            "buildings": [self._feature_payload(feature) for feature in self.buildings],
            "facilities": [self._feature_payload(feature) for feature in self.facilities],
            "legend_items": [self._feature_payload(feature) for feature in self.legend_items],
            "site_areas": [self._feature_payload(feature) for feature in self.site_areas],
            "checkpoints": [self._feature_payload(feature) for feature in self.checkpoints],
            "campus_boundary": [
                self._feature_payload(feature) for feature in self.campus_boundary
            ],
            "pathways": [self._feature_payload(feature) for feature in self.pathways],
            "roads": [self._feature_payload(feature) for feature in self.roads],
            "restricted_areas": [
                self._feature_payload(feature) for feature in self.restricted_areas
            ],
            "network_nodes": [self._feature_payload(feature) for feature in self.nodes],
            "network_edges": [self._feature_payload(feature) for feature in self.edges],
        }

    @staticmethod
    def _feature_payload(feature: CampusFeature) -> dict[str, Any]:
        return {
            "type": feature.layer,
            "properties": feature.properties,
            "geometry": feature.geometry.__geo_interface__ if feature.geometry else None,
        }

    def search(self, query: str, limit: int = 20) -> list[dict[str, Any]]:
        normalized_query = query.casefold().strip()
        results = []
        for collection in (self.buildings, self.facilities, self.legend_items):
            for feature in collection:
                properties = feature.properties
                name = str(
                    properties.get("building_name")
                    or properties.get("facility_name")
                    or properties.get("label_as_read")
                    or ""
                )
                notes = str(properties.get("notes") or "")
                if normalized_query and normalized_query not in (
                    name + " " + notes
                ).casefold():
                    continue
                results.append(self._search_result(feature, name))
        results.sort(key=lambda result: result["name"].casefold())
        return results[:limit]

    @staticmethod
    def _search_result(feature: CampusFeature, name: str) -> dict[str, Any]:
        properties = feature.properties
        mapped = feature.geometry is not None
        return {
            "id": str(
                properties.get("building_id")
                or properties.get("facility_id")
                or properties.get("legend_id")
            ),
            "name": name,
            "category": properties.get("building_type")
            or properties.get("facility_type")
            or properties.get("legend_group")
            or feature.layer,
            "source_layer": feature.layer,
            "mapped": mapped,
            "routable": False,
            "route_status": (
                "not_mapped_yet"
                if feature.layer == "legend_items"
                else "no_verified_entrance_or_graph_link"
            ),
            "geometry_source": properties.get("geometry_source"),
            "verification_status": properties.get("verification_status", "unverified"),
            "confidence": properties.get("confidence"),
            "used_unverified_data": properties.get("verification_status")
            not in {None, "approved"},
            "dev_banner": (
                "Unverified map data"
                if properties.get("verification_status") != "approved"
                else None
            ),
            "geometry": feature.geometry.__geo_interface__ if mapped else None,
        }

    def resolve_checkpoint(self, code: str) -> dict[str, Any] | None:
        feature = self.checkpoint_by_code.get(code)
        if feature is None:
            return None
        properties = feature.properties
        node_id = str(properties.get("linked_node_id") or "")
        node = self.node_by_id.get(node_id)
        return {
            "checkpoint_id": str(
                uuid5(
                    NAMESPACE_URL,
                    f"limkokwing-campus:checkpoint:{properties.get('checkpoint_id')}",
                )
            ),
            "source_checkpoint_id": str(properties.get("checkpoint_id")),
            "code": code,
            "name": properties.get("checkpoint_name"),
            "node_id": node_id or None,
            "position": node.geometry.__geo_interface__ if node and node.geometry else None,
            "verification_status": str(properties.get("verification_status")),
            "installation_status": str(properties.get("installation_status")),
            "geometry_source": properties.get("geometry_source"),
            "confidence": properties.get("confidence"),
        }

    def data_issues(self) -> list[dict[str, Any]]:
        path = self.gis_root / "scripts" / "build_report.json"
        issues = [
            {
                "code": "unlabelled_buildings",
                "severity": "warning",
                "count": 7,
                "message": "BLD-U01..BLD-U07 are unlabelled in the source map.",
            },
            {
                "code": "missing_lecture_room_5",
                "severity": "warning",
                "message": "Lecture Room 5 is missing from the source legend.",
            },
            {
                "code": "reprography_not_found",
                "severity": "warning",
                "message": "Reprography was not found in the source legend.",
            },
            {
                "code": "entrances_not_mapped",
                "severity": "blocking",
                "count": 0,
                "message": "Building entrances are not mapped; building routes are unavailable.",
            },
            {
                "code": "checkpoints_proposed_not_installed",
                "severity": "warning",
                "count": len(self.checkpoints),
                "message": "QR checkpoints are proposed and not installed.",
            },
        ]
        if path.is_file():
            with path.open(encoding="utf-8") as source_file:
                report = json.load(source_file)
            smoke_test_matches = (
                report.get("checks", {})
                .get("routing_smoke_test", {})
                .get("astar_matches", False)
            )
            message = (
                "Source routing smoke test matches, but path data remains unverified."
                if smoke_test_matches
                else "Source network has not been field verified."
            )
            issues.append(
                {"code": "network_unverified", "severity": "warning", "message": message}
            )
        else:
            raise FileNotFoundError(f"Required GIS report is missing: {path}")
        return issues

    @staticmethod
    def local_point(node_id: str, data: "CampusData") -> Point | None:
        node = data.node_by_id.get(node_id)
        return node.geometry if node and isinstance(node.geometry, Point) else None


@lru_cache
def get_campus_data() -> CampusData:
    return CampusData(get_settings().gis_root)
