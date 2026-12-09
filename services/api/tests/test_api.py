from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.security import DevelopmentAuthProvider, get_auth_provider
from app.db.models import Base
from app.db.session import get_db
from app.main import app
from app.modules.campuses.data import CAMPUS_ID, CampusData, get_campus_data
from app.modules.routing.service import CampusRouter

GIS_ROOT = Path(__file__).resolve().parents[3] / "gis"
USER_ID = UUID("b1dc3559-f81e-4e8e-a31a-905800180001")
OTHER_USER_ID = UUID("b1dc3559-f81e-4e8e-a31a-905800180002")


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("DEV_ALLOW_UNVERIFIED_MAP_DATA", "true")
    monkeypatch.setenv("AUTH_PROVIDER", "development")
    get_settings.cache_clear()

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    test_session = sessionmaker(bind=engine, expire_on_commit=False)

    def override_db():
        session = test_session()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_auth_provider] = DevelopmentAuthProvider
    app.dependency_overrides[get_campus_data] = lambda: CampusData(GIS_ROOT)
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()
    get_settings.cache_clear()


def headers(
    user_id: UUID = USER_ID,
    roles: str = "student",
    campus_id: UUID = CAMPUS_ID,
) -> dict[str, str]:
    return {
        "X-User-Id": str(user_id),
        "X-User-Roles": roles,
        "X-Campus-Ids": str(campus_id),
    }


def test_astar_matches_dijkstra_for_every_node_pair(client) -> None:
    data = CampusData(GIS_ROOT)
    router = CampusRouter(data, dev_allow_unverified=True)

    for origin in data.node_by_id:
        for destination in data.node_by_id:
            astar = router.calculate(origin, destination, algorithm="astar")
            dijkstra = router.calculate(origin, destination, algorithm="dijkstra")
            assert astar.distance_m == pytest.approx(dijkstra.distance_m)
            assert astar.edge_ids == dijkstra.edge_ids


def test_map_manifest_and_public_search_disclose_unverified_local_data(client) -> None:
    manifest_response = client.get(f"/api/v1/campuses/{CAMPUS_ID}/map")
    search_response = client.get(
        f"/api/v1/campuses/{CAMPUS_ID}/locations", params={"q": "Block A"}
    )

    assert manifest_response.status_code == 200
    manifest = manifest_response.json()
    assert manifest["coordinate_space"] == "LOCAL_DRAWING_METRES"
    assert manifest["georeferenced"] is False
    assert manifest["gps_status"] == "unavailable until campus is georeferenced"
    assert manifest["banner"] == "Unverified map data"
    assert manifest["counts"]["buildings"] == 14
    assert search_response.status_code == 200
    assert search_response.json()[0]["routable"] is False
    assert search_response.json()[0]["route_status"] == "no_verified_entrance_or_graph_link"


def test_campus_list_returns_workflow_status(client) -> None:
    response = client.get("/api/v1/campus")
    assert response.status_code == 200
    assert response.json()[0]["status"] == "draft"


def test_admin_checkpoint_lifecycle_is_role_checked_and_audited(client) -> None:
    campus_id = str(CAMPUS_ID)
    payload = {
        "campus_id": campus_id,
        "code": "LKU-CP-0007",
        "name": "Proposed test checkpoint",
        "linked_node_id": "N07",
        "geometry_source": "test fixture local graph node",
    }
    created = client.post(
        "/api/v1/admin/checkpoints",
        json=payload,
        headers=headers(roles="mapping_operator"),
    )
    unauthorized_activation = client.patch(
        "/api/v1/admin/checkpoints/LKU-CP-0007",
        params={"campus_id": campus_id},
        json={"verification_status": "verified"},
        headers=headers(roles="mapping_operator"),
    )
    activated = client.patch(
        "/api/v1/admin/checkpoints/LKU-CP-0007",
        params={"campus_id": campus_id},
        json={
            "verification_status": "verified",
            "installation_status": "installed",
        },
        headers=headers(roles="campus_admin"),
    )
    resolved = client.get("/api/v1/checkpoints/LKU-CP-0007")
    revoked = client.patch(
        "/api/v1/admin/checkpoints/LKU-CP-0007",
        params={"campus_id": campus_id},
        json={
            "verification_status": "unverified",
            "installation_status": "not_installed",
        },
        headers=headers(roles="mapping_operator"),
    )
    audit = client.get(
        "/api/v1/admin/audit",
        params={"campus_id": campus_id},
        headers=headers(roles="campus_admin"),
    )

    assert created.status_code == 201
    assert created.json()["verification_status"] == "proposed"
    assert unauthorized_activation.status_code == 403
    assert activated.status_code == 200
    assert resolved.json()["server_verified"] is True
    assert revoked.status_code == 200
    assert revoked.json()["installation_status"] == "not_installed"
    assert audit.status_code == 200
    assert {record["action"] for record in audit.json()} >= {
        "checkpoint.created",
        "checkpoint.updated",
    }


def test_admin_map_review_and_publish_gate(client) -> None:
    campus_id = str(CAMPUS_ID)
    review = client.patch(
        "/api/v1/admin/map-workflow",
        json={"campus_id": campus_id, "status": "review"},
        headers=headers(roles="mapping_operator"),
    )
    manifest = client.get(f"/api/v1/campuses/{campus_id}/map")
    workflow = client.get(
        "/api/v1/admin/map-workflow",
        params={"campus_id": campus_id},
        headers=headers(roles="mapping_operator"),
    )
    publish = client.patch(
        "/api/v1/admin/map-workflow",
        json={"campus_id": campus_id, "status": "published"},
        headers=headers(roles="campus_admin"),
    )

    assert review.status_code == 200
    assert manifest.json()["map_status"] == "review"
    assert workflow.json()["publish_blockers"]
    assert publish.status_code == 409


def test_admin_endpoints_enforce_campus_scope(client) -> None:
    other_campus = uuid4()
    response = client.get(
        "/api/v1/admin/checkpoints",
        params={"campus_id": str(CAMPUS_ID)},
        headers=headers(campus_id=other_campus, roles="mapping_operator"),
    )
    assert response.status_code == 403


def test_valid_unknown_malformed_and_production_inactive_qr(client, monkeypatch) -> None:
    valid = client.get("/api/v1/checkpoints/LKU-CP-0004")
    unknown = client.get("/api/v1/checkpoints/LKU-CP-9999")
    malformed = client.get("/api/v1/checkpoints/not-a-campus-code")

    assert valid.status_code == 200
    assert valid.json()["node_id"] == "N05"
    assert valid.json()["server_verified"] is False
    assert valid.json()["dev_mode"] is True
    assert unknown.status_code == 404
    assert malformed.status_code == 400

    get_settings().dev_allow_unverified_map_data = False
    inactive = client.get("/api/v1/checkpoints/LKU-CP-0004")
    assert inactive.status_code == 404


def test_production_routing_rejects_unverified_graph(client) -> None:
    get_settings().dev_allow_unverified_map_data = False
    response = client.post(
        "/api/v1/routes/calculate",
        json={"origin_node_id": "N05", "destination_node_id": "N07"},
    )

    assert response.status_code == 409
    assert "approved campus graph" in response.json()["detail"]


def test_development_route_is_local_metre_and_warns_about_source_data(client) -> None:
    response = client.post(
        "/api/v1/routes/calculate",
        json={"origin_node_id": "N05", "destination_node_id": "N07"},
    )

    assert response.status_code == 200
    route = response.json()
    assert route["distance_m"] == pytest.approx(113.67)
    assert route["coordinate_space"] == "LOCAL_DRAWING_METRES"
    assert route["node_ids"] == ["N05", "N04", "N03", "N02", "N06", "N07"]
    assert route["used_unverified_data"] is True
    assert route["dev_banner"] == "Unverified map data"


def test_step_free_route_does_not_claim_unknown_edges_are_accessible(client) -> None:
    response = client.post(
        "/api/v1/routes/calculate",
        json={
            "origin_node_id": "N05",
            "destination_node_id": "N07",
            "preferences": {"step_free_only": True},
        },
    )

    assert response.status_code == 404


def test_scan_is_dev_only_and_idempotent(client) -> None:
    payload = {
        "code": "LKU-CP-0004",
        "event_id": str(uuid4()),
        "device_key": "test-device",
        "scanned_at": datetime.now(UTC).isoformat(),
    }
    response = client.post(
        "/api/v1/checkpoints/scan", json=payload, headers=headers(roles="guest")
    )
    duplicate = client.post(
        "/api/v1/checkpoints/scan", json=payload, headers=headers(roles="guest")
    )

    assert response.status_code == 200
    assert response.json()["validation_status"] == "accepted"
    assert response.json()["server_verified"] is False
    assert response.json()["anchor"]["node_id"] == "N05"
    assert duplicate.status_code == 200
    assert duplicate.json()["duplicate"] is True


def test_navigation_session_create_is_idempotent_for_client_session_id(client) -> None:
    payload = {
        "client_session_id": str(uuid4()),
        "campus_id": str(CAMPUS_ID),
        "origin_checkpoint_code": "LKU-CP-0004",
        "destination_node_id": "N07",
    }

    created = client.post(
        "/api/v1/navigation/sessions", json=payload, headers=headers(roles="guest")
    )
    retried = client.post(
        "/api/v1/navigation/sessions", json=payload, headers=headers(roles="guest")
    )
    conflict = client.post(
        "/api/v1/navigation/sessions",
        json={**payload, "destination_node_id": "N01"},
        headers=headers(roles="guest"),
    )

    assert created.status_code == 201
    assert retried.status_code == 201
    assert retried.json()["id"] == payload["client_session_id"]
    assert retried.json()["duplicate"] is True
    assert conflict.status_code == 409


def test_activity_session_create_and_finish_are_idempotent(client) -> None:
    consent = client.post(
        "/api/v1/consent",
        json={
            "scope": "on_campus_activity",
            "consent_version": "test",
            "granted": True,
        },
        headers=headers(roles="student"),
    )
    payload = {
        "client_session_id": str(uuid4()),
        "campus_id": str(CAMPUS_ID),
        "consent_record_id": consent.json()["id"],
    }

    created = client.post(
        "/api/v1/activity/sessions", json=payload, headers=headers(roles="student")
    )
    retried = client.post(
        "/api/v1/activity/sessions", json=payload, headers=headers(roles="student")
    )
    finished = client.post(
        f"/api/v1/activity/sessions/{payload['client_session_id']}/complete",
        headers=headers(roles="student"),
    )
    retried_finish = client.post(
        f"/api/v1/activity/sessions/{payload['client_session_id']}/complete",
        headers=headers(roles="student"),
    )

    assert created.status_code == 201
    assert retried.json()["id"] == payload["client_session_id"]
    assert retried.json()["duplicate"] is True
    assert finished.json()["duplicate"] is False
    assert retried_finish.json()["duplicate"] is True


def test_session_ownership_and_step_event_idempotency(client) -> None:
    consent = client.post(
        "/api/v1/consent",
        json={
            "scope": "navigation_steps",
            "consent_version": "dev-test-1",
            "granted": True,
            "capture_method": "test",
        },
        headers=headers(),
    )
    assert consent.status_code == 200
    created = client.post(
        "/api/v1/navigation/sessions",
        json={
            "campus_id": str(CAMPUS_ID),
            "origin_checkpoint_code": "LKU-CP-0004",
            "destination_node_id": "N07",
            "step_tracking_enabled": True,
        },
        headers=headers(),
    )
    assert created.status_code == 201
    session_id = created.json()["id"]
    denied = client.get(
        f"/api/v1/navigation/sessions/{session_id}",
        headers=headers(user_id=OTHER_USER_ID),
    )
    assert denied.status_code == 404

    event_time = datetime.now(UTC)
    first_event = {
        "event_id": str(uuid4()),
        "device_key": "phone-1",
        "cumulative_steps": 100,
        "step_delta": 10,
        "source": "android_step_counter",
        "recorded_at": event_time.isoformat(),
    }
    second_event = {
        "event_id": str(uuid4()),
        "device_key": "phone-1",
        "cumulative_steps": 104,
        "step_delta": 4,
        "source": "android_step_counter",
        "recorded_at": (event_time.replace(year=event_time.year - 1)).isoformat(),
    }
    first = client.post(
        f"/api/v1/navigation/sessions/{session_id}/steps",
        json=first_event,
        headers=headers(),
    )
    out_of_order = client.post(
        f"/api/v1/navigation/sessions/{session_id}/steps",
        json=second_event,
        headers=headers(),
    )
    duplicate = client.post(
        f"/api/v1/navigation/sessions/{session_id}/steps",
        json=first_event,
        headers=headers(),
    )

    assert first.status_code == 200
    assert out_of_order.status_code == 200
    assert out_of_order.json()["total_steps"] == 14
    assert duplicate.status_code == 200
    assert duplicate.json()["duplicate"] is True
    session = client.get(
        f"/api/v1/navigation/sessions/{session_id}", headers=headers()
    )
    assert session.json()["total_steps"] == 14


def test_negative_step_delta_and_role_or_campus_denials(client) -> None:
    response = client.post(
        "/api/v1/consent",
        json={
            "scope": "navigation_steps",
            "consent_version": "test",
            "granted": True,
        },
        headers=headers(),
    )
    assert response.status_code == 200
    created = client.post(
        "/api/v1/navigation/sessions",
        json={
            "campus_id": str(CAMPUS_ID),
            "origin_checkpoint_code": "LKU-CP-0004",
            "destination_node_id": "N07",
            "step_tracking_enabled": True,
        },
        headers=headers(),
    )
    session_id = created.json()["id"]
    negative = client.post(
        f"/api/v1/navigation/sessions/{session_id}/steps",
        json={
            "event_id": str(uuid4()),
            "device_key": "phone-1",
            "step_delta": -1,
            "source": "android_step_detector",
            "recorded_at": datetime.now(UTC).isoformat(),
        },
        headers=headers(),
    )
    role_denied = client.get(
        "/api/v1/admin/data-issues", headers=headers(roles="guest")
    )
    campus_denied = client.get(
        "/api/v1/admin/data-issues",
        headers=headers(
            roles="campus_admin",
            campus_id=UUID("b1dc3559-f81e-4e8e-a31a-905800180010"),
        ),
    )

    assert negative.status_code == 422
    assert role_denied.status_code == 403
    assert campus_denied.status_code == 403


def test_position_observation_requires_consent_and_disables_unavailable_sources(client) -> None:
    consent = client.post(
        "/api/v1/consent",
        json={
            "scope": "precise_location",
            "consent_version": "location-test-1",
            "granted": True,
        },
        headers=headers(),
    )
    assert consent.status_code == 200
    created = client.post(
        "/api/v1/navigation/sessions",
        json={
            "campus_id": str(CAMPUS_ID),
            "origin_checkpoint_code": "LKU-CP-0004",
            "destination_node_id": "N07",
            "location_tracking_enabled": True,
        },
        headers=headers(),
    )
    assert created.status_code == 201
    session_id = created.json()["id"]
    point = {
        "x_m": 53.793,
        "y_m": 34.759,
        "accuracy_m": 2.0,
        "source": "dead_reckoning",
        "observed_at": datetime.now(UTC).isoformat(),
    }
    recorded = client.post(
        f"/api/v1/navigation/sessions/{session_id}/positions",
        json=point,
        headers=headers(),
    )
    gps = client.post(
        f"/api/v1/navigation/sessions/{session_id}/positions",
        json={**point, "source": "gps"},
        headers=headers(),
    )
    building_center = CampusData(GIS_ROOT).buildings[0].geometry.representative_point()
    blocked_building = client.post(
        f"/api/v1/navigation/sessions/{session_id}/positions",
        json={
            **point,
            "x_m": building_center.x,
            "y_m": building_center.y,
        },
        headers=headers(),
    )

    assert recorded.status_code == 200
    assert recorded.json()["server_verified"] is False
    assert recorded.json()["coordinate_space"] == "LOCAL_DRAWING_METRES"
    assert gps.status_code == 409
    assert "unavailable until campus is georeferenced" in gps.json()["detail"]
    assert blocked_building.status_code == 422


def test_activity_mode_requires_its_own_consent_and_stops_after_revocation(client) -> None:
    consent = client.post(
        "/api/v1/consent",
        json={
            "scope": "on_campus_activity",
            "consent_version": "activity-test-1",
            "granted": True,
        },
        headers=headers(),
    )
    session = client.post(
        "/api/v1/activity/sessions",
        json={
            "campus_id": str(CAMPUS_ID),
            "consent_record_id": consent.json()["id"],
        },
        headers=headers(),
    )
    assert consent.status_code == 200
    assert session.status_code == 201
    event = {
        "event_id": str(uuid4()),
        "device_key": "activity-phone",
        "step_delta": 8,
        "source": "ios_pedometer",
        "recorded_at": datetime.now(UTC).isoformat(),
    }
    accepted = client.post(
        f"/api/v1/activity/sessions/{session.json()['id']}/steps",
        json=event,
        headers=headers(),
    )
    revoked = client.post(
        "/api/v1/consent",
        json={
            "scope": "on_campus_activity",
            "consent_version": "activity-test-1",
            "granted": False,
        },
        headers=headers(),
    )
    after_revoke = client.post(
        f"/api/v1/activity/sessions/{session.json()['id']}/steps",
        json={**event, "event_id": str(uuid4())},
        headers=headers(),
    )

    assert accepted.status_code == 200
    assert accepted.json()["step_delta"] == 8
    assert revoked.status_code == 200
    assert after_revoke.status_code == 403


def test_verified_destination_checkpoint_records_qr_arrival(client) -> None:
    data = CampusData(GIS_ROOT)
    destination_checkpoint = data.checkpoint_by_code["LKU-CP-0006"]
    destination_checkpoint.properties["verification_status"] = "verified"
    destination_checkpoint.properties["installation_status"] = "installed"
    app.dependency_overrides[get_campus_data] = lambda: data
    created = client.post(
        "/api/v1/navigation/sessions",
        json={
            "campus_id": str(CAMPUS_ID),
            "origin_checkpoint_code": "LKU-CP-0004",
            "destination_node_id": "N07",
        },
        headers=headers(),
    )
    assert created.status_code == 201
    scanned = client.post(
        "/api/v1/checkpoints/scan",
        json={
            "code": "LKU-CP-0006",
            "event_id": str(uuid4()),
            "device_key": "destination-scanner",
            "navigation_session_id": created.json()["id"],
            "scanned_at": datetime.now(UTC).isoformat(),
        },
        headers=headers(),
    )
    current = client.get(
        f"/api/v1/navigation/sessions/{created.json()['id']}",
        headers=headers(),
    )

    assert scanned.status_code == 200
    assert scanned.json()["server_verified"] is True
    assert scanned.json()["arrival"]["method"] == "qr_verified"
    assert current.json()["status"] == "completed"
    assert current.json()["arrival_method"] == "qr_verified"


def test_admin_data_issues_surfaces_known_source_discrepancies(client) -> None:
    response = client.get(
        "/api/v1/admin/data-issues",
        headers=headers(roles="campus_admin"),
    )
    assert response.status_code == 200
    issue_codes = {issue["code"] for issue in response.json()["issues"]}
    assert "missing_lecture_room_5" in issue_codes
    assert "reprography_not_found" in issue_codes
    assert "unlabelled_buildings" in issue_codes


def test_authentication_provider_is_not_available_without_configuration(client) -> None:
    get_settings().auth_provider = "unconfigured"
    app.dependency_overrides.pop(get_auth_provider)
    response = client.post(
        "/api/v1/consent",
        json={
            "scope": "analytics",
            "consent_version": "test",
            "granted": True,
        },
        headers=headers(),
    )

    assert response.status_code == 503
