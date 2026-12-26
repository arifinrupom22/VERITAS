"""Aggregates all API routes for version 1."""

from fastapi import APIRouter

from app.api.routes import connections, evaluations, health, projects

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(connections.router)
api_router.include_router(projects.router)
api_router.include_router(evaluations.router)
