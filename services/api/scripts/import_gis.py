#!/usr/bin/env python3
"""Import the supplied local-metre GIS package into the current draft map."""

from __future__ import annotations

import argparse
import csv
import json
import os
import sqlite3
import sys
from pathlib import Path
from typing import Any
from uuid import NAMESPACE_URL, UUID, uuid5

from shapely import from_wkb, to_wkb

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from shapely.geometry import shape

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_GIS_ROOT = REPOSITORY_ROOT / "gis"
CAMPUS_ID = uuid5(NAMESPACE_URL, "limkokwing-campus:freetown")
MAP_VERSION_ID = uuid5(NAMESPACE_URL, "limkokwing-campus:freetown:draft:v1")
CURRENT_SCHEMA_REVISION = "0002_graph_sessions"
EXPECTED_LAYER_COUNTS = {
    "campus_boundary": 1,
    "buildings": 14,
    "facilities": 4,
    "indoor_rooms": 0,
    "indoor_corridors": 0,
    "entrances": 0,
    "outdoor_pathways": 6,
    "intersections": 7,
    "stairs_and_ramps": 0,
    "restricted_areas": 0,
    "qr_checkpoints": 6,
    "outdoor_roads": 2,
    "site_areas": 5,
    "network_nodes": 7,
    "network_edges": 6,
    "legend_items": 42,
}
ID_FIELDS = (
    "building_id",
    "boundary_id",
    "facility_id",
    "room_id",
    "corridor_id",
    "entrance_id",
    "path_id",
    "node_id",
    "feature_id",
    "area_id",
    "checkpoint_id",
    "road_id",
    "edge_id",
    "legend_id",
    "connection_id",
    "link_id",
    "indoor_node_id",
    "indoor_edge_id",
)
GEOJSON_LAYER_NAMES = {"pathways": "outdoor_pathways"}
GEOJSON_SOURCE_FILES = {
    **{
        path: f"geojson/{path}.geojson"
        for path in (
            "campus_boundary",
            "buildings",
            "facilities",
            "indoor_corridors",
            "indoor_rooms",
            "entrances",
            "intersections",
            "pathways",
            "outdoor_roads",
            "qr_checkpoints",
            "restricted_areas",
            "site_areas",
            "stairs_and_ramps",
        )
    },
    "network_nodes": "network/network_nodes.geojson",
    "network_edges": "network/network_edges.geojson",
}


def stable_id(namespace: str, source_id: str) -> UUID:
    return uuid5(NAMESPACE_URL, f"limkokwing-campus:{namespace}:{source_id}")


class SourceValidationError(ValueError):
    """Raised when source data does not meet the starter project's counts."""


def _read_gpkg_geometry(blob: bytes | None):
    if blob is None:
        return None
    if len(blob) < 8 or blob[:2] != b"GP":
        raise SourceValidationError("Encountered an invalid GeoPackage geometry blob")
    flags = blob[3]
    envelope_type = (flags >> 1) & 0b111
    envelope_sizes = {0: 0, 1: 32, 2: 48, 3: 32, 4: 64}
    if envelope_type not in envelope_sizes:
        raise SourceValidationError(
            f"Unsupported GeoPackage envelope type: {envelope_type}"
        )
    wkb_offset = 8 + envelope_sizes[envelope_type]
    if len(blob) <= wkb_offset:
        raise SourceValidationError("GeoPackage geometry has an empty WKB payload")
    return from_wkb(blob[wkb_offset:])


def _source_id(layer: str, properties: dict[str, Any]) -> str:
    for field in ID_FIELDS:
        value = properties.get(field)
        if value is not None and str(value).strip():
            return str(value)
    if properties.get("id") is not None:
        return str(properties["id"])
    raise SourceValidationError(f"{layer} row has no stable source identifier")


def validate_source(gis_root: Path) -> dict[str, int]:
    gpkg_path = gis_root / "qgis" / "campus-data.gpkg"
    if not gpkg_path.is_file():
        raise SourceValidationError(f"GeoPackage not found: {gpkg_path}")

    with sqlite3.connect(gpkg_path) as connection:
        tables = {
            table: int(count)
            for table, count in connection.execute(
                "SELECT table_name, feature_count FROM gpkg_ogr_contents"
            )
        }
        tables.update(
            {
                table: int(connection.execute(f'SELECT count(*) FROM "{table}"').fetchone()[0])
                for (table,) in connection.execute(
                    "SELECT table_name FROM gpkg_contents"
                )
                if table not in tables
            }
        )

    errors = []
    for layer, expected in EXPECTED_LAYER_COUNTS.items():
        actual = tables.get(layer)
        if actual != expected:
            errors.append(f"{layer}: expected {expected}, found {actual}")

    geojson_counts = {}
    for path in sorted((gis_root / "geojson").glob("*.geojson")):
        try:
            with path.open(encoding="utf-8") as source_file:
                collection = json.load(source_file)
        except (OSError, json.JSONDecodeError) as error:
            errors.append(f"{path.name}: could not read GeoJSON ({error})")
            continue
        features = collection.get("features")
        if not isinstance(features, list):
            errors.append(f"{path.name}: expected a GeoJSON FeatureCollection")
            continue
        layer = GEOJSON_LAYER_NAMES.get(path.stem, path.stem)
        geojson_counts[layer] = len(features)
        expected = EXPECTED_LAYER_COUNTS.get(layer)
        if expected is not None and len(features) != expected:
            errors.append(
                f"{path.name}: expected {expected} features, found {len(features)}"
            )

    for layer in ("network_nodes", "network_edges"):
        path = gis_root / GEOJSON_SOURCE_FILES[layer]
        try:
            with path.open(encoding="utf-8") as source_file:
                feature_count = len(json.load(source_file)["features"])
        except (OSError, KeyError, TypeError, json.JSONDecodeError) as error:
            errors.append(f"{path.name}: could not read network GeoJSON ({error})")
            continue
        geojson_counts[layer] = feature_count
        expected = EXPECTED_LAYER_COUNTS[layer]
        if feature_count != expected:
            errors.append(
                f"{path.name}: expected {expected} features, found {feature_count}"
            )

    inventory_counts = (
        ("network/network_nodes.csv", "network_nodes", 7),
        ("network/network_edges.csv", "network_edges", 6),
        ("inventory/qr_checkpoint_inventory.csv", "qr_checkpoints", 6),
    )
    for relative_path, layer, expected in inventory_counts:
        path = gis_root / relative_path
        if not path.is_file():
            errors.append(f"Required inventory file is missing: {relative_path}")
            continue
        with path.open(encoding="utf-8", newline="") as source_file:
            row_count = sum(1 for _ in csv.DictReader(source_file))
        if row_count != expected:
            errors.append(
                f"{relative_path}: expected {expected} rows, found {row_count}"
            )

    adjacency_edges: dict[str, set[tuple[str, str]]] = {}
    adjacency_path = gis_root / "network" / "adjacency.json"
    try:
        with adjacency_path.open(encoding="utf-8") as source_file:
            adjacency = json.load(source_file)
        adjacency_nodes = adjacency["adjacency"]
        for source_node, neighbors in adjacency_nodes.items():
            for neighbor in neighbors:
                edge_id = neighbor["edge_id"]
                adjacency_edges.setdefault(edge_id, set()).add(
                    (source_node, neighbor["to"])
                )
        if len(adjacency_nodes) != EXPECTED_LAYER_COUNTS["network_nodes"]:
            errors.append(
                "adjacency.json: node count does not match the validation report"
            )
        if len(adjacency_edges) != EXPECTED_LAYER_COUNTS["network_edges"]:
            errors.append(
                "adjacency.json: edge count does not match the validation report"
            )
    except (OSError, KeyError, TypeError, json.JSONDecodeError) as error:
        errors.append(f"adjacency.json: could not read graph ({error})")

    edge_csv = gis_root / "network" / "network_edges.csv"
    if edge_csv.is_file():
        with edge_csv.open(encoding="utf-8", newline="") as source_file:
            edge_rows = {
                row["edge_id"]: (row["from_node"], row["to_node"])
                for row in csv.DictReader(source_file)
            }
        for edge_id, endpoints in edge_rows.items():
            expected_pair = (endpoints[0], endpoints[1])
            actual_pairs = adjacency_edges.get(edge_id, set())
            if actual_pairs != {expected_pair, expected_pair[::-1]}:
                errors.append(
                    f"adjacency.json: edge {edge_id} does not match network_edges.csv"
                )

    if errors:
        raise SourceValidationError("GIS source validation failed:\n- " + "\n- ".join(errors))
    return {**tables, **geojson_counts}


def _iter_gpkg_rows(gpkg_path: Path):
    connection = sqlite3.connect(gpkg_path)
    connection.row_factory = sqlite3.Row
    try:
        layers = connection.execute(
            """
            SELECT table_name
            FROM gpkg_contents
            WHERE data_type IN ('features', 'attributes')
            ORDER BY table_name
            """
        ).fetchall()
        for layer_row in layers:
            layer = layer_row["table_name"]
            columns = [
                row["name"] for row in connection.execute(f'PRAGMA table_info("{layer}")')
            ]
            has_geometry = "geom" in columns
            for row in connection.execute(f'SELECT * FROM "{layer}"'):
                data = dict(row)
                raw_geometry = data.pop("geom", None) if has_geometry else None
                data.pop("fid", None)
                geometry = _read_gpkg_geometry(raw_geometry)
                yield layer, data, geometry
    finally:
        connection.close()


def _read_geojson_features(gis_root: Path) -> dict[str, dict[str, tuple[dict[str, Any], Any]]]:
    features_by_layer: dict[str, dict[str, tuple[dict[str, Any], Any]]] = {}
    for source_name, relative_path in GEOJSON_SOURCE_FILES.items():
        layer = GEOJSON_LAYER_NAMES.get(source_name, source_name)
        path = gis_root / relative_path
        try:
            with path.open(encoding="utf-8") as source_file:
                collection = json.load(source_file)
        except (OSError, json.JSONDecodeError) as error:
            raise SourceValidationError(f"Could not load {relative_path}: {error}") from error
        layer_features = features_by_layer.setdefault(layer, {})
        for feature in collection["features"]:
            properties = feature.get("properties") or {}
            source_id = _source_id(layer, properties)
            if source_id in layer_features:
                raise SourceValidationError(
                    f"{relative_path} contains duplicate feature id {source_id}"
                )
            geometry_data = feature.get("geometry")
            geometry = shape(geometry_data) if geometry_data is not None else None
            layer_features[source_id] = (properties, geometry)
    return features_by_layer


def _read_network_csv(gis_root: Path, filename: str, id_field: str):
    with (gis_root / "network" / filename).open(
        encoding="utf-8", newline=""
    ) as source_file:
        return {
            row[id_field]: row
            for row in csv.DictReader(source_file)
        }


def _load_source_records(
    gis_root: Path,
) -> list[tuple[str, dict[str, Any], Any]]:
    gpkg_records = list(_iter_gpkg_rows(gis_root / "qgis" / "campus-data.gpkg"))
    geojson_records = _read_geojson_features(gis_root)
    network_rows = {
        "network_nodes": _read_network_csv(gis_root, "network_nodes.csv", "node_id"),
        "network_edges": _read_network_csv(gis_root, "network_edges.csv", "edge_id"),
    }
    gpkg_ids = {
        layer: {_source_id(layer, properties) for row_layer, properties, _ in gpkg_records if row_layer == layer}
        for layer in geojson_records
    }
    for layer, source_features in geojson_records.items():
        if set(source_features) != gpkg_ids.get(layer, set()):
            raise SourceValidationError(
                f"{layer}: GeoPackage and GeoJSON feature identifiers differ"
            )

    records = []
    for layer, properties, gpkg_geometry in gpkg_records:
        source_id = _source_id(layer, properties)
        geojson_feature = geojson_records.get(layer, {}).get(source_id)
        if geojson_feature is not None:
            geojson_properties, geojson_geometry = geojson_feature
            if gpkg_geometry is not None and geojson_geometry is not None:
                if not gpkg_geometry.equals(geojson_geometry):
                    raise SourceValidationError(
                        f"{layer}/{source_id}: GeoPackage and GeoJSON geometry differ"
                    )
            properties = {**properties, **geojson_properties}
            geometry = geojson_geometry
        else:
            geometry = gpkg_geometry

        if layer in network_rows:
            network_row = network_rows[layer].get(source_id)
            if network_row is None:
                raise SourceValidationError(
                    f"{layer}/{source_id}: missing from its network CSV"
                )
            properties = {**properties, **network_row}
            for field in ("degree", "local_x", "local_y", "length_m_approx"):
                if field in properties and properties[field] not in (None, ""):
                    properties[field] = float(properties[field])
            if "degree" in properties:
                properties["degree"] = int(properties["degree"])
        records.append((layer, properties, geometry))
    return records


def _normalized_status(properties: dict[str, Any]) -> str:
    source_status = str(properties.get("verification_status") or "").lower()
    if source_status not in {"unverified", "proposed"}:
        raise SourceValidationError(
            "Source feature status must remain unverified/proposed in draft import; "
            f"found {source_status!r}"
        )
    return "unverified"


def _insert_feature(connection, layer: str, properties: dict[str, Any], geometry) -> None:
    source_id = _source_id(layer, properties)
    feature_id = stable_id(f"{MAP_VERSION_ID}:{layer}", source_id)
    source_status = _normalized_status(properties)
    geometry_source = properties.get("geometry_source")
    confidence = properties.get("confidence")
    geometry_wkb = to_wkb(geometry, byte_order=1) if geometry is not None else None
    connection.execute(
        text(
            """
            INSERT INTO gis_features (
              id, campus_id, map_version_id, source_layer, source_id,
              properties, geometry, status, geometry_source,
              verification_status, confidence
            ) VALUES (
              :id, :campus_id, :map_version_id, :source_layer, :source_id,
              CAST(:properties AS jsonb),
              CASE WHEN :geometry IS NULL THEN NULL
                   ELSE ST_GeomFromWKB(:geometry, 0) END,
              'draft', :geometry_source, :verification_status, :confidence
            )
            ON CONFLICT (campus_id, map_version_id, source_layer, source_id)
            DO UPDATE SET
              properties = EXCLUDED.properties,
              geometry = EXCLUDED.geometry,
              status = 'draft',
              geometry_source = EXCLUDED.geometry_source,
              verification_status = EXCLUDED.verification_status,
              confidence = EXCLUDED.confidence,
              imported_at = now()
            """
        ),
        {
            "id": feature_id,
            "campus_id": CAMPUS_ID,
            "map_version_id": MAP_VERSION_ID,
            "source_layer": layer,
            "source_id": source_id,
            "properties": json.dumps(properties, ensure_ascii=False),
            "geometry": geometry_wkb,
            "geometry_source": geometry_source,
            "verification_status": source_status,
            "confidence": confidence,
        },
    )


def _geometry_parameter(geometry):
    if geometry is None:
        raise SourceValidationError("Required source geometry is missing")
    return to_wkb(geometry, byte_order=1)


def _import_core_records(connection, records: list[tuple[str, dict[str, Any], Any]]) -> None:
    by_layer: dict[str, list[tuple[dict[str, Any], Any]]] = {}
    for layer, properties, geometry in records:
        by_layer.setdefault(layer, []).append((properties, geometry))

    boundary = by_layer["campus_boundary"][0][1]
    connection.execute(
        text(
            """
            INSERT INTO campuses (id, code, name, description, boundary, status)
            VALUES (
              :id, 'LKU-FREETOWN', 'Limkokwing University Regent Road Campus',
              'Preliminary local drawing; not georeferenced or field verified.',
              ST_Multi(ST_GeomFromWKB(:boundary, 0)), 'draft'
            )
            ON CONFLICT (id) DO UPDATE SET
              boundary = EXCLUDED.boundary,
              status = 'draft',
              updated_at = now()
            """
        ),
        {"id": CAMPUS_ID, "boundary": _geometry_parameter(boundary)},
    )
    connection.execute(
        text(
            """
            INSERT INTO map_versions (
              id, campus_id, version_number, title, change_summary, status
            ) VALUES (
              :id, :campus_id, 1, 'draft v1',
              'Imported from the preliminary local-metre GIS starter data.',
              'draft'
            )
            ON CONFLICT (id) DO UPDATE SET
              title = 'draft v1',
              status = 'draft',
              change_summary = EXCLUDED.change_summary
            """
        ),
        {"id": MAP_VERSION_ID, "campus_id": CAMPUS_ID},
    )

    building_ids: dict[str, UUID] = {}
    for properties, geometry in by_layer.get("buildings", []):
        source_id = str(properties["building_id"])
        building_id = stable_id("building", source_id)
        building_ids[source_id] = building_id
        connection.execute(
            text(
                """
                INSERT INTO buildings (
                  id, campus_id, map_version_id, source_id, code, name,
                  description, footprint, access_status, geometry_source,
                  verification_status, confidence
                ) VALUES (
                  :id, :campus_id, :map_version_id, :source_id, :code, :name,
                  :description, ST_Multi(ST_GeomFromWKB(:geometry, 0)),
                  'draft', :geometry_source, 'unverified', :confidence
                )
                ON CONFLICT (campus_id, map_version_id, source_id)
                DO UPDATE SET
                  code = EXCLUDED.code, name = EXCLUDED.name,
                  description = EXCLUDED.description,
                  footprint = EXCLUDED.footprint, access_status = 'draft',
                  geometry_source = EXCLUDED.geometry_source,
                  verification_status = 'unverified',
                  confidence = EXCLUDED.confidence
                """
            ),
            {
                "id": building_id,
                "campus_id": CAMPUS_ID,
                "map_version_id": MAP_VERSION_ID,
                "source_id": source_id,
                "code": properties["building_code"],
                "name": properties["building_name"],
                "description": properties.get("notes"),
                "geometry": _geometry_parameter(geometry),
                "geometry_source": properties.get("geometry_source"),
                "confidence": properties.get("confidence"),
            },
        )

    for properties, geometry in by_layer.get("facilities", []):
        source_id = str(properties["facility_id"])
        connection.execute(
            text(
                """
                INSERT INTO campus_locations (
                  id, campus_id, map_version_id, source_id, code, name,
                  description, category, location_point, status,
                  geometry_source, verification_status, confidence
                ) VALUES (
                  :id, :campus_id, :map_version_id, :source_id, :code, :name,
                  :description, :category, ST_GeomFromWKB(:geometry, 0),
                  'draft', :geometry_source, 'unverified', :confidence
                )
                ON CONFLICT (campus_id, map_version_id, source_id)
                DO UPDATE SET
                  code = EXCLUDED.code, name = EXCLUDED.name,
                  description = EXCLUDED.description,
                  category = EXCLUDED.category,
                  location_point = EXCLUDED.location_point,
                  status = 'draft',
                  geometry_source = EXCLUDED.geometry_source,
                  verification_status = 'unverified',
                  confidence = EXCLUDED.confidence
                """
            ),
            {
                "id": stable_id("location", source_id),
                "campus_id": CAMPUS_ID,
                "map_version_id": MAP_VERSION_ID,
                "source_id": source_id,
                "code": source_id,
                "name": properties["facility_name"],
                "description": properties.get("notes"),
                "category": properties.get("facility_type") or "site_facility",
                "geometry": _geometry_parameter(geometry),
                "geometry_source": properties.get("geometry_source"),
                "confidence": properties.get("confidence"),
            },
        )

    node_ids: dict[str, UUID] = {}
    for properties, geometry in by_layer.get("network_nodes", []):
        source_id = str(properties["node_id"])
        node_id = stable_id("node", source_id)
        node_ids[source_id] = node_id
        node_type = str(properties.get("node_type") or "other")
        if node_type not in {
            "path_intersection",
            "building_entrance",
            "corridor_junction",
            "room_access",
            "stair_landing",
            "elevator_lobby",
            "ramp_connection",
            "checkpoint",
            "other",
        }:
            node_type = "other"
        connection.execute(
            text(
                """
                INSERT INTO pedestrian_nodes (
                  id, campus_id, map_version_id, source_node_id, node_type,
                  label, position, accessible, status, geometry_source,
                  verification_status, confidence
                ) VALUES (
                  :id, :campus_id, :map_version_id, :source_node_id, :node_type,
                  :label, ST_GeomFromWKB(:geometry, 0), NULL, 'draft',
                  :geometry_source, 'unverified', :confidence
                )
                ON CONFLICT (campus_id, map_version_id, source_node_id)
                DO UPDATE SET
                  node_type = EXCLUDED.node_type, label = EXCLUDED.label,
                  position = EXCLUDED.position, accessible = NULL,
                  status = 'draft',
                  geometry_source = EXCLUDED.geometry_source,
                  verification_status = 'unverified',
                  confidence = EXCLUDED.confidence
                """
            ),
            {
                "id": node_id,
                "campus_id": CAMPUS_ID,
                "map_version_id": MAP_VERSION_ID,
                "source_node_id": source_id,
                "node_type": node_type,
                "label": source_id,
                "geometry": _geometry_parameter(geometry),
                "geometry_source": properties.get("geometry_source"),
                "confidence": properties.get("confidence"),
            },
        )

    edge_types = {
        "pedestrian": "outdoor_path",
        "corridor": "corridor",
        "stairs": "stairs",
        "ramp": "ramp",
        "elevator": "elevator",
        "doorway": "doorway",
    }
    for properties, geometry in by_layer.get("network_edges", []):
        source_id = str(properties["edge_id"])
        from_node = str(properties["from_node"])
        to_node = str(properties["to_node"])
        if from_node not in node_ids or to_node not in node_ids:
            raise SourceValidationError(
                f"Edge {source_id} references a missing graph node"
            )
        raw_step_free = str(properties.get("step_free") or "").lower()
        step_free = True if raw_step_free == "yes" else False if raw_step_free == "no" else None
        directed = str(properties.get("directed") or "").lower()
        connection.execute(
            text(
                """
                INSERT INTO pedestrian_edges (
                  id, campus_id, map_version_id, source_edge_id,
                  from_node_id, to_node_id, edge_type, path_geometry,
                  length_m, bidirectional, step_free, surface_type,
                  access_status, access_restriction, geometry_source,
                  verification_status, confidence
                ) VALUES (
                  :id, :campus_id, :map_version_id, :source_edge_id,
                  :from_node_id, :to_node_id, :edge_type,
                  ST_GeomFromWKB(:geometry, 0), :length_m, :bidirectional,
                  :step_free, :surface_type, 'draft', :access_restriction,
                  :geometry_source, 'unverified', :confidence
                )
                ON CONFLICT (campus_id, map_version_id, source_edge_id)
                DO UPDATE SET
                  from_node_id = EXCLUDED.from_node_id,
                  to_node_id = EXCLUDED.to_node_id,
                  edge_type = EXCLUDED.edge_type,
                  path_geometry = EXCLUDED.path_geometry,
                  length_m = EXCLUDED.length_m,
                  bidirectional = EXCLUDED.bidirectional,
                  step_free = EXCLUDED.step_free,
                  surface_type = EXCLUDED.surface_type,
                  access_status = 'draft',
                  access_restriction = EXCLUDED.access_restriction,
                  geometry_source = EXCLUDED.geometry_source,
                  verification_status = 'unverified',
                  confidence = EXCLUDED.confidence
                """
            ),
            {
                "id": stable_id("edge", source_id),
                "campus_id": CAMPUS_ID,
                "map_version_id": MAP_VERSION_ID,
                "source_edge_id": source_id,
                "from_node_id": node_ids[from_node],
                "to_node_id": node_ids[to_node],
                "edge_type": edge_types.get(properties.get("route_type"), "other"),
                "geometry": _geometry_parameter(geometry),
                "length_m": properties["length_m_approx"],
                "bidirectional": "no" in directed or "bidirectional" in directed,
                "step_free": step_free,
                "surface_type": properties.get("surface"),
                "access_restriction": properties.get("access_restriction"),
                "geometry_source": properties.get("geometry_source"),
                "confidence": properties.get("confidence"),
            },
        )

    for properties, geometry in by_layer.get("qr_checkpoints", []):
        source_id = str(properties["checkpoint_id"])
        linked_node_id = node_ids.get(str(properties.get("linked_node_id") or ""))
        connection.execute(
            text(
                """
                INSERT INTO checkpoints (
                  id, campus_id, map_version_id, source_id, linked_node_id,
                  code, name, checkpoint_type, position, status,
                  verification_status, installation_status, geometry_source,
                  public_access
                ) VALUES (
                  :id, :campus_id, :map_version_id, :source_id, :linked_node_id,
                  :code, :name, :checkpoint_type,
                  ST_GeomFromWKB(:geometry, 0), 'draft', 'unverified',
                  :installation_status, :geometry_source, TRUE
                )
                ON CONFLICT (campus_id, map_version_id, source_id)
                DO UPDATE SET
                  linked_node_id = EXCLUDED.linked_node_id,
                  code = EXCLUDED.code, name = EXCLUDED.name,
                  checkpoint_type = EXCLUDED.checkpoint_type,
                  position = EXCLUDED.position, status = 'draft',
                  verification_status = 'unverified',
                  installation_status = EXCLUDED.installation_status,
                  geometry_source = EXCLUDED.geometry_source
                """
            ),
            {
                "id": stable_id("checkpoint", source_id),
                "campus_id": CAMPUS_ID,
                "map_version_id": MAP_VERSION_ID,
                "source_id": source_id,
                "linked_node_id": linked_node_id,
                "code": properties["qr_payload"],
                "name": properties["checkpoint_name"],
                "checkpoint_type": properties.get("location_type") or "other",
                "geometry": _geometry_parameter(geometry),
                "installation_status": properties.get("installation_status")
                or "not_installed",
                "geometry_source": properties.get("geometry_source"),
            },
        )

    for properties, _ in by_layer.get("legend_items", []):
        source_id = str(properties["legend_id"])
        connection.execute(
            text(
                """
                INSERT INTO legend_items (
                  id, campus_id, map_version_id, source_id, label_as_read,
                  legend_group, located_on_map, map_feature_id, status,
                  verification_status, notes
                ) VALUES (
                  :id, :campus_id, :map_version_id, :source_id, :label,
                  :legend_group, :located_on_map, :map_feature_id,
                  'draft', 'unverified', :notes
                )
                ON CONFLICT (campus_id, map_version_id, source_id)
                DO UPDATE SET
                  label_as_read = EXCLUDED.label_as_read,
                  legend_group = EXCLUDED.legend_group,
                  located_on_map = EXCLUDED.located_on_map,
                  map_feature_id = EXCLUDED.map_feature_id,
                  status = 'draft', verification_status = 'unverified',
                  notes = EXCLUDED.notes
                """
            ),
            {
                "id": stable_id("legend", source_id),
                "campus_id": CAMPUS_ID,
                "map_version_id": MAP_VERSION_ID,
                "source_id": source_id,
                "label": properties["label_as_read"],
                "legend_group": properties.get("legend_group"),
                "located_on_map": properties.get("located_on_map") == "yes",
                "map_feature_id": properties.get("map_feature_id"),
                "notes": properties.get("notes"),
            },
        )


def import_source(gis_root: Path, database_url: str) -> None:
    counts = validate_source(gis_root)
    gpkg_path = gis_root / "qgis" / "campus-data.gpkg"
    records = _load_source_records(gis_root)
    engine = create_engine(database_url, pool_pre_ping=True)
    try:
        with engine.begin() as connection:
            try:
                current_revision = connection.execute(
                    text("SELECT version_num FROM alembic_version")
                ).scalar_one()
            except SQLAlchemyError as error:
                raise RuntimeError(
                    "Database migration is not applied. Run `alembic upgrade head` first."
                ) from error
            if current_revision != CURRENT_SCHEMA_REVISION:
                raise RuntimeError(
                    f"Expected migration {CURRENT_SCHEMA_REVISION}, found {current_revision!r}"
                )

            _import_core_records(connection, records)
            for layer, properties, geometry in records:
                _insert_feature(connection, layer, properties, geometry)
    finally:
        engine.dispose()

    print("Imported map version draft v1 in LOCAL_DRAWING_METRES (SRID 0).")
    print("Feature counts validated against the GIS validation report:")
    for layer in sorted(EXPECTED_LAYER_COUNTS):
        print(f"  {layer}: {counts[layer]}")
    print("All imported records are draft/unverified; no local coordinates were projected.")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gis-root", type=Path, default=DEFAULT_GIS_ROOT)
    parser.add_argument(
        "--validate-only",
        action="store_true",
        help="Validate source counts and inventories without connecting to PostgreSQL.",
    )
    arguments = parser.parse_args(argv)
    try:
        counts = validate_source(arguments.gis_root)
        if arguments.validate_only:
            print("GIS source validation passed.")
            for layer in sorted(EXPECTED_LAYER_COUNTS):
                print(f"  {layer}: {counts[layer]}")
            return 0
        database_url = os.getenv("DATABASE_URL")
        if not database_url:
            raise RuntimeError(
                "DATABASE_URL is not set. See .env.example and run Alembic before importing."
            )
        import_source(arguments.gis_root, database_url)
    except (OSError, sqlite3.Error, SourceValidationError, RuntimeError) as error:
        print(f"GIS import failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
