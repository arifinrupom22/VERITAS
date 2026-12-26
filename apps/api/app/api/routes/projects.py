"""Project routes (Phase 04).

Endpoints:
- GET    /projects                           list projects
- POST   /projects                           create a project
- GET    /projects/{id}                      get one project
- PUT    /projects/{id}                      update a project
- DELETE /projects/{id}                      delete a project
- POST   /projects/{id}/archive              archive a project
- POST   /projects/{id}/restore              restore an archived project
- PUT    /projects/{id}/connection           link or unlink a connection
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from fastapi.responses import JSONResponse

from app.api.dependencies import get_connection_service, get_project_service
from app.connections.errors import ConnectionNotFoundError
from app.connections.service import ConnectionService
from app.projects.schemas import ConnectionLink, ProjectPublic, ProjectWrite
from app.projects.service import ProjectNotFoundError, ProjectService

router = APIRouter(prefix="/projects", tags=["projects"])

ServiceDep = Annotated[ProjectService, Depends(get_project_service)]
ConnectionServiceDep = Annotated[ConnectionService, Depends(get_connection_service)]


def _not_found() -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": "This project no longer exists."})


@router.get("", response_model=list[ProjectPublic])
def list_projects(service: ServiceDep):
    return service.list_projects()


@router.post("", response_model=ProjectPublic, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectWrite, service: ServiceDep):
    return service.create_project(payload)


@router.get("/{project_id}", response_model=ProjectPublic)
def get_project(project_id: str, service: ServiceDep):
    try:
        return service.get_project(project_id)
    except ProjectNotFoundError:
        return _not_found()


@router.put("/{project_id}", response_model=ProjectPublic)
def update_project(project_id: str, payload: ProjectWrite, service: ServiceDep):
    try:
        return service.update_project(project_id, payload)
    except ProjectNotFoundError:
        return _not_found()


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: str, service: ServiceDep):
    try:
        service.delete_project(project_id)
    except ProjectNotFoundError:
        return _not_found()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{project_id}/archive", response_model=ProjectPublic)
def archive_project(project_id: str, service: ServiceDep):
    try:
        return service.archive_project(project_id)
    except ProjectNotFoundError:
        return _not_found()


@router.post("/{project_id}/restore", response_model=ProjectPublic)
def restore_project(project_id: str, service: ServiceDep):
    try:
        return service.restore_project(project_id)
    except ProjectNotFoundError:
        return _not_found()


@router.put("/{project_id}/connection", response_model=ProjectPublic)
def set_project_connection(
    project_id: str,
    payload: ConnectionLink,
    service: ServiceDep,
    connections: ConnectionServiceDep,
):
    try:
        service.get_project(project_id)
    except ProjectNotFoundError:
        return _not_found()
    connection_id = (payload.connection_id or "").strip() or None
    if connection_id:
        try:
            connections.get_connection(connection_id)
        except ConnectionNotFoundError:
            return JSONResponse(
                status_code=404, content={"detail": "This connection no longer exists."}
            )
    try:
        return service.set_connection(project_id, connection_id)
    except ProjectNotFoundError:
        return _not_found()
