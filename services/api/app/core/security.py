from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

from fastapi import Depends, Header, HTTPException, status


@dataclass(frozen=True)
class Principal:
    user_id: UUID
    roles: frozenset[str]
    campus_ids: frozenset[UUID]


class AuthProvider(Protocol):
    def authenticate(
        self,
        user_id: str | None,
        roles: str | None,
        campus_ids: str | None,
    ) -> Principal: ...


class DevelopmentAuthProvider:
    allowed_roles = {
        "guest",
        "student",
        "staff",
        "mapping_operator",
        "campus_admin",
        "system_admin",
    }

    def authenticate(
        self,
        user_id: str | None,
        roles: str | None,
        campus_ids: str | None,
    ) -> Principal:
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication is required for this endpoint.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        try:
            parsed_user_id = UUID(user_id)
            parsed_roles = frozenset(
                role.strip() for role in (roles or "guest").split(",") if role.strip()
            )
            parsed_campuses = frozenset(
                UUID(value.strip())
                for value in (campus_ids or "").split(",")
                if value.strip()
            )
        except ValueError as error:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Development identity headers must contain valid UUIDs.",
            ) from error
        if not parsed_roles or parsed_roles - self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Development identity contains an unsupported role.",
            )
        return Principal(parsed_user_id, parsed_roles, parsed_campuses)


def get_auth_provider() -> AuthProvider:
    from app.core.config import get_settings

    settings = get_settings()
    if settings.auth_provider == "development":
        return DevelopmentAuthProvider()
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="No authentication provider is configured.",
    )


def get_principal(
    provider: AuthProvider = Depends(get_auth_provider),
    x_user_id: str | None = Header(default=None),
    x_user_roles: str | None = Header(default=None),
    x_campus_ids: str | None = Header(default=None),
) -> Principal:
    return provider.authenticate(x_user_id, x_user_roles, x_campus_ids)


def require_roles(*allowed_roles: str):
    def dependency(principal: Principal = Depends(get_principal)) -> Principal:
        if not principal.roles.intersection(allowed_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This role is not permitted to access this resource.",
            )
        return principal

    return dependency


def require_campus(principal: Principal, campus_id: UUID) -> None:
    if "system_admin" not in principal.roles and campus_id not in principal.campus_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This identity is not authorized for the requested campus.",
        )
