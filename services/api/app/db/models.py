from datetime import datetime
from uuid import uuid4

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.dialects.postgresql import ENUM as PostgresEnum
from sqlalchemy.dialects.postgresql import JSONB

JSON_DOCUMENT = JSONB().with_variant(JSON, "sqlite")


def postgres_enum(name: str, values: tuple[str, ...], fallback_length: int):
    return PostgresEnum(
        *values, name=name, create_type=False
    ).with_variant(String(fallback_length), "sqlite")


class Base(DeclarativeBase):
    pass


class Profile(Base):
    __tablename__ = "profiles"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    auth_provider: Mapped[str | None] = mapped_column(String(80))
    auth_subject: Mapped[str | None] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(String(320))
    display_name: Mapped[str | None] = mapped_column(String(200))
    university_identifier: Mapped[str | None] = mapped_column(String(120))
    account_type: Mapped[str] = mapped_column(String(16), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class ProfileRole(Base):
    __tablename__ = "profile_roles"

    profile_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("profiles.id"), primary_key=True
    )
    role: Mapped[str] = mapped_column(
        postgres_enum(
            "user_role",
            (
                "student",
                "staff",
                "guest",
                "mapping_operator",
                "campus_admin",
                "system_admin",
            ),
            24,
        ),
        primary_key=True,
    )
    campus_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), primary_key=True
    )
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    granted_by: Mapped[str | None] = mapped_column(Uuid(as_uuid=False))


class NavigationSession(Base):
    __tablename__ = "navigation_sessions"
    __table_args__ = (
        CheckConstraint(
            "status IN ('active', 'paused', 'completed', 'cancelled', 'expired')"
        ),
        Index("idx_sessions_profile_started", "profile_id", "started_at"),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=lambda: str(uuid4()))
    profile_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("profiles.id"), nullable=False, index=True
    )
    campus_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    map_version_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    origin_checkpoint_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False))
    destination_location_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False))
    origin_node_id: Mapped[str] = mapped_column(String(80), nullable=False)
    destination_node_id: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(
        postgres_enum(
            "session_status",
            ("active", "paused", "completed", "cancelled", "expired"),
            20,
        ),
        nullable=False,
        default="active",
    )
    step_tracking_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    location_tracking_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    route_node_ids: Mapped[list[str]] = mapped_column(JSON_DOCUMENT, nullable=False)
    route_edge_ids: Mapped[list[str]] = mapped_column(JSON_DOCUMENT, nullable=False)
    planned_distance_m: Mapped[float] = mapped_column(nullable=False)
    estimated_distance_m: Mapped[float | None] = mapped_column()
    total_steps: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    arrival_method: Mapped[str | None] = mapped_column(
        postgres_enum(
            "confirmation_method",
            ("qr_verified", "gps_estimated", "ble_estimated", "user_confirmed"),
            24,
        )
    )
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    paused_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ActivitySession(Base):
    __tablename__ = "activity_sessions"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=lambda: str(uuid4()))
    profile_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("profiles.id"), nullable=False, index=True
    )
    campus_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    status: Mapped[str] = mapped_column(
        postgres_enum(
            "session_status",
            ("active", "paused", "completed", "cancelled", "expired"),
            20,
        ),
        nullable=False,
        default="active",
    )
    total_steps: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    consent_record_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False))
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class StepMeasurement(Base):
    __tablename__ = "step_measurements"
    __table_args__ = (
        UniqueConstraint("profile_id", "device_key", "event_id", name="uq_step_event_device"),
        CheckConstraint("step_delta >= 0"),
        CheckConstraint(
            "(navigation_session_id IS NOT NULL AND activity_session_id IS NULL) OR "
            "(navigation_session_id IS NULL AND activity_session_id IS NOT NULL)"
        ),
        Index("idx_steps_nav_session", "navigation_session_id", "recorded_at"),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=lambda: str(uuid4()))
    profile_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("profiles.id"), nullable=False
    )
    navigation_session_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("navigation_sessions.id")
    )
    activity_session_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("activity_sessions.id")
    )
    device_key: Mapped[str] = mapped_column(String(128), nullable=False)
    event_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    cumulative_steps: Mapped[int | None] = mapped_column(BigInteger)
    step_delta: Mapped[int] = mapped_column(Integer, nullable=False)
    source: Mapped[str] = mapped_column(String(40), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    metadata_json: Mapped[dict] = mapped_column(
        "metadata", JSON_DOCUMENT, nullable=False, default=dict
    )


class CheckpointVisit(Base):
    __tablename__ = "checkpoint_visits"
    __table_args__ = (
        UniqueConstraint(
            "profile_id", "device_key", "event_id", name="uq_checkpoint_event_device"
        ),
        CheckConstraint(
            "validation_status IN ('accepted', 'rejected', 'review', 'pending')"
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=lambda: str(uuid4()))
    profile_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("profiles.id"), nullable=False
    )
    checkpoint_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    navigation_session_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("navigation_sessions.id")
    )
    scanned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    validation_status: Mapped[str] = mapped_column(String(16), nullable=False)
    validation_reason: Mapped[str | None] = mapped_column(Text)
    device_key: Mapped[str] = mapped_column(String(128), nullable=False)
    event_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)


class Checkpoint(Base):
    __tablename__ = "checkpoints"
    __table_args__ = (
        UniqueConstraint(
            "campus_id", "map_version_id", "code", name="uq_checkpoints_campus_map_code"
        ),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    campus_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    map_version_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    source_id: Mapped[str] = mapped_column(String(120), nullable=False)
    linked_node_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False))
    code: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    checkpoint_type: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="draft")
    verification_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="proposed"
    )
    installation_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="not_installed"
    )
    geometry_source: Mapped[str | None] = mapped_column(Text)
    confidence: Mapped[str | None] = mapped_column(String(32))
    public_access: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class ConsentRecord(Base):
    __tablename__ = "consent_records"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=lambda: str(uuid4()))
    profile_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("profiles.id"), nullable=False, index=True
    )
    scope: Mapped[str] = mapped_column(
        postgres_enum(
            "consent_scope",
            (
                "navigation_steps",
                "on_campus_activity",
                "precise_location",
                "analytics",
            ),
            32,
        ),
        nullable=False,
    )
    consent_version: Mapped[str] = mapped_column(String(40), nullable=False)
    granted: Mapped[bool] = mapped_column(Boolean, nullable=False)
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    capture_method: Mapped[str | None] = mapped_column(String(40))
    policy_reference: Mapped[str | None] = mapped_column(Text)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=lambda: str(uuid4()))
    actor_profile_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("profiles.id")
    )
    campus_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False))
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False))
    before_data: Mapped[dict | None] = mapped_column(JSON_DOCUMENT)
    after_data: Mapped[dict | None] = mapped_column(JSON_DOCUMENT)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class AdminCheckpoint(Base):
    __tablename__ = "admin_checkpoints"
    __table_args__ = (
        UniqueConstraint("campus_id", "code", name="uq_admin_checkpoint_campus_code"),
        CheckConstraint(
            "verification_status IN ('proposed', 'unverified', 'verified')"
        ),
        CheckConstraint("installation_status IN ('not_installed', 'installed')"),
    )

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), primary_key=True, default=lambda: str(uuid4())
    )
    campus_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    code: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    linked_node_id: Mapped[str] = mapped_column(String(80), nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="proposed"
    )
    installation_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="not_installed"
    )
    geometry_source: Mapped[str | None] = mapped_column(Text)
    confidence: Mapped[str | None] = mapped_column(String(32))
    created_by: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class MapWorkflowState(Base):
    __tablename__ = "map_workflow_states"
    __table_args__ = (
        CheckConstraint("status IN ('draft', 'review', 'published')"),
    )

    map_version_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    campus_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="draft")
    updated_by: Mapped[str] = mapped_column(Uuid(as_uuid=False), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ArrivalConfirmation(Base):
    __tablename__ = "arrival_confirmations"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=lambda: str(uuid4()))
    navigation_session_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("navigation_sessions.id"), nullable=False
    )
    destination_location_id: Mapped[str | None] = mapped_column(Uuid(as_uuid=False))
    destination_node_id: Mapped[str | None] = mapped_column(String(80))
    method: Mapped[str] = mapped_column(
        postgres_enum(
            "confirmation_method",
            ("qr_verified", "gps_estimated", "ble_estimated", "user_confirmed"),
            24,
        ),
        nullable=False,
    )
    confidence: Mapped[float | None] = mapped_column()
    confirmed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    metadata_json: Mapped[dict] = mapped_column(
        "metadata", JSON_DOCUMENT, nullable=False, default=dict
    )


class PositionObservation(Base):
    __tablename__ = "position_observations"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=lambda: str(uuid4()))
    profile_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("profiles.id"), nullable=False
    )
    navigation_session_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("navigation_sessions.id")
    )
    activity_session_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("activity_sessions.id")
    )
    position: Mapped[str] = mapped_column(String, nullable=False)
    accuracy_m: Mapped[float | None] = mapped_column()
    altitude_m: Mapped[float | None] = mapped_column()
    heading_deg: Mapped[float | None] = mapped_column()
    source: Mapped[str] = mapped_column(String(24), nullable=False)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    metadata_json: Mapped[dict] = mapped_column(
        "metadata", JSON_DOCUMENT, nullable=False, default=dict
    )
