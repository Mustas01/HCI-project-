from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

StepSource = Literal[
    "android_step_counter",
    "android_step_detector",
    "ios_pedometer",
    "accelerometer_fallback",
]
ConsentScope = Literal[
    "navigation_steps",
    "on_campus_activity",
    "precise_location",
    "analytics",
]
ArrivalMethod = Literal["qr_verified", "gps_estimated", "ble_estimated", "user_confirmed"]


class RoutePreferences(BaseModel):
    avoid_stairs: bool = False
    step_free_only: bool = False


class RouteRequest(BaseModel):
    origin_node_id: str = Field(min_length=1, max_length=80)
    destination_node_id: str = Field(min_length=1, max_length=80)
    preferences: RoutePreferences = Field(default_factory=RoutePreferences)


class NavigationSessionCreate(BaseModel):
    client_session_id: UUID | None = None
    campus_id: UUID
    origin_checkpoint_code: str = Field(min_length=1, max_length=80)
    destination_node_id: str = Field(min_length=1, max_length=80)
    step_tracking_enabled: bool = False
    location_tracking_enabled: bool = False
    preferences: RoutePreferences = Field(default_factory=RoutePreferences)


class SessionStateUpdate(BaseModel):
    status: Literal["paused", "active", "cancelled"]


class StepEventCreate(BaseModel):
    event_id: UUID
    device_key: str = Field(min_length=1, max_length=128, pattern=r"^[A-Za-z0-9._:-]+$")
    cumulative_steps: int | None = Field(default=None, ge=0)
    step_delta: int = Field(ge=0)
    source: StepSource
    recorded_at: datetime
    metadata: dict = Field(default_factory=dict)

    @field_validator("recorded_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("recorded_at must include a timezone.")
        return value


class CheckpointScanCreate(BaseModel):
    code: str = Field(min_length=1, max_length=128)
    event_id: UUID
    device_key: str = Field(min_length=1, max_length=128, pattern=r"^[A-Za-z0-9._:-]+$")
    navigation_session_id: UUID | None = None
    scanned_at: datetime

    @field_validator("scanned_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("scanned_at must include a timezone.")
        return value


class PositionObservationCreate(BaseModel):
    x_m: float = Field(ge=-1000, le=1000)
    y_m: float = Field(ge=-1000, le=1000)
    accuracy_m: float | None = Field(default=None, ge=0, le=1000)
    heading_deg: float | None = Field(default=None, ge=0, lt=360)
    altitude_m: float | None = None
    source: Literal["gps", "ble", "qr", "manual", "dead_reckoning"]
    observed_at: datetime
    metadata: dict = Field(default_factory=dict)

    @field_validator("observed_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("observed_at must include a timezone.")
        return value


class ConsentCreate(BaseModel):
    scope: ConsentScope
    consent_version: str = Field(min_length=1, max_length=40)
    granted: bool
    capture_method: str | None = Field(default=None, max_length=40)
    policy_reference: str | None = None


class ActivitySessionCreate(BaseModel):
    client_session_id: UUID | None = None
    campus_id: UUID
    consent_record_id: UUID


class ArrivalConfirmationCreate(BaseModel):
    method: ArrivalMethod
    confidence: float | None = Field(default=None, ge=0, le=1)
    metadata: dict = Field(default_factory=dict)

    @model_validator(mode="after")
    def qr_needs_validated_scan(self):
        if self.method == "qr_verified":
            raise ValueError("QR arrival must be recorded through a validated checkpoint scan.")
        return self


class ApiResponse(BaseModel):
    model_config = ConfigDict(extra="allow")
