from datetime import UTC, datetime
import json
import re
from uuid import NAMESPACE_URL, UUID, uuid4, uuid5

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from shapely.geometry import Point

from app.core.config import get_settings
from app.core.security import Principal, get_principal, require_campus, require_roles
from app.db.models import (
    AdminCheckpoint,
    ActivitySession,
    ArrivalConfirmation,
    AuditLog,
    Checkpoint,
    CheckpointVisit,
    ConsentRecord,
    MapWorkflowState,
    NavigationSession,
    PositionObservation,
    Profile,
    ProfileRole,
    StepMeasurement,
)
from app.db.session import get_db
from app.modules.admin.schemas import (
    AdminCheckpointCreate,
    AdminCheckpointUpdate,
    MapWorkflowUpdate,
)
from app.modules.campuses.data import (
    CAMPUS_CODE,
    CAMPUS_ID,
    MAP_VERSION_ID,
    CampusData,
    get_campus_data,
)
from app.modules.navigation.schemas import (
    ActivitySessionCreate,
    ArrivalConfirmationCreate,
    CheckpointScanCreate,
    ConsentCreate,
    NavigationSessionCreate,
    PositionObservationCreate,
    RouteRequest,
    SessionStateUpdate,
    StepEventCreate,
)
from app.modules.routing.service import CampusRouter

router = APIRouter()
PUBLIC_USER_ROLES = ("guest", "student", "staff")
CHECKPOINT_PATTERN = re.compile(r"^LKU-CP-[0-9]{4}$")
VALIDATED_CHECKPOINT_STATUSES = {"verified"}
INSTALLED_CHECKPOINT_STATUS = "installed"


def _dev_enabled() -> bool:
    return get_settings().dev_allow_unverified_map_data


def _campus_access(principal: Principal, campus_id: UUID) -> None:
    require_campus(principal, campus_id)


def _checkpoint(data: CampusData, code: str, db: Session) -> dict:
    if not CHECKPOINT_PATTERN.fullmatch(code):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Checkpoint code is malformed.",
        )
    checkpoint = data.resolve_checkpoint(code)
    override = db.scalar(
        select(AdminCheckpoint).where(
            AdminCheckpoint.campus_id == str(CAMPUS_ID),
            AdminCheckpoint.code == code,
        )
    )
    if override:
        node = data.node_by_id.get(override.linked_node_id)
        if node is None or node.geometry is None:
            raise HTTPException(
                status_code=409,
                detail="Checkpoint is linked to a missing network node.",
            )
        if checkpoint is None:
            checkpoint = {
                "checkpoint_id": override.id,
                "source_checkpoint_id": override.id,
                "code": override.code,
                "name": override.name,
                "node_id": override.linked_node_id,
                "position": node.geometry.__geo_interface__,
                "geometry_source": override.geometry_source,
                "confidence": override.confidence,
            }
        else:
            checkpoint["node_id"] = override.linked_node_id
            checkpoint["position"] = node.geometry.__geo_interface__
            checkpoint["name"] = override.name
            checkpoint["geometry_source"] = override.geometry_source
            checkpoint["confidence"] = override.confidence
        checkpoint["verification_status"] = override.verification_status
        checkpoint["installation_status"] = override.installation_status
    if checkpoint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Checkpoint code is unknown.",
        )
    verified = (
        checkpoint["verification_status"] in VALIDATED_CHECKPOINT_STATUSES
        and checkpoint["installation_status"] == INSTALLED_CHECKPOINT_STATUS
    )
    dev_proposal = (
        _dev_enabled()
        and checkpoint["verification_status"] in {"proposed", "unverified"}
        and checkpoint["installation_status"] in {"not_installed", "proposed"}
    )
    if not verified and not dev_proposal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Checkpoint is inactive until it is verified and installed.",
        )
    if not checkpoint["node_id"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Checkpoint has no mapped network node.",
        )
    return {
        **checkpoint,
        "server_verified": verified,
        "dev_mode": dev_proposal,
        "dev_banner": "Unverified map data" if dev_proposal else None,
    }


def _map_workflow_status(db: Session) -> str:
    state = db.get(MapWorkflowState, str(MAP_VERSION_ID))
    return state.status if state else "draft"


def _audit_admin_change(
    db: Session,
    principal: Principal,
    campus_id: UUID,
    action: str,
    entity_type: str,
    entity_id: str | None,
    before: dict | None,
    after: dict,
) -> None:
    _ensure_profile(db, principal)
    db.add(
        AuditLog(
            actor_profile_id=str(principal.user_id),
            campus_id=str(campus_id),
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            before_data=before,
            after_data=after,
            created_at=datetime.now(UTC),
        )
    )


def _checkpoint_admin_payload(data: CampusData, code: str, db: Session) -> dict:
    base = data.resolve_checkpoint(code)
    override = db.scalar(
        select(AdminCheckpoint).where(
            AdminCheckpoint.campus_id == str(CAMPUS_ID),
            AdminCheckpoint.code == code,
        )
    )
    if override is not None:
        return {
            "id": override.id,
            "code": override.code,
            "name": override.name,
            "node_id": override.linked_node_id,
            "verification_status": override.verification_status,
            "installation_status": override.installation_status,
            "geometry_source": override.geometry_source,
            "confidence": override.confidence,
        }
    if base is None:
        raise HTTPException(status_code=404, detail="Checkpoint not found.")
    return {
        "id": base["checkpoint_id"],
        "code": base["code"],
        "name": base["name"] or base["code"],
        "node_id": base["node_id"],
        "verification_status": base["verification_status"],
        "installation_status": base["installation_status"],
        "geometry_source": base["geometry_source"],
        "confidence": base["confidence"],
    }


def _apply_admin_checkpoint_overrides(
    manifest: dict, data: CampusData, db: Session
) -> None:
    overrides = db.scalars(
        select(AdminCheckpoint).where(
            AdminCheckpoint.campus_id == str(CAMPUS_ID)
        )
    ).all()
    existing_codes: set[str] = set()
    for feature in manifest["checkpoints"]:
        properties = feature["properties"]
        code = str(properties.get("qr_payload") or "")
        existing_codes.add(code)
        record = next((item for item in overrides if item.code == code), None)
        if record is None:
            continue
        node = data.node_by_id.get(record.linked_node_id)
        if node is None or node.geometry is None:
            continue
        properties.update(
            {
                "checkpoint_name": record.name,
                "linked_node_id": record.linked_node_id,
                "verification_status": record.verification_status,
                "installation_status": record.installation_status,
                "geometry_source": record.geometry_source,
                "confidence": record.confidence,
            }
        )
        feature["geometry"] = node.geometry.__geo_interface__
    for record in overrides:
        if record.code in existing_codes:
            continue
        node = data.node_by_id.get(record.linked_node_id)
        if node is None or node.geometry is None:
            continue
        manifest["checkpoints"].append(
            {
                "type": "qr_checkpoints",
                "properties": {
                    "checkpoint_id": record.id,
                    "checkpoint_name": record.name,
                    "qr_payload": record.code,
                    "linked_node_id": record.linked_node_id,
                    "verification_status": record.verification_status,
                    "installation_status": record.installation_status,
                    "geometry_source": record.geometry_source,
                    "confidence": record.confidence,
                },
                "geometry": node.geometry.__geo_interface__,
            }
        )


def _session_or_404(
    db: Session, session_id: UUID, principal: Principal
) -> NavigationSession:
    session = db.get(NavigationSession, str(session_id))
    if session is None or session.profile_id != str(principal.user_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Navigation session not found.",
        )
    return session


def _activity_or_404(
    db: Session, session_id: UUID, principal: Principal
) -> ActivitySession:
    session = db.get(ActivitySession, str(session_id))
    if session is None or session.profile_id != str(principal.user_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Activity session not found.",
        )
    return session


def _check_step_consent(db: Session, profile_id: str, scope: str) -> bool:
    record = db.scalar(
        select(ConsentRecord)
        .where(ConsentRecord.profile_id == profile_id, ConsentRecord.scope == scope)
        .order_by(ConsentRecord.granted_at.desc())
        .limit(1)
    )
    return bool(record and record.granted and record.revoked_at is None)


def _same_instant(stored: datetime, incoming: datetime) -> bool:
    if stored.tzinfo is None:
        stored = stored.replace(tzinfo=UTC)
    if incoming.tzinfo is None:
        incoming = incoming.replace(tzinfo=UTC)
    return stored.astimezone(UTC) == incoming.astimezone(UTC)


def _same_step_payload(
    existing: StepMeasurement, request: StepEventCreate, expected_session: str | None
) -> bool:
    existing_session = existing.navigation_session_id or existing.activity_session_id
    return (
        existing_session == expected_session
        and existing.step_delta == request.step_delta
        and existing.cumulative_steps == request.cumulative_steps
        and existing.source == request.source
        and _same_instant(existing.recorded_at, request.recorded_at)
        and existing.metadata_json == request.metadata
    )


def _same_checkpoint_payload(
    existing: CheckpointVisit,
    checkpoint: dict,
    request: CheckpointScanCreate,
) -> bool:
    return (
        existing.checkpoint_id == checkpoint["checkpoint_id"]
        and existing.navigation_session_id
        == (str(request.navigation_session_id) if request.navigation_session_id else None)
        and _same_instant(existing.scanned_at, request.scanned_at)
    )


def _ensure_profile(db: Session, principal: Principal) -> None:
    profile_id = str(principal.user_id)
    profile = db.get(Profile, profile_id)
    if profile is not None:
        if profile.status != "active":
            raise HTTPException(status_code=403, detail="This account is not active.")
        return
    now = datetime.now(UTC)
    registered_roles = {"student", "staff", "mapping_operator", "campus_admin", "system_admin"}
    account_type = (
        "registered" if principal.roles.intersection(registered_roles) else "guest"
    )
    db.add(
        Profile(
            id=profile_id,
            auth_provider=get_settings().auth_provider,
            auth_subject=profile_id,
            account_type=account_type,
            status="active",
            created_at=now,
            updated_at=now,
        )
    )
    db.flush()
    for role in principal.roles:
        for campus_id in principal.campus_ids:
            db.add(
                ProfileRole(
                    profile_id=profile_id,
                    role=role,
                    campus_id=str(campus_id),
                    granted_at=now,
                )
            )


def _route_payload(result, data: CampusData) -> dict:
    coordinates = []
    for edge_id in result.edge_ids:
        edge = data.edge_by_id[edge_id]
        points = list(edge.geometry.coords)
        if coordinates and coordinates[-1] == points[0]:
            points = points[1:]
        coordinates.extend([[float(x), float(y)] for x, y in points])
    return {
        "route_id": str(uuid4()),
        "map_version_id": str(MAP_VERSION_ID),
        "coordinate_space": "LOCAL_DRAWING_METRES",
        "node_ids": result.node_ids,
        "edge_ids": result.edge_ids,
        "geometry": {"type": "LineString", "coordinates": coordinates},
        "distance_m": result.distance_m,
        "estimated_duration_seconds": None,
        "step_free_status": result.step_free_status,
        "accessibility_warnings": result.warnings,
        "used_unverified_data": result.used_unverified_data,
        "dev_banner": "Unverified map data" if result.used_unverified_data else None,
        "calculated_at": datetime.now(UTC).isoformat(),
    }


@router.get("/campus")
def list_campuses(db: Session = Depends(get_db)) -> list[dict]:
    return [
        {
            "id": str(CAMPUS_ID),
            "code": CAMPUS_CODE,
            "name": "Limkokwing University Regent Road Campus",
            "status": _map_workflow_status(db),
            "coordinate_space": "LOCAL_DRAWING_METRES",
        }
    ]


@router.get("/campuses/{campus_id}/map")
def get_map_manifest(
    campus_id: UUID,
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> dict:
    if campus_id != CAMPUS_ID:
        raise HTTPException(status_code=404, detail="Campus not found.")
    manifest = data.manifest(_dev_enabled())
    manifest["map_status"] = _map_workflow_status(db)
    _apply_admin_checkpoint_overrides(manifest, data, db)
    manifest["counts"]["checkpoints"] = len(manifest["checkpoints"])
    return manifest


@router.get("/campuses/{campus_id}/locations")
def search_locations(
    campus_id: UUID,
    q: str = Query(default="", max_length=120),
    limit: int = Query(default=20, ge=1, le=100),
    data: CampusData = Depends(get_campus_data),
) -> list[dict]:
    if campus_id != CAMPUS_ID:
        raise HTTPException(status_code=404, detail="Campus not found.")
    return data.search(q, limit)


@router.get("/locations/{location_id}")
def get_location(
    location_id: str,
    data: CampusData = Depends(get_campus_data),
) -> dict:
    matches = [
        result
        for result in data.search("", limit=100)
        if result["id"] == location_id
    ]
    if not matches:
        raise HTTPException(status_code=404, detail="Location not found.")
    return matches[0]


@router.post("/routes/calculate")
def calculate_route(
    request: RouteRequest,
    data: CampusData = Depends(get_campus_data),
) -> dict:
    graph = CampusRouter(data, _dev_enabled())
    result = graph.calculate(
        request.origin_node_id,
        request.destination_node_id,
        step_free_only=request.preferences.step_free_only,
        avoid_stairs=request.preferences.avoid_stairs,
    )
    return _route_payload(result, data)


@router.get("/checkpoints/{code}")
def resolve_checkpoint(
    code: str,
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> dict:
    return _checkpoint(data, code, db)


@router.post("/checkpoints/scan")
def scan_checkpoint(
    request: CheckpointScanCreate,
    principal: Principal = Depends(require_roles(*PUBLIC_USER_ROLES)),
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> dict:
    _campus_access(principal, CAMPUS_ID)
    checkpoint = _checkpoint(data, request.code, db)
    nav_session = None
    if request.navigation_session_id:
        nav_session = _session_or_404(db, request.navigation_session_id, principal)

    existing = db.scalar(
        select(CheckpointVisit).where(
            CheckpointVisit.profile_id == str(principal.user_id),
            CheckpointVisit.device_key == request.device_key,
            CheckpointVisit.event_id == str(request.event_id),
        )
    )
    if existing:
        if not _same_checkpoint_payload(existing, checkpoint, request):
            raise HTTPException(
                status_code=409,
                detail="Checkpoint event ID was already used for a different code.",
            )
        arrived = bool(
            nav_session
            and checkpoint["server_verified"]
            and checkpoint["node_id"] == nav_session.destination_node_id
            and nav_session.arrival_method == "qr_verified"
        )
        return {
            "visit_id": existing.id,
            "duplicate": True,
            "validation_status": existing.validation_status,
            "server_verified": checkpoint["server_verified"],
            "dev_mode": checkpoint["dev_mode"],
            "anchor": {
                "node_id": checkpoint["node_id"],
                "position": checkpoint["position"],
                "verification_status": checkpoint["verification_status"],
            },
            "arrival": (
                {
                    "method": "qr_verified",
                    "confidence": None,
                    "confirmed_at": (
                        nav_session.completed_at.isoformat()
                        if nav_session and nav_session.completed_at
                        else None
                    ),
                }
                if arrived
                else None
            ),
            "checkpoint": checkpoint,
        }
    if nav_session and nav_session.status != "active":
        raise HTTPException(status_code=409, detail="Navigation session is not active.")

    _ensure_profile(db, principal)
    visit = CheckpointVisit(
        profile_id=str(principal.user_id),
        checkpoint_id=checkpoint["checkpoint_id"],
        navigation_session_id=nav_session.id if nav_session else None,
        scanned_at=request.scanned_at,
        validation_status="accepted",
        validation_reason=(
            "Accepted in development mode; checkpoint is unverified and not installed."
            if checkpoint["dev_mode"]
            else None
        ),
        device_key=request.device_key,
        event_id=str(request.event_id),
    )
    db.add(visit)
    arrival = None
    if (
        nav_session
        and checkpoint["server_verified"]
        and checkpoint["node_id"] == nav_session.destination_node_id
    ):
        nav_session.status = "completed"
        nav_session.completed_at = request.scanned_at
        nav_session.arrival_method = "qr_verified"
        arrival = ArrivalConfirmation(
            navigation_session_id=nav_session.id,
            destination_node_id=nav_session.destination_node_id,
            method="qr_verified",
            confidence=None,
            confirmed_at=request.scanned_at,
            metadata_json={"checkpoint_code": request.code},
        )
        db.add(arrival)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = db.scalar(
            select(CheckpointVisit).where(
                CheckpointVisit.profile_id == str(principal.user_id),
                CheckpointVisit.device_key == request.device_key,
                CheckpointVisit.event_id == str(request.event_id),
            )
        )
        if existing and _same_checkpoint_payload(existing, checkpoint, request):
            return {
                "visit_id": existing.id,
                "duplicate": True,
                "validation_status": existing.validation_status,
                "server_verified": checkpoint["server_verified"],
                "checkpoint": checkpoint,
            }
        raise HTTPException(
            status_code=409,
            detail="Checkpoint event conflicts with an existing idempotency key.",
        )
    return {
        "visit_id": visit.id,
        "duplicate": False,
        "validation_status": visit.validation_status,
        "server_verified": checkpoint["server_verified"],
        "dev_mode": checkpoint["dev_mode"],
        "anchor": {
            "node_id": checkpoint["node_id"],
            "position": checkpoint["position"],
            "verification_status": checkpoint["verification_status"],
        },
        "arrival": (
            {
                "method": arrival.method,
                "confidence": arrival.confidence,
                "confirmed_at": arrival.confirmed_at.isoformat(),
            }
            if arrival
            else None
        ),
        "checkpoint": checkpoint,
    }


@router.post("/navigation/sessions", status_code=status.HTTP_201_CREATED)
def create_navigation_session(
    request: NavigationSessionCreate,
    principal: Principal = Depends(require_roles(*PUBLIC_USER_ROLES)),
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> dict:
    _campus_access(principal, request.campus_id)
    if request.campus_id != CAMPUS_ID:
        raise HTTPException(status_code=404, detail="Campus not found.")
    if request.step_tracking_enabled and not _check_step_consent(
        db, str(principal.user_id), "navigation_steps"
    ):
        raise HTTPException(
            status_code=403,
            detail="Navigation step measurement requires current consent.",
        )
    if request.location_tracking_enabled and not _check_step_consent(
        db, str(principal.user_id), "precise_location"
    ):
        raise HTTPException(
            status_code=403,
            detail="Location measurement requires separate current consent.",
        )
    _ensure_profile(db, principal)
    checkpoint = _checkpoint(data, request.origin_checkpoint_code, db)
    graph = CampusRouter(data, _dev_enabled())
    route = graph.calculate(
        checkpoint["node_id"],
        request.destination_node_id,
        step_free_only=request.preferences.step_free_only,
        avoid_stairs=request.preferences.avoid_stairs,
    )
    session_id = str(request.client_session_id or uuid4())
    existing_session = db.get(NavigationSession, session_id)
    if existing_session:
        same_request = (
            existing_session.profile_id == str(principal.user_id)
            and existing_session.campus_id == str(request.campus_id)
            and existing_session.origin_checkpoint_id == checkpoint["checkpoint_id"]
            and existing_session.destination_node_id == request.destination_node_id
            and existing_session.step_tracking_enabled == request.step_tracking_enabled
            and existing_session.location_tracking_enabled
            == request.location_tracking_enabled
        )
        if not same_request:
            raise HTTPException(
                status_code=409,
                detail="Client session ID conflicts with an existing navigation session.",
            )
        return {
            "id": existing_session.id,
            "status": existing_session.status,
            "duplicate": True,
            "origin_checkpoint": checkpoint,
            "destination": {
                "id": request.destination_node_id,
                "name": f"Network waypoint {request.destination_node_id}",
                "building_destination": False,
            },
            "route": _route_payload(route, data),
            "step_tracking_enabled": existing_session.step_tracking_enabled,
            "location_tracking_enabled": existing_session.location_tracking_enabled,
        }
    session = NavigationSession(
        id=session_id,
        profile_id=str(principal.user_id),
        campus_id=str(request.campus_id),
        map_version_id=str(MAP_VERSION_ID),
        origin_checkpoint_id=checkpoint["checkpoint_id"],
        origin_node_id=checkpoint["node_id"],
        destination_node_id=request.destination_node_id,
        status="active",
        step_tracking_enabled=request.step_tracking_enabled,
        location_tracking_enabled=request.location_tracking_enabled,
        route_node_ids=route.node_ids,
        route_edge_ids=route.edge_ids,
        planned_distance_m=route.distance_m,
        estimated_distance_m=None,
        total_steps=0,
        started_at=datetime.now(UTC),
    )
    db.add(session)
    db.add(
        AuditLog(
            id=str(uuid4()),
            actor_profile_id=str(principal.user_id),
            campus_id=str(request.campus_id),
            action="navigation_session.created",
            entity_type="navigation_session",
            entity_id=session.id,
            after_data={
                "campus_id": str(request.campus_id),
                "origin_node_id": checkpoint["node_id"],
                "destination_node_id": request.destination_node_id,
                "used_unverified_data": route.used_unverified_data,
            },
            created_at=datetime.now(UTC),
        )
    )
    db.commit()
    return {
        "id": session.id,
        "status": session.status,
        "duplicate": False,
        "origin_checkpoint": checkpoint,
        "destination": {
            "id": request.destination_node_id,
            "name": f"Network waypoint {request.destination_node_id}",
            "building_destination": False,
        },
        "route": _route_payload(route, data),
        "step_tracking_enabled": session.step_tracking_enabled,
        "location_tracking_enabled": session.location_tracking_enabled,
    }


@router.get("/navigation/sessions/{session_id}")
def get_navigation_session(
    session_id: UUID,
    principal: Principal = Depends(require_roles(*PUBLIC_USER_ROLES)),
    db: Session = Depends(get_db),
) -> dict:
    session = _session_or_404(db, session_id, principal)
    _campus_access(principal, UUID(session.campus_id))
    return {
        "id": session.id,
        "status": session.status,
        "origin_node_id": session.origin_node_id,
        "destination_node_id": session.destination_node_id,
        "route_node_ids": session.route_node_ids,
        "route_edge_ids": session.route_edge_ids,
        "planned_distance_m": session.planned_distance_m,
        "total_steps": session.total_steps,
        "step_tracking_enabled": session.step_tracking_enabled,
        "location_tracking_enabled": session.location_tracking_enabled,
        "started_at": session.started_at,
        "paused_at": session.paused_at,
        "completed_at": session.completed_at,
        "arrival_method": session.arrival_method,
    }


@router.patch("/navigation/sessions/{session_id}")
def update_navigation_session(
    session_id: UUID,
    request: SessionStateUpdate,
    principal: Principal = Depends(require_roles(*PUBLIC_USER_ROLES)),
    db: Session = Depends(get_db),
) -> dict:
    session = _session_or_404(db, session_id, principal)
    _campus_access(principal, UUID(session.campus_id))
    if session.status in {"completed", "cancelled", "expired"}:
        raise HTTPException(status_code=409, detail="Navigation session is already ended.")
    if request.status == "paused":
        if session.status != "active":
            raise HTTPException(status_code=409, detail="Only active sessions can be paused.")
        session.status = "paused"
        session.paused_at = datetime.now(UTC)
    elif request.status == "active":
        if session.status != "paused":
            raise HTTPException(status_code=409, detail="Only paused sessions can resume.")
        session.status = "active"
        session.paused_at = None
    else:
        session.status = "cancelled"
        session.completed_at = datetime.now(UTC)
    db.commit()
    return {"id": session.id, "status": session.status}


def _ingest_step_event(
    db: Session,
    principal: Principal,
    request: StepEventCreate,
    *,
    navigation_session: NavigationSession | None = None,
    activity_session: ActivitySession | None = None,
) -> dict:
    existing = db.scalar(
        select(StepMeasurement).where(
            StepMeasurement.profile_id == str(principal.user_id),
            StepMeasurement.device_key == request.device_key,
            StepMeasurement.event_id == str(request.event_id),
        )
    )
    expected_owner = str(principal.user_id)
    expected_session = (
        navigation_session.id if navigation_session else activity_session.id
    )
    if existing:
        if not _same_step_payload(existing, request, expected_session):
            raise HTTPException(
                status_code=409,
                detail="Step event ID was already used with a different payload.",
            )
        return {
            "event_id": existing.event_id,
            "duplicate": True,
            "step_delta": existing.step_delta,
        }

    event = StepMeasurement(
        profile_id=expected_owner,
        navigation_session_id=navigation_session.id if navigation_session else None,
        activity_session_id=activity_session.id if activity_session else None,
        device_key=request.device_key,
        event_id=str(request.event_id),
        cumulative_steps=request.cumulative_steps,
        step_delta=request.step_delta,
        source=request.source,
        recorded_at=request.recorded_at,
        metadata_json=request.metadata,
    )
    db.add(event)
    if navigation_session:
        navigation_session.total_steps += request.step_delta
    if activity_session:
        activity_session.total_steps += request.step_delta
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = db.scalar(
            select(StepMeasurement).where(
                StepMeasurement.profile_id == expected_owner,
                StepMeasurement.device_key == request.device_key,
                StepMeasurement.event_id == str(request.event_id),
            )
        )
        if existing and _same_step_payload(existing, request, expected_session):
            return {
                "event_id": existing.event_id,
                "duplicate": True,
                "step_delta": existing.step_delta,
            }
        raise HTTPException(
            status_code=409,
            detail="Step event conflicts with an existing idempotency key.",
        )
    return {
        "event_id": event.event_id,
        "duplicate": False,
        "step_delta": event.step_delta,
    }


@router.post("/navigation/sessions/{session_id}/steps")
def ingest_navigation_steps(
    session_id: UUID,
    request: StepEventCreate,
    principal: Principal = Depends(require_roles(*PUBLIC_USER_ROLES)),
    db: Session = Depends(get_db),
) -> dict:
    session = _session_or_404(db, session_id, principal)
    _campus_access(principal, UUID(session.campus_id))
    if session.status != "active":
        raise HTTPException(status_code=409, detail="Navigation session is not active.")
    if not session.step_tracking_enabled:
        raise HTTPException(status_code=403, detail="Step measurement is not enabled.")
    if not _check_step_consent(db, str(principal.user_id), "navigation_steps"):
        raise HTTPException(status_code=403, detail="Navigation step consent is not active.")
    result = _ingest_step_event(
        db, principal, request, navigation_session=session
    )
    result["total_steps"] = session.total_steps
    return result


@router.post("/navigation/sessions/{session_id}/complete")
def complete_navigation_session(
    session_id: UUID,
    request: ArrivalConfirmationCreate,
    principal: Principal = Depends(require_roles(*PUBLIC_USER_ROLES)),
    db: Session = Depends(get_db),
) -> dict:
    session = _session_or_404(db, session_id, principal)
    _campus_access(principal, UUID(session.campus_id))
    if session.status not in {"active", "paused"}:
        raise HTTPException(status_code=409, detail="Navigation session is already ended.")
    if request.method in {"gps_estimated", "ble_estimated"}:
        raise HTTPException(
            status_code=409,
            detail=f"{request.method} arrival is unavailable in this campus data build.",
        )
    session.status = "completed"
    session.completed_at = datetime.now(UTC)
    session.arrival_method = request.method
    db.add(
        ArrivalConfirmation(
            navigation_session_id=session.id,
            destination_node_id=session.destination_node_id,
            method=request.method,
            confidence=request.confidence,
            confirmed_at=session.completed_at,
            metadata_json=request.metadata,
        )
    )
    db.add(
        AuditLog(
            actor_profile_id=str(principal.user_id),
            campus_id=session.campus_id,
            action="navigation_session.completed",
            entity_type="navigation_session",
            entity_id=session.id,
            after_data={
                "method": request.method,
                "confidence": request.confidence,
                "metadata": request.metadata,
            },
            created_at=datetime.now(UTC),
        )
    )
    db.commit()
    return {
        "id": session.id,
        "status": session.status,
        "arrival": {
            "method": request.method,
            "confidence": request.confidence,
            "confirmed_at": session.completed_at.isoformat(),
        },
    }


@router.post("/consent")
def record_consent(
    request: ConsentCreate,
    principal: Principal = Depends(get_principal),
    db: Session = Depends(get_db),
) -> dict:
    _ensure_profile(db, principal)
    now = datetime.now(UTC)
    record = ConsentRecord(
        profile_id=str(principal.user_id),
        scope=request.scope,
        consent_version=request.consent_version,
        granted=request.granted,
        granted_at=now,
        revoked_at=None if request.granted else now,
        capture_method=request.capture_method,
        policy_reference=request.policy_reference,
    )
    db.add(record)
    db.commit()
    return {
        "id": record.id,
        "scope": record.scope,
        "granted": record.granted,
        "recorded_at": now.isoformat(),
    }


@router.post("/activity/sessions", status_code=status.HTTP_201_CREATED)
def start_activity_session(
    request: ActivitySessionCreate,
    principal: Principal = Depends(require_roles("student", "staff")),
    db: Session = Depends(get_db),
) -> dict:
    _campus_access(principal, request.campus_id)
    if request.campus_id != CAMPUS_ID:
        raise HTTPException(status_code=404, detail="Campus not found.")
    session_id = str(request.client_session_id or uuid4())
    existing_session = db.get(ActivitySession, session_id)
    if existing_session:
        if (
            existing_session.profile_id != str(principal.user_id)
            or existing_session.campus_id != str(request.campus_id)
            or existing_session.consent_record_id != str(request.consent_record_id)
        ):
            raise HTTPException(
                status_code=409,
                detail="Client activity session ID conflicts with an existing session.",
            )
        return {
            "id": existing_session.id,
            "campus_id": existing_session.campus_id,
            "status": existing_session.status,
            "duplicate": True,
            "started_at": existing_session.started_at.isoformat(),
        }
    consent = db.get(ConsentRecord, str(request.consent_record_id))
    if (
        consent is None
        or consent.profile_id != str(principal.user_id)
        or consent.scope != "on_campus_activity"
        or not consent.granted
        or consent.revoked_at is not None
    ):
        raise HTTPException(
            status_code=403,
            detail="An active on-campus activity consent record is required.",
        )
    session = ActivitySession(
        id=session_id,
        profile_id=str(principal.user_id),
        campus_id=str(request.campus_id),
        status="active",
        total_steps=0,
        consent_record_id=consent.id,
        started_at=datetime.now(UTC),
    )
    _ensure_profile(db, principal)
    db.add(session)
    db.commit()
    return {
        "id": session.id,
        "campus_id": session.campus_id,
        "status": session.status,
        "duplicate": False,
        "started_at": session.started_at.isoformat(),
    }


@router.post("/activity/sessions/{session_id}/steps")
def ingest_activity_steps(
    session_id: UUID,
    request: StepEventCreate,
    principal: Principal = Depends(require_roles("student", "staff")),
    db: Session = Depends(get_db),
) -> dict:
    session = _activity_or_404(db, session_id, principal)
    _campus_access(principal, UUID(session.campus_id))
    if session.status != "active":
        raise HTTPException(status_code=409, detail="Activity session is not active.")
    if not _check_step_consent(db, str(principal.user_id), "on_campus_activity"):
        raise HTTPException(
            status_code=403,
            detail="On-campus activity consent is not active.",
        )
    return _ingest_step_event(db, principal, request, activity_session=session)


@router.post("/navigation/sessions/{session_id}/positions")
def ingest_position_observation(
    session_id: UUID,
    request: PositionObservationCreate,
    principal: Principal = Depends(require_roles(*PUBLIC_USER_ROLES)),
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> dict:
    session = _session_or_404(db, session_id, principal)
    _campus_access(principal, UUID(session.campus_id))
    if session.status != "active":
        raise HTTPException(status_code=409, detail="Navigation session is not active.")
    if not session.location_tracking_enabled:
        raise HTTPException(status_code=403, detail="Location measurement is not enabled.")
    if not _check_step_consent(db, str(principal.user_id), "precise_location"):
        raise HTTPException(status_code=403, detail="Location consent is not active.")
    if request.source == "gps":
        raise HTTPException(
            status_code=409,
            detail="GPS is unavailable until campus is georeferenced.",
        )
    if request.source == "ble":
        raise HTTPException(
            status_code=409,
            detail="BLE positioning is not deployed for this campus.",
        )
    if request.source == "qr":
        raise HTTPException(
            status_code=400,
            detail="QR positions must be recorded through checkpoint scan validation.",
        )
    point = data.campus_boundary[0].geometry if data.campus_boundary else None
    observed_point = Point(request.x_m, request.y_m)
    if point is not None and not point.covers(observed_point):
        raise HTTPException(status_code=422, detail="Position is outside the mapped site extent.")
    for building in data.buildings:
        if building.geometry is not None and building.geometry.contains(observed_point):
            raise HTTPException(
                status_code=422,
                detail="Position falls inside a building footprint and was rejected.",
            )

    _ensure_profile(db, principal)
    if db.bind and db.bind.dialect.name == "postgresql":
        observation_id = str(uuid4())
        db.execute(
            text(
                """
                INSERT INTO position_observations (
                  id, profile_id, navigation_session_id, position, accuracy_m,
                  altitude_m, heading_deg, source, observed_at, metadata
                ) VALUES (
                  :id, :profile_id, :session_id,
                  ST_SetSRID(ST_MakePoint(:x, :y), 0), :accuracy,
                  :altitude, :heading, :source, :observed_at, CAST(:metadata AS jsonb)
                )
                """
            ),
            {
                "id": observation_id,
                "profile_id": str(principal.user_id),
                "session_id": session.id,
                "x": request.x_m,
                "y": request.y_m,
                "accuracy": request.accuracy_m,
                "altitude": request.altitude_m,
                "heading": request.heading_deg,
                "source": request.source,
                "observed_at": request.observed_at,
                "metadata": json.dumps(request.metadata),
            },
        )
    else:
        observation = PositionObservation(
            id=str(uuid4()),
            profile_id=str(principal.user_id),
            navigation_session_id=session.id,
            position=f"POINT({request.x_m} {request.y_m})",
            accuracy_m=request.accuracy_m,
            altitude_m=request.altitude_m,
            heading_deg=request.heading_deg,
            source=request.source,
            observed_at=request.observed_at,
            received_at=datetime.now(UTC),
            metadata_json=request.metadata,
        )
        db.add(observation)
        observation_id = observation.id
    db.commit()
    return {
        "id": observation_id,
        "source": request.source,
        "coordinate_space": "LOCAL_DRAWING_METRES",
        "server_verified": False,
        "position": {"x_m": request.x_m, "y_m": request.y_m},
    }


@router.post("/activity/sessions/{session_id}/complete")
def finish_activity_session(
    session_id: UUID,
    principal: Principal = Depends(require_roles("student", "staff")),
    db: Session = Depends(get_db),
) -> dict:
    session = _activity_or_404(db, session_id, principal)
    _campus_access(principal, UUID(session.campus_id))
    if session.status == "completed":
        return {
            "id": session.id,
            "status": session.status,
            "total_steps": session.total_steps,
            "duplicate": True,
            "ended_at": session.ended_at.isoformat() if session.ended_at else None,
        }
    if session.status != "active":
        raise HTTPException(status_code=409, detail="Activity session is not active.")
    session.status = "completed"
    session.ended_at = datetime.now(UTC)
    db.commit()
    return {
        "id": session.id,
        "status": session.status,
        "total_steps": session.total_steps,
        "duplicate": False,
        "ended_at": session.ended_at.isoformat(),
    }


@router.get("/activity/history")
def activity_history(
    limit: int = Query(default=50, ge=1, le=100),
    principal: Principal = Depends(require_roles("student", "staff")),
    db: Session = Depends(get_db),
) -> list[dict]:
    records = [
        session
        for session in db.scalars(
            select(ActivitySession)
            .where(ActivitySession.profile_id == str(principal.user_id))
            .order_by(ActivitySession.started_at.desc())
            .limit(limit)
        )
        if "system_admin" in principal.roles
        or UUID(session.campus_id) in principal.campus_ids
    ]
    return [
        {
            "id": session.id,
            "campus_id": session.campus_id,
            "status": session.status,
            "total_steps": session.total_steps,
            "started_at": session.started_at.isoformat(),
            "ended_at": session.ended_at.isoformat() if session.ended_at else None,
        }
        for session in records
    ]


@router.get("/navigation/history")
def navigation_history(
    limit: int = Query(default=50, ge=1, le=100),
    principal: Principal = Depends(require_roles(*PUBLIC_USER_ROLES)),
    db: Session = Depends(get_db),
) -> list[dict]:
    records = [
        session
        for session in db.scalars(
            select(NavigationSession)
            .where(NavigationSession.profile_id == str(principal.user_id))
            .order_by(NavigationSession.started_at.desc())
            .limit(limit)
        )
        if "system_admin" in principal.roles
        or UUID(session.campus_id) in principal.campus_ids
    ]
    return [
        {
            "id": session.id,
            "campus_id": session.campus_id,
            "status": session.status,
            "planned_distance_m": session.planned_distance_m,
            "total_steps": session.total_steps,
            "started_at": session.started_at.isoformat(),
            "completed_at": (
                session.completed_at.isoformat() if session.completed_at else None
            ),
            "arrival_method": session.arrival_method,
        }
        for session in records
    ]


@router.get("/admin/data-issues")
def admin_data_issues(
    principal: Principal = Depends(
        require_roles("mapping_operator", "campus_admin", "system_admin")
    ),
    data: CampusData = Depends(get_campus_data),
) -> dict:
    _campus_access(principal, CAMPUS_ID)
    return {
        "campus_id": str(CAMPUS_ID),
        "map_version": "draft v1",
        "issues": data.data_issues(),
    }


def _admin_checkpoint_records(data: CampusData, db: Session) -> list[dict]:
    codes = {str(feature.properties["qr_payload"]) for feature in data.checkpoints}
    codes.update(
        db.scalars(
            select(AdminCheckpoint.code).where(
                AdminCheckpoint.campus_id == str(CAMPUS_ID)
            )
        ).all()
    )
    return [
        _checkpoint_admin_payload(data, code, db)
        for code in sorted(codes)
    ]


@router.get("/admin/checkpoints")
def list_admin_checkpoints(
    campus_id: UUID = Query(...),
    principal: Principal = Depends(
        require_roles("mapping_operator", "campus_admin", "system_admin")
    ),
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> list[dict]:
    _campus_access(principal, campus_id)
    if campus_id != CAMPUS_ID:
        raise HTTPException(status_code=404, detail="Campus not found.")
    return _admin_checkpoint_records(data, db)


@router.post("/admin/checkpoints", status_code=status.HTTP_201_CREATED)
def create_admin_checkpoint(
    request: AdminCheckpointCreate,
    principal: Principal = Depends(
        require_roles("mapping_operator", "campus_admin", "system_admin")
    ),
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> dict:
    _campus_access(principal, request.campus_id)
    if request.campus_id != CAMPUS_ID:
        raise HTTPException(status_code=404, detail="Campus not found.")
    if data.resolve_checkpoint(request.code) or db.scalar(
        select(AdminCheckpoint).where(
            AdminCheckpoint.campus_id == str(request.campus_id),
            AdminCheckpoint.code == request.code,
        )
    ):
        raise HTTPException(status_code=409, detail="Checkpoint code already exists.")
    node = data.node_by_id.get(request.linked_node_id)
    if node is None or node.geometry is None:
        raise HTTPException(status_code=422, detail="Checkpoint node is not mapped.")
    now = datetime.now(UTC)
    checkpoint_id = str(uuid4())
    record = AdminCheckpoint(
        id=checkpoint_id,
        campus_id=str(request.campus_id),
        code=request.code,
        name=request.name,
        linked_node_id=request.linked_node_id,
        verification_status="proposed",
        installation_status="not_installed",
        geometry_source=request.geometry_source,
        confidence=None,
        created_by=str(principal.user_id),
        updated_at=now,
    )
    db.add(record)
    db.add(
        Checkpoint(
            id=checkpoint_id,
            campus_id=str(request.campus_id),
            map_version_id=str(MAP_VERSION_ID),
            source_id=record.id,
            linked_node_id=str(
                uuid5(
                    NAMESPACE_URL,
                    f"limkokwing-campus:node:{request.linked_node_id}",
                )
            ),
            code=record.code,
            name=record.name,
            checkpoint_type="other",
            status="draft",
            verification_status="proposed",
            installation_status="not_installed",
            geometry_source=record.geometry_source,
            confidence=None,
            public_access=True,
        )
    )
    db.flush()
    after = _checkpoint_admin_payload(data, request.code, db)
    _audit_admin_change(
        db,
        principal,
        request.campus_id,
        "checkpoint.created",
        "checkpoint",
        record.id,
        None,
        after,
    )
    db.commit()
    return after


@router.patch("/admin/checkpoints/{code}")
def update_admin_checkpoint(
    code: str,
    request: AdminCheckpointUpdate,
    campus_id: UUID = Query(...),
    principal: Principal = Depends(
        require_roles("mapping_operator", "campus_admin", "system_admin")
    ),
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> dict:
    _campus_access(principal, campus_id)
    if campus_id != CAMPUS_ID:
        raise HTTPException(status_code=404, detail="Campus not found.")
    if not CHECKPOINT_PATTERN.fullmatch(code):
        raise HTTPException(status_code=400, detail="Checkpoint code is malformed.")
    updates = request.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=422, detail="No checkpoint changes supplied.")
    if (
        updates.get("verification_status") == "verified"
        or updates.get("installation_status") == "installed"
    ) and not principal.roles.intersection({"campus_admin", "system_admin"}):
        raise HTTPException(
            status_code=403,
            detail="Only campus administrators may verify or install checkpoints.",
        )
    before = _checkpoint_admin_payload(data, code, db)
    record = db.scalar(
        select(AdminCheckpoint).where(
            AdminCheckpoint.campus_id == str(campus_id),
            AdminCheckpoint.code == code,
        )
    )
    if record is None:
        base = data.resolve_checkpoint(code)
        if base is None:
            raise HTTPException(status_code=404, detail="Checkpoint not found.")
        record = AdminCheckpoint(
            id=base["checkpoint_id"],
            campus_id=str(campus_id),
            code=code,
            name=str(base["name"] or code),
            linked_node_id=str(base["node_id"] or ""),
            verification_status=str(base["verification_status"]),
            installation_status=str(base["installation_status"]),
            geometry_source=base["geometry_source"],
            confidence=base["confidence"],
            created_by=str(principal.user_id),
            updated_at=datetime.now(UTC),
        )
        db.add(record)
    for field, value in updates.items():
        if value is not None:
            setattr(record, field, value)
    record.updated_at = datetime.now(UTC)
    persisted_checkpoint = db.get(Checkpoint, record.id)
    if persisted_checkpoint:
        persisted_checkpoint.verification_status = record.verification_status
        persisted_checkpoint.installation_status = record.installation_status
        persisted_checkpoint.geometry_source = record.geometry_source
        persisted_checkpoint.confidence = record.confidence
        if (
            record.verification_status == "verified"
            and record.installation_status == "installed"
        ):
            persisted_checkpoint.status = "approved"
        elif record.verification_status == "verified":
            persisted_checkpoint.status = "field_verified"
        elif record.verification_status == "unverified":
            persisted_checkpoint.status = "restricted"
        else:
            persisted_checkpoint.status = "draft"
    db.flush()
    after = _checkpoint_admin_payload(data, code, db)
    _audit_admin_change(
        db,
        principal,
        campus_id,
        "checkpoint.updated",
        "checkpoint",
        record.id,
        before,
        after,
    )
    db.commit()
    return after


@router.get("/admin/map-workflow")
def get_admin_map_workflow(
    campus_id: UUID = Query(...),
    principal: Principal = Depends(
        require_roles("mapping_operator", "campus_admin", "system_admin")
    ),
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> dict:
    _campus_access(principal, campus_id)
    if campus_id != CAMPUS_ID:
        raise HTTPException(status_code=404, detail="Campus not found.")
    state = db.get(MapWorkflowState, str(MAP_VERSION_ID))
    blockers = [
        f"Network node {feature.properties.get('node_id')} is not approved."
        for feature in data.nodes
        if feature.properties.get("verification_status") != "approved"
    ]
    blockers.extend(
        f"Network edge {feature.properties.get('edge_id')} is not approved."
        for feature in data.edges
        if feature.properties.get("verification_status") != "approved"
    )
    return {
        "campus_id": str(CAMPUS_ID),
        "map_version_id": str(MAP_VERSION_ID),
        "map_version": "draft v1",
        "status": state.status if state else "draft",
        "published_at": state.published_at.isoformat()
        if state and state.published_at
        else None,
        "publish_blockers": blockers,
    }


@router.patch("/admin/map-workflow")
def update_admin_map_workflow(
    request: MapWorkflowUpdate,
    principal: Principal = Depends(
        require_roles("mapping_operator", "campus_admin", "system_admin")
    ),
    data: CampusData = Depends(get_campus_data),
    db: Session = Depends(get_db),
) -> dict:
    _campus_access(principal, request.campus_id)
    if request.campus_id != CAMPUS_ID:
        raise HTTPException(status_code=404, detail="Campus not found.")
    state = db.get(MapWorkflowState, str(MAP_VERSION_ID))
    current_status = state.status if state else "draft"
    if request.status == "published":
        if not principal.roles.intersection({"campus_admin", "system_admin"}):
            raise HTTPException(
                status_code=403,
                detail="Only campus administrators may publish a map.",
            )
        if current_status != "review":
            raise HTTPException(
                status_code=409,
                detail="A map version must be in review before it can be published.",
            )
        workflow = get_admin_map_workflow(
            request.campus_id, principal=principal, data=data, db=db
        )
        if workflow["publish_blockers"]:
            raise HTTPException(
                status_code=409,
                detail={
                    "message": "Map version has unapproved graph features.",
                    "blockers": workflow["publish_blockers"],
                },
            )
    elif current_status == "published" and request.status != "published":
        raise HTTPException(
            status_code=409,
            detail="Published map versions are immutable; create a new draft.",
        )
    if request.status == "draft" and current_status == "review" and not (
        principal.roles.intersection({"campus_admin", "system_admin"})
    ):
        raise HTTPException(
            status_code=403,
            detail="Only campus administrators may return a map to draft.",
        )
    before = {"status": current_status}
    now = datetime.now(UTC)
    if state is None:
        state = MapWorkflowState(
            map_version_id=str(MAP_VERSION_ID),
            campus_id=str(CAMPUS_ID),
            status=request.status,
            updated_by=str(principal.user_id),
            updated_at=now,
            published_at=now if request.status == "published" else None,
        )
        db.add(state)
    else:
        state.status = request.status
        state.updated_by = str(principal.user_id)
        state.updated_at = now
        state.published_at = now if request.status == "published" else None
    after = {"status": request.status, "map_version_id": str(MAP_VERSION_ID)}
    _audit_admin_change(
        db,
        principal,
        request.campus_id,
        f"map.{request.status}",
        "map_version",
        str(MAP_VERSION_ID),
        before,
        after,
    )
    db.commit()
    return {**after, "published_at": now.isoformat() if request.status == "published" else None}


@router.get("/admin/audit")
def admin_audit(
    campus_id: UUID = Query(...),
    limit: int = Query(default=50, ge=1, le=100),
    principal: Principal = Depends(
        require_roles("campus_admin", "system_admin")
    ),
    db: Session = Depends(get_db),
) -> list[dict]:
    _campus_access(principal, campus_id)
    return [
        {
            "id": record.id,
            "actor_profile_id": record.actor_profile_id,
            "action": record.action,
            "entity_type": record.entity_type,
            "entity_id": record.entity_id,
            "after_data": record.after_data,
            "created_at": record.created_at.isoformat(),
        }
        for record in db.scalars(
            select(AuditLog)
            .where(AuditLog.campus_id == str(campus_id))
            .order_by(AuditLog.created_at.desc())
            .limit(limit)
        )
    ]
