"""Evaluation routes (Phase 04).

Endpoints:
- POST /evaluations/runs                       run the suite against a connection
- GET  /evaluations/runs                       list recorded runs (optional project filter)
- GET  /evaluations/runs/{run_id}              get one run with results and issues
- POST /evaluations/runs/{run_id}/apply-fix    apply recommended fixes and re-run (verify)
- GET  /evaluations/summary                    dashboard aggregates from recorded runs
"""

from __future__ import annotations

from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import JSONResponse

from app.api.dependencies import get_connection_service, get_project_store, get_veritas_database
from app.connections.errors import ConnectionNotFoundError
from app.core.config import get_settings
from app.evaluations.schemas import (
    ApplyFixWrite,
    EvaluationSummary,
    RunPublic,
    RunWrite,
)
from app.evaluations.service import (
    EvaluationInputError,
    EvaluationRunNotFoundError,
    EvaluationService,
    EvaluationTargetError,
)
from app.evaluations.store import EvaluationStore
from app.evaluations.targets import TargetRunner
from app.projects.service import ProjectNotFoundError

router = APIRouter(prefix="/evaluations", tags=["evaluations"])


@lru_cache
def get_evaluation_service() -> EvaluationService:
    settings = get_settings()
    store = EvaluationStore(get_veritas_database())
    runner = TargetRunner(max_response_bytes=settings.connection_max_response_bytes)
    return EvaluationService(
        store,
        get_connection_service().store,
        get_project_store(),
        runner,
    )


ServiceDep = Annotated[EvaluationService, Depends(get_evaluation_service)]


def _error(status_code: int, detail: str, errors: dict[str, str] | None = None) -> JSONResponse:
    content: dict[str, object] = {"detail": detail}
    if errors:
        content["errors"] = errors
    return JSONResponse(status_code=status_code, content=content)


@router.post("/runs", response_model=RunPublic, status_code=status.HTTP_201_CREATED)
def create_run(payload: RunWrite, service: ServiceDep):
    try:
        return service.run_evaluation(
            payload.project_id,
            payload.connection_id,
            system_prompt=payload.system_prompt,
            suite_id=payload.suite_id,
        )
    except (ProjectNotFoundError, ConnectionNotFoundError) as exc:
        return _error(404, str(exc))
    except EvaluationInputError as exc:
        return _error(422, str(exc), exc.field_errors)
    except EvaluationTargetError as exc:
        return _error(502, exc.message)


@router.get("/runs", response_model=list[RunPublic])
def list_runs(
    service: ServiceDep,
    project_id: str | None = Query(default=None, max_length=80),
    limit: int = Query(default=30, ge=1, le=100),
):
    return service.list_runs(project_id=project_id, limit=limit)


@router.get("/runs/{run_id}", response_model=RunPublic)
def get_run(run_id: str, service: ServiceDep):
    try:
        return service.get_run(run_id)
    except EvaluationRunNotFoundError as exc:
        return _error(404, str(exc))


@router.post(
    "/runs/{run_id}/apply-fix",
    response_model=RunPublic,
    status_code=status.HTTP_201_CREATED,
)
def apply_fix(run_id: str, payload: ApplyFixWrite, service: ServiceDep):
    try:
        return service.apply_fix(
            run_id,
            apply_all=payload.apply_all,
            recommendation_ids=payload.recommendation_ids,
        )
    except EvaluationRunNotFoundError as exc:
        return _error(404, str(exc))
    except EvaluationInputError as exc:
        return _error(422, str(exc), exc.field_errors)
    except EvaluationTargetError as exc:
        return _error(502, exc.message)


@router.get("/summary", response_model=EvaluationSummary)
def get_summary(service: ServiceDep):
    return service.summary()
