"""Pydantic schemas for the project API."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

APP_TYPES = (
    "Chat assistant",
    "RAG / knowledge base",
    "Agent workflow",
    "Text generation",
    "Other",
)

ENVIRONMENTS = ("Development", "Staging", "Production")


class ProjectWrite(BaseModel):
    """Create and update payload."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
        str_strip_whitespace=True,
    )

    name: str = Field(min_length=2, max_length=60)
    description: str = Field(min_length=10, max_length=400)
    app_type: str = Field(default="Chat assistant")
    environment: str = Field(default="Development")

    @field_validator("app_type")
    @classmethod
    def check_app_type(cls, value: str) -> str:
        if value not in APP_TYPES:
            raise ValueError(f"Choose one of: {', '.join(APP_TYPES)}.")
        return value

    @field_validator("environment")
    @classmethod
    def check_environment(cls, value: str) -> str:
        if value not in ENVIRONMENTS:
            raise ValueError(f"Choose one of: {', '.join(ENVIRONMENTS)}.")
        return value


class ConnectionLink(BaseModel):
    """Body for linking a connection to a project."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
    )

    connection_id: str | None = Field(default=None, max_length=80)


class ProjectPublic(BaseModel):
    """Project data returned to the browser (camelCase to match the web app)."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    id: str
    name: str
    description: str
    app_type: str
    environment: str
    connection_id: str | None
    status: Literal["active", "archived"]
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None
    is_sample: bool
