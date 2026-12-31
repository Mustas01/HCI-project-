#!/usr/bin/env python3
"""Export the real survey dataset to the app's EPSG:4326 campus package."""

from __future__ import annotations

import argparse
import csv
import json
import math
from pathlib import Path
from typing import Any

import geopandas as gpd
from pyproj import Transformer
from shapely.geometry import mapping

ROOT = Path(__file__).resolve().parents[3]
EXPECTED_BOUNDS = (-13.3, 8.3, -13.1, 8.5)
PROVENANCE = {
    "geometry_source": "google_my_maps",
    "verification_status": "estimated_from_imagery",
}


def json_value(value: Any) -> Any:
    if hasattr(value, "item"):
        value = value.item()
    if isinstance(value, float) and not math.isfinite(value):
        return None
    return value


def feature_collection(name: str, features: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "type": "FeatureCollection",
        "name": name,
        "crs": {"type": "name", "properties": {"name": "EPSG:4326"}},
        "features": features,
    }


def load_features(path: Path, layer: str, id_field: str) -> list[dict[str, Any]]:
    source = gpd.read_file(path, layer=layer)
    if source.crs is None:
        raise ValueError(f"{path} layer {layer} has no declared CRS.")
    if source.crs.to_epsg() != 32628:
        raise ValueError(f"{path} layer {layer} expected EPSG:32628, found {source.crs}.")
    projected = source.to_crs(4326)
    features = []
    for _, row in projected.iterrows():
        properties = {
            key: json_value(row[key])
            for key in projected.columns
            if key != projected.geometry.name
        }
        feature_id = properties.get(id_field)
        if not feature_id:
            raise ValueError(f"{path} layer {layer} has a missing {id_field}.")
        properties.update(PROVENANCE)
        if layer == "buildings":
            properties["height_m"] = (
                8
                if str(feature_id) in ("BLK-A", "BLK-B", "BLK-C")
                else 4
            )
            properties["height_m_source"] = "illustrative_only"
        properties["source_geometry_note"] = properties.get("source")
        geometry = mapping(row.geometry)
        features.append(
            {
                "type": "Feature",
                "id": str(feature_id),
                "properties": properties,
                "geometry": geometry,
            }
        )
    return features


def validate_coordinate_bounds(features: list[dict[str, Any]], label: str) -> None:
    def visit(value: Any) -> None:
        if (
            isinstance(value, list)
            and len(value) >= 2
            and isinstance(value[0], (float, int))
            and isinstance(value[1], (float, int))
        ):
            longitude, latitude = value[:2]
            west, south, east, north = EXPECTED_BOUNDS
            if not (west <= longitude <= east and south <= latitude <= north):
                raise ValueError(
                    f"{label} coordinate outside Sierra Leone bounds: "
                    f"lon={longitude}, lat={latitude}."
                )
            return
        if isinstance(value, list):
            for item in value:
                visit(item)

    for feature in features:
        visit(feature["geometry"]["coordinates"])


def cross_check_geojson(
    source_dir: Path,
    filename: str,
    gpkg_features: list[dict[str, Any]],
    id_field: str,
) -> None:
    path = source_dir / filename
    source = gpd.read_file(path)
    if source.crs is None:
        raise ValueError(f"{path} has no CRS.")
    if source.crs.to_epsg() not in (4326, 4269, None):
        raise ValueError(f"{path} expected longitude/latitude CRS, found {source.crs}.")
    source_by_id = {
        str(row[id_field]): row.geometry
        for _, row in source.iterrows()
    }
    package_by_id = {
        str(feature["properties"][id_field]): feature
        for feature in gpkg_features
    }
    if source_by_id.keys() != package_by_id.keys():
        raise ValueError(
            f"{filename} IDs disagree with the GeoPackage: "
            f"GeoJSON={sorted(source_by_id)}, GeoPackage={sorted(package_by_id)}."
        )
    for feature_id, geometry in source_by_id.items():
        package_geometry = package_by_id[feature_id]["geometry"]
        from shapely.geometry import shape

        distance = geometry.hausdorff_distance(shape(package_geometry))
        if distance > 0.01:
            raise ValueError(
                f"{filename} geometry disagrees with GeoPackage for "
                f"{feature_id}: {distance:.4f} degree Hausdorff distance."
            )


def geometry_anchor(feature: dict[str, Any]) -> tuple[float, float, str]:
    from shapely.geometry import shape

    geometry = shape(feature["geometry"])
    if geometry.geom_type == "Point":
        point = geometry
        anchor_type = "source_point"
    else:
        point = geometry.centroid
        anchor_type = "geometry_centroid"
    return point.x, point.y, anchor_type


def make_graph(
    buildings: list[dict[str, Any]],
    site_features: list[dict[str, Any]],
    entrances: list[dict[str, Any]],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    to_utm = Transformer.from_crs(4326, 32628, always_xy=True)
    node_inputs: list[tuple[str, str, str, str, dict[str, Any]]] = []
    for feature in buildings:
        props = feature["properties"]
        node_inputs.append(
            (
                f"NODE-{props['building_id']}",
                str(props["building_id"]),
                str(props["name"]),
                "building_anchor",
                feature,
            )
        )
    for feature in site_features:
        props = feature["properties"]
        if props.get("type") == "toilet":
            node_inputs.append(
                (
                    f"NODE-{props['feature_id']}",
                    str(props["feature_id"]),
                    str(props["name"]),
                    "facility_anchor",
                    feature,
                )
            )
    for feature in entrances:
        props = feature["properties"]
        node_inputs.append(
            (
                f"NODE-{props['feature_id']}",
                str(props["feature_id"]),
                str(props["name"]),
                "entrance",
                feature,
            )
        )

    nodes = []
    for node_id, feature_id, label, node_type, feature in node_inputs:
        longitude, latitude, anchor_type = geometry_anchor(feature)
        easting, northing = to_utm.transform(longitude, latitude)
        nodes.append(
            {
                "node_id": node_id,
                "feature_id": feature_id,
                "label": label,
                "node_type": node_type,
                "anchor_type": anchor_type,
                "longitude": longitude,
                "latitude": latitude,
                "easting_m": easting,
                "northing_m": northing,
            }
        )

    candidates: dict[tuple[str, str], float] = {}
    for index, node in enumerate(nodes):
        neighbors = sorted(
            (
                (
                    math.hypot(
                        node["easting_m"] - other["easting_m"],
                        node["northing_m"] - other["northing_m"],
                    ),
                    other["node_id"],
                )
                for other in nodes
                if other["node_id"] != node["node_id"]
            ),
            key=lambda item: item[0],
        )[:3]
        for distance, other_id in neighbors:
            pair = tuple(sorted((node["node_id"], other_id)))
            candidates[pair] = distance

    # Add only the shortest inter-component links needed to connect the demo graph.
    parent = {node["node_id"]: node["node_id"] for node in nodes}

    def find(node_id: str) -> str:
        while parent[node_id] != node_id:
            parent[node_id] = parent[parent[node_id]]
            node_id = parent[node_id]
        return node_id

    def union(first: str, second: str) -> bool:
        root_first, root_second = find(first), find(second)
        if root_first == root_second:
            return False
        parent[root_second] = root_first
        return True

    for first, second in candidates:
        union(first, second)
    all_pairs = sorted(
        (
            math.hypot(
                first["easting_m"] - second["easting_m"],
                first["northing_m"] - second["northing_m"],
            ),
            first["node_id"],
            second["node_id"],
        )
        for index, first in enumerate(nodes)
        for second in nodes[index + 1 :]
    )
    for distance, first_id, second_id in all_pairs:
        if union(first_id, second_id):
            candidates[tuple(sorted((first_id, second_id)))] = distance

    node_by_id = {node["node_id"]: node for node in nodes}
    edges = []
    for index, ((first_id, second_id), distance) in enumerate(
        sorted(candidates.items()), start=1
    ):
        first, second = node_by_id[first_id], node_by_id[second_id]
        edges.append(
            {
                "edge_id": f"DEMO-EDGE-{index:03d}",
                "from_node": first_id,
                "to_node": second_id,
                "length_m": distance,
                "connection_status": "proposed",
                "verification_status": "unverified",
                "metric_coordinates": [
                    [first["easting_m"], first["northing_m"]],
                    [second["easting_m"], second["northing_m"]],
                ],
                "coordinates": [
                    [first["longitude"], first["latitude"]],
                    [second["longitude"], second["latitude"]],
                ],
            }
        )
    return {"nodes": nodes, "edges": edges}, []


def make_aliases(source_dir: Path) -> list[dict[str, Any]]:
    inventory = list(
        csv.DictReader((ROOT / "gis/inventory/feature_inventory.csv").open())
    )
    aliases: list[dict[str, Any]] = []
    explicit = {
        "BLD-A": (None, "needs_review", ["BLK-A"], "The real feature is multipart and the local polygon is one segment of a larger roof mass."),
        "BLD-B": (None, "needs_review", ["BLK-B"], "The labels agree, but side ratios show the local and real outlines have different proportions."),
        "BLD-C-N": (None, "needs_review", ["BLK-C"], "The real dataset has one Block C; the duplicate local structures are unresolved."),
        "BLD-C-S": (None, "needs_review", ["BLK-C"], "The real dataset has one Block C; the duplicate local structures are unresolved."),
        "BLD-D": ("BLK-D", "provisional", [], "Unique matching name and compatible rectangular shape; imagery-derived outlines remain unverified."),
        "BLD-E-NE": (None, "needs_review", ["BLK-E"], "The real dataset has one Block E; the duplicate local structures are unresolved."),
        "BLD-E-W": (None, "needs_review", ["BLK-E"], "Shape is a candidate but position/scale disagree, and the duplicate local structures are unresolved."),
        "FAC-002": (None, "needs_review", ["BLK-CAN-PRT"], "Name is a candidate, but the local point does not establish a match to the real building footprint."),
        "FAC-003": (None, "needs_review", ["TOILET-1"], "The toilet labels are similar, but identity and location have not been verified."),
        "FAC-006": (None, "needs_review", ["PARKING"], "The local numeral is on an open field; the real parking polygon is not the same point."),
        "FAC-007": (None, "needs_review", [], "No volleyball-court feature exists in the real dataset."),
    }
    for row in inventory:
        legacy_id = row["feature_id"]
        if not legacy_id.startswith(("BLD-", "FAC-")):
            continue
        real_id, status, candidates, reason = explicit.get(
            legacy_id,
            (None, "needs_review", [], "No unambiguous corresponding real-data geometry is available."),
        )
        item: dict[str, Any] = {
            "legacy_id": legacy_id,
            "real_data_id": real_id,
            "match_status": status,
            "reason": reason,
        }
        if candidates:
            item["candidate_real_data_ids"] = candidates
        aliases.append(item)
    for row in csv.DictReader((ROOT / "gis/inventory/qr_checkpoint_inventory.csv").open()):
        aliases.append(
            {
                "legacy_id": row["qr_payload"],
                "real_data_id": None,
                "match_status": "needs_review",
                "reason": "Legacy QR placement references drawing-only network nodes; no real-data checkpoint position is established.",
            }
        )
    return aliases


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-dir", type=Path, default=ROOT / "actual real data")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "packages/campus-data/data")
    args = parser.parse_args()
    gpkg = args.source_dir / "campus.gpkg"
    if not gpkg.is_file():
        raise FileNotFoundError(f"Real-data GeoPackage not found: {gpkg}")

    buildings = load_features(gpkg, "buildings", "building_id")
    site_features = load_features(gpkg, "site_polygons", "feature_id")
    entrances = load_features(gpkg, "site_entrances", "feature_id")
    cross_check_geojson(
        args.source_dir, "campus_buildings.geojson", buildings, "building_id"
    )
    cross_check_geojson(
        args.source_dir, "campus_site_features.geojson",
        site_features + entrances, "feature_id"
    )
    for label, features in (
        ("buildings", buildings),
        ("site features", site_features),
        ("entrances", entrances),
    ):
        validate_coordinate_bounds(features, label)

    args.output_dir.mkdir(parents=True, exist_ok=True)
    exports = {
        "buildings.geojson": feature_collection("buildings", buildings),
        "site-features.geojson": feature_collection("site_features", site_features),
        "entrances.geojson": feature_collection("entrances", entrances),
    }
    for name, content in exports.items():
        (args.output_dir / name).write_text(
            json.dumps(content, ensure_ascii=False, indent=2) + "\n"
        )

    rooms = list(csv.DictReader((args.source_dir / "rooms.csv").open()))
    (args.output_dir / "rooms.json").write_text(
        json.dumps(rooms, ensure_ascii=False, indent=2) + "\n"
    )
    legend = []
    for row in csv.DictReader((ROOT / "gis/inventory/feature_inventory.csv").open()):
        if row["layer"] == "legend_items":
            legend.append(
                {
                    "id": row["feature_id"],
                    "name": row["name"],
                    "description": row["notes"],
                }
            )
    (args.output_dir / "legend-items.json").write_text(
        json.dumps(legend, ensure_ascii=False, indent=2) + "\n"
    )
    graph, _ = make_graph(buildings, site_features, entrances)
    (args.output_dir / "demo-network.json").write_text(
        json.dumps(graph, ensure_ascii=False, indent=2) + "\n"
    )
    checkpoints = [
        {
            "code": f"LKU-CP-{index + 7:04d}",
            "node_id": node["node_id"],
            "verification_status": "proposed",
            "installation_status": "not_installed",
            "demo_only": True,
        }
        for index, node in enumerate(graph["nodes"])
    ]
    (args.output_dir / "demo-checkpoints.json").write_text(
        json.dumps(checkpoints, ensure_ascii=False, indent=2) + "\n"
    )
    (args.output_dir / "aliases.json").write_text(
        json.dumps(make_aliases(args.source_dir), ensure_ascii=False, indent=2) + "\n"
    )
    metadata = {
        "coordinate_space": "EPSG:4326",
        "geometry_source": "google_my_maps",
        "verification_status": "estimated_from_imagery",
        "source_gpkg": "actual real data/campus.gpkg",
        "source_geojson_cross_checks": [
            "actual real data/campus_buildings.geojson",
            "actual real data/campus_site_features.geojson",
        ],
        "counts": {
            "buildings": len(buildings),
            "site_features": len(site_features),
            "entrances": len(entrances),
            "rooms_without_geometry": len(rooms),
            "legend_items_without_geometry": len(legend),
            "demo_nodes": len(graph["nodes"]),
            "proposed_demo_edges": len(graph["edges"]),
            "demo_checkpoints": len(checkpoints),
        },
        "network_mode": "demo_only",
        "production_routing_enabled": False,
    }
    (args.output_dir / "metadata.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2) + "\n"
    )
    bundled_data = {
        "buildingsGeoJson": exports["buildings.geojson"],
        "siteFeaturesGeoJson": exports["site-features.geojson"],
        "entrancesGeoJson": exports["entrances.geojson"],
        "legendItems": legend,
        "rooms": rooms,
        "aliases": make_aliases(args.source_dir),
        "network": graph,
        "checkpoints": checkpoints,
        "networkGeoJson": json.loads(
            (ROOT / "campus-network.geojson").read_text()
        ),
        "destinationsGeoJson": json.loads(
            (ROOT / "destinations.geojson").read_text()
        ),
    }
    bundled_module = "\n".join(
        f"export const {name}: unknown = JSON.parse({json.dumps(json.dumps(content, ensure_ascii=False))});"
        for name, content in bundled_data.items()
    )
    (args.output_dir.parent / "generated-data.ts").write_text(
        bundled_module + "\n"
    )
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    main()
