from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class AdminCheckpointCreate(BaseModel):
    campus_id: UUID
    code: str = Field(pattern=r"^LKU-CP-[0-9]{4}$")
    name: str = Field(min_length=1, max_length=160)
    linked_node_id: str = Field(min_length=1, max_length=80)
    geometry_source: str = Field(min_length=1, max_length=240)


class AdminCheckpointUpdate(BaseModel):
    verification_status: Literal["proposed", "unverified", "verified"] | None = None
    installation_status: Literal["not_installed", "installed"] | None = None


class MapWorkflowUpdate(BaseModel):
    campus_id: UUID
    status: Literal["draft", "review", "published"]
