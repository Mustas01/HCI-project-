from pathlib import Path

import pytest

from scripts.import_gis import (
    DEFAULT_GIS_ROOT,
    EXPECTED_LAYER_COUNTS,
    SourceValidationError,
    _iter_gpkg_rows,
    _load_source_records,
    _normalized_status,
    stable_id,
    validate_source,
)


def test_starter_counts_match_validation_report() -> None:
    counts = validate_source(DEFAULT_GIS_ROOT)

    assert {layer: counts[layer] for layer in EXPECTED_LAYER_COUNTS} == {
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


def test_import_geometry_is_read_as_local_metres() -> None:
    records = list(_iter_gpkg_rows(DEFAULT_GIS_ROOT / "qgis" / "campus-data.gpkg"))
    node = next(
        properties
        for layer, properties, geometry in records
        if layer == "network_nodes" and properties["node_id"] == "N01"
    )
    geometry = next(
        geometry
        for layer, properties, geometry in records
        if layer == "network_nodes" and properties["node_id"] == "N01"
    )

    assert (geometry.x, geometry.y) == pytest.approx((node["local_x"], node["local_y"]))
    assert 0 <= geometry.x < 150
    assert 0 <= geometry.y < 110


def test_ids_are_stable_across_import_runs() -> None:
    assert stable_id("node", "N01") == stable_id("node", "N01")
    assert stable_id("node", "N01") != stable_id("node", "N02")


def test_import_records_match_geojson_and_network_sources() -> None:
    records = _load_source_records(DEFAULT_GIS_ROOT)
    graph_edges = [record for record in records if record[0] == "network_edges"]

    assert len(records) == 100
    assert len(graph_edges) == EXPECTED_LAYER_COUNTS["network_edges"]
    assert {
        properties["verification_status"] for _, properties, _ in records
    } == {"unverified", "proposed"}
    assert all(_normalized_status(properties) == "unverified" for _, properties, _ in records)


def test_validator_fails_loudly_when_source_is_missing(tmp_path: Path) -> None:
    with pytest.raises(SourceValidationError, match="GeoPackage not found"):
        validate_source(tmp_path)
