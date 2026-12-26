"""Connection management routes (Phase 03).

Endpoints:
- GET    /connections               list connections (no secrets)
- POST   /connections               create a connection
- GET    /connections/{id}          get one connection (no secrets)
- PUT    /connections/{id}          update the configuration (blank API key keeps the stored key)
- DELETE /connections/{id}          delete a connection
- POST   /connections/{id}/test     run the connection test and return a normalized result
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.responses import JSONResponse

from app.api.dependencies import get_connection_service, get_project_service
from app.connections.errors import (
    ConfigValidationError,
    ConnectionNotFoundError,
    RateLimitExceededError,
)
from app.connections.schemas import ConnectionPublic, ConnectionWrite, TestResult
from app.connections.service import ConnectionService
from app.projects.service import ProjectService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/connections", tags=["connections"])

ServiceDep = Annotated[ConnectionService, Depends(get_connection_service)]
ProjectServiceDep = Annotated[ProjectService, Depends(get_project_service)]


def client_key_for(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@router.get("", response_model=list[ConnectionPublic])
def list_connections(service: ServiceDep):
    return service.list_connections()


@router.post("", response_model=ConnectionPublic, status_code=status.HTTP_201_CREATED)
def create_connection(payload: ConnectionWrite, service: ServiceDep):
    return service.create_connection(payload)


@router.get("/{connection_id}", response_model=ConnectionPublic)
def get_connection(connection_id: str, service: ServiceDep):
    try:
        return service.get_connection(connection_id)
    except ConnectionNotFoundError as exc:
        return JSONResponse(status_code=404, content={"detail": str(exc)})


@router.put("/{connection_id}", response_model=ConnectionPublic)
def update_connection(connection_id: str, payload: ConnectionWrite, service: ServiceDep):
    try:
        return service.update_connection(connection_id, payload)
    except ConnectionNotFoundError as exc:
        return JSONResponse(status_code=404, content={"detail": str(exc)})


@router.delete("/{connection_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_connection(connection_id: str, service: ServiceDep, projects: ProjectServiceDep):
    try:
        service.delete_connection(connection_id)
    except ConnectionNotFoundError as exc:
        return JSONResponse(status_code=404, content={"detail": str(exc)})
    # Clear project links on the server so no project points at a deleted connection.
    projects.clear_connection(connection_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{connection_id}/test", response_model=TestResult)
def test_connection(connection_id: str, request: Request, service: ServiceDep):
    try:
        return service.test_connection(connection_id, client_key=client_key_for(request))
    except ConnectionNotFoundError as exc:
        return JSONResponse(status_code=404, content={"detail": str(exc)})
    except ConfigValidationError as exc:
        return JSONResponse(
            status_code=422,
            content={
                "detail": "The saved connection configuration is not valid.",
                "errors": exc.field_errors,
            },
        )
    except RateLimitExceededError as exc:
        result = exc.result or TestResult(
            ok=False,
            status="error",
            code="rate_limited",
            message=exc.message,
            tested_at=datetime.now(UTC),
        )
        return JSONResponse(
            status_code=429,
            content=result.model_dump(mode="json"),
            headers={"Retry-After": str(exc.retry_after_seconds)},
        )
