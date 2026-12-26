"""Pydantic schemas for the evaluation API."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class CheckResult(BaseModel):
    """One deterministic assertion applied to a model answer."""

    name: str
    passed: bool
    detail: str


class TestCaseResult(BaseModel):
    """The prompt, the answer and the check results for one test case."""

    test_id: str
    title: str
    category: str
    prompt: str
    response: str
    passed: bool
    score: int
    latency_ms: int | None = None
    error: str | None = None
    checks: list[CheckResult]


class Recommendation(BaseModel):
    """A concrete change that addresses a diagnosed issue."""

    id: str
    title: str
    description: str
    category: str
    patch: str


class Issue(BaseModel):
    """A diagnosed failure with evidence and a recommended fix."""

    id: str
    test_id: str
    title: str
    category: str
    severity: Literal["high", "medium", "low"]
    evidence: str
    root_cause: str
    recommendation: Recommendation
    recommendation_applied: bool = False


class CategoryScore(BaseModel):
    category: str
    score: int
    passed: int
    total: int


class AppliedFix(BaseModel):
    id: str
    title: str
    patch: str


class RunPublic(BaseModel):
    """A complete recorded evaluation run."""

    id: str
    project_id: str
    project_name: str
    connection_id: str
    connection_name: str
    suite_id: str
    suite_name: str
    system_prompt: str
    is_simulated: bool
    score: int
    passed: int
    failed: int
    total: int
    avg_latency_ms: int | None
    categories: list[CategoryScore]
    issues: list[Issue]
    results: list[TestCaseResult]
    applied_fixes: list[AppliedFix]
    parent_run_id: str | None = None
    previous_score: int | None = None
    created_at: datetime


class RunWrite(BaseModel):
    """Body for POST /evaluations/runs."""

    model_config = ConfigDict(extra="forbid")

    project_id: str = Field(min_length=1, max_length=80)
    connection_id: str = Field(min_length=1, max_length=80)
    system_prompt: str | None = Field(default=None, max_length=4000)
    suite_id: str = Field(default="core-v1", max_length=80)


class ApplyFixWrite(BaseModel):
    """Body for POST /evaluations/runs/{run_id}/apply-fix."""

    model_config = ConfigDict(extra="forbid")

    apply_all: bool = False
    recommendation_ids: list[str] = Field(default_factory=list, max_length=20)


class RunSummary(BaseModel):
    id: str
    project_id: str
    project_name: str
    suite_name: str
    score: int
    passed: int
    failed: int
    total: int
    is_simulated: bool
    status: Literal["passed", "failed"]
    created_at: datetime


class TrendPoint(BaseModel):
    label: str
    score: int
    run_id: str
    project_id: str


class SummaryIssue(BaseModel):
    id: str
    project_id: str
    project_name: str
    title: str
    category: str
    severity: Literal["high", "medium", "low"]
    opened: datetime


class CategoryAverage(BaseModel):
    category: str
    score: int


class EvaluationSummary(BaseModel):
    """Aggregated values computed from the recorded runs only."""

    total_runs: int
    average_score: int
    pass_rate: int
    failed_checks: int
    total_checks: int
    average_latency_ms: int | None
    trend: list[TrendPoint]
    categories: list[CategoryAverage]
    recent_runs: list[RunSummary]
    open_issues: list[SummaryIssue]
