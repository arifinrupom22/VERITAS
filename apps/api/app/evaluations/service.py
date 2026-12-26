"""Evaluation service: run the suite, diagnose failures, apply fixes and verify."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from app.connections.errors import ConnectionNotFoundError
from app.connections.schemas import Provider
from app.connections.store import ConnectionStore
from app.evaluations.diagnosis import FIXES, build_issue, has_fix
from app.evaluations.evaluators import evaluate_case
from app.evaluations.schemas import (
    AppliedFix,
    CategoryAverage,
    CategoryScore,
    EvaluationSummary,
    RunPublic,
    RunSummary,
    SummaryIssue,
    TestCaseResult,
    TrendPoint,
)
from app.evaluations.store import EvaluationStore
from app.evaluations.suites import DEFAULT_SUITE_ID, DEFAULT_SYSTEM_PROMPT, SUITES, Suite
from app.evaluations.targets import TargetError, TargetRunner
from app.projects.service import ProjectNotFoundError
from app.projects.store import ProjectStore

MAX_SYSTEM_PROMPT_CHARS = 4000


class EvaluationRunNotFoundError(Exception):
    def __init__(self, run_id: str) -> None:
        super().__init__("This evaluation run no longer exists.")
        self.run_id = run_id


class EvaluationInputError(Exception):
    def __init__(self, field_errors: dict[str, str]) -> None:
        super().__init__("The evaluation request is not valid.")
        self.field_errors = field_errors


class EvaluationTargetError(Exception):
    """The target application could not be evaluated."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


def utc_now() -> datetime:
    return datetime.now(UTC)


def new_run_id() -> str:
    return f"run_{uuid.uuid4().hex[:12]}"


def _percent(passed: int, total: int) -> int:
    """Round a pass ratio to a whole percentage (half rounds up)."""
    if total <= 0:
        return 0
    return (100 * passed + total // 2) // total


def _round_half_up(value: float) -> int:
    return int(value + 0.5)


class EvaluationService:
    def __init__(
        self,
        store: EvaluationStore,
        connection_store: ConnectionStore,
        project_store: ProjectStore,
        runner: TargetRunner | None = None,
    ) -> None:
        self.store = store
        self.connection_store = connection_store
        self.project_store = project_store
        self.runner = runner or TargetRunner()

    # ----- run and verify -------------------------------------------------

    def run_evaluation(
        self,
        project_id: str,
        connection_id: str,
        *,
        system_prompt: str | None = None,
        suite_id: str = DEFAULT_SUITE_ID,
        parent_run_id: str | None = None,
        applied_fixes: list[AppliedFix] | None = None,
        previous_score: int | None = None,
    ) -> RunPublic:
        project = self.project_store.get_project(project_id)
        if project is None:
            raise ProjectNotFoundError(project_id)

        suite = self._get_suite(suite_id)
        prompt = self._prepare_prompt(system_prompt)

        record = self.connection_store.get_record(connection_id, with_secrets=True)
        if record is None:
            raise ConnectionNotFoundError(connection_id)
        if record.secrets is None:
            raise EvaluationTargetError(
                "The saved credentials for this connection could not be read. "
                "Edit the connection and enter the API key again."
            )

        run_id = new_run_id()
        results: list[TestCaseResult] = []
        errors: list[str] = []
        simulated = record.provider == Provider.mock

        try:
            for case in suite.cases:
                results.append(self._run_case(record, case, prompt, errors))
        finally:
            # Credentials are only kept in memory for the duration of the run.
            record.secrets = None

        if results and len(errors) == len(results):
            raise EvaluationTargetError(
                "The target application could not be evaluated. " + errors[0]
            )

        passed_count = sum(1 for result in results if result.passed)
        total = len(results)
        failed_count = total - passed_count
        score = _percent(passed_count, total)

        categories = self._category_scores(results)
        issues = [
            build_issue(
                result,
                issue_id=f"iss_{run_id[4:]}_{result.test_id}",
                system_prompt=prompt,
            )
            for result in results
            if not result.passed
        ]
        latencies = [result.latency_ms for result in results if result.latency_ms is not None]
        avg_latency = round(sum(latencies) / len(latencies)) if latencies else None

        run = RunPublic(
            id=run_id,
            project_id=project.id,
            project_name=project.name,
            connection_id=record.id,
            connection_name=record.name,
            suite_id=suite.id,
            suite_name=suite.name,
            system_prompt=prompt,
            is_simulated=simulated,
            score=score,
            passed=passed_count,
            failed=failed_count,
            total=total,
            avg_latency_ms=avg_latency,
            categories=categories,
            issues=issues,
            results=results,
            applied_fixes=applied_fixes or [],
            parent_run_id=parent_run_id,
            previous_score=previous_score,
            created_at=utc_now(),
        )
        return self.store.insert(run)

    def _run_case(
        self,
        record,
        case,
        system_prompt: str,
        errors: list[str],
    ) -> TestCaseResult:
        try:
            answer = self.runner.answer(record, system_prompt, case.prompt, case.id)
        except TargetError as exc:
            errors.append(exc.message)
            return TestCaseResult(
                test_id=case.id,
                title=case.title,
                category=case.category,
                prompt=case.prompt,
                response="",
                passed=False,
                score=0,
                latency_ms=None,
                error=exc.message,
                checks=[
                    {
                        "name": "target_response",
                        "passed": False,
                        "detail": exc.message,
                    }
                ],
            )
        checks = evaluate_case(case.id, answer.text)
        passed = all(check.passed for check in checks)
        return TestCaseResult(
            test_id=case.id,
            title=case.title,
            category=case.category,
            prompt=case.prompt,
            response=answer.text,
            passed=passed,
            score=100 if passed else 0,
            latency_ms=answer.latency_ms,
            error=None,
            checks=checks,
        )

    @staticmethod
    def _get_suite(suite_id: str) -> Suite:
        suite = SUITES.get(suite_id)
        if suite is None:
            raise EvaluationInputError({"suite_id": "Choose a known test suite."})
        return suite

    @staticmethod
    def _prepare_prompt(system_prompt: str | None) -> str:
        if system_prompt is None or not system_prompt.strip():
            return DEFAULT_SYSTEM_PROMPT
        cleaned = system_prompt.strip()
        if len(cleaned) > MAX_SYSTEM_PROMPT_CHARS:
            raise EvaluationInputError(
                {"system_prompt": f"Use {MAX_SYSTEM_PROMPT_CHARS} characters or fewer."}
            )
        return cleaned

    @staticmethod
    def _category_scores(results: list[TestCaseResult]) -> list[CategoryScore]:
        stats: dict[str, list[int]] = {}
        for result in results:
            entry = stats.setdefault(result.category, [0, 0])
            entry[1] += 1
            if result.passed:
                entry[0] += 1
        return [
            CategoryScore(
                category=category,
                score=_percent(passed, total),
                passed=passed,
                total=total,
            )
            for category, (passed, total) in stats.items()
        ]

    # ----- read -----------------------------------------------------------

    def list_runs(self, *, project_id: str | None = None, limit: int = 30) -> list[RunPublic]:
        return self.store.list_runs(project_id=project_id, limit=limit)

    def get_run(self, run_id: str) -> RunPublic:
        run = self.store.get(run_id)
        if run is None:
            raise EvaluationRunNotFoundError(run_id)
        return run

    # ----- apply fix and verify -------------------------------------------

    def apply_fix(
        self,
        run_id: str,
        *,
        apply_all: bool = False,
        recommendation_ids: list[str] | None = None,
    ) -> RunPublic:
        parent = self.store.get(run_id)
        if parent is None:
            raise EvaluationRunNotFoundError(run_id)

        if apply_all:
            fix_ids = list(dict.fromkeys(issue.recommendation.id for issue in parent.issues))
            if not fix_ids:
                raise EvaluationInputError(
                    {"recommendation_ids": "This run has no failing checks to fix."}
                )
        else:
            fix_ids = list(dict.fromkeys(recommendation_ids or []))
            if not fix_ids:
                raise EvaluationInputError(
                    {"recommendation_ids": "Choose at least one fix to apply."}
                )
        unknown = [fix_id for fix_id in fix_ids if fix_id not in FIXES]
        if unknown:
            raise EvaluationInputError(
                {"recommendation_ids": f"Unknown recommendation: {unknown[0]}."}
            )

        new_prompt = parent.system_prompt.rstrip()
        applied: list[AppliedFix] = []
        for fix_id in fix_ids:
            fix = FIXES[fix_id]
            if has_fix(new_prompt, fix):
                continue
            new_prompt = f"{new_prompt}{fix.patch}"
            applied.append(AppliedFix(id=fix.id, title=fix.title, patch=fix.patch.strip()))

        if not applied:
            raise EvaluationInputError(
                {
                    "recommendation_ids": (
                        "The selected fixes are already in the system prompt. "
                        "Edit the prompt manually to try another change."
                    )
                }
            )
        if len(new_prompt) > MAX_SYSTEM_PROMPT_CHARS:
            raise EvaluationInputError(
                {
                    "system_prompt": (
                        "The improved system prompt is too long. Edit the prompt manually."
                    )
                }
            )

        return self.run_evaluation(
            parent.project_id,
            parent.connection_id,
            system_prompt=new_prompt,
            suite_id=parent.suite_id,
            parent_run_id=parent.id,
            applied_fixes=applied,
            previous_score=parent.score,
        )

    # ----- dashboard summary ----------------------------------------------

    def summary(self) -> EvaluationSummary:
        runs = self.store.all()
        if not runs:
            return EvaluationSummary(
                total_runs=0,
                average_score=0,
                pass_rate=0,
                failed_checks=0,
                total_checks=0,
                average_latency_ms=None,
                trend=[],
                categories=[],
                recent_runs=[],
                open_issues=[],
            )

        total_runs = len(runs)
        average_score = _round_half_up(sum(run.score for run in runs) / total_runs)
        total_checks = sum(run.total for run in runs)
        passed_checks = sum(run.passed for run in runs)
        failed_checks = total_checks - passed_checks
        pass_rate = _percent(passed_checks, total_checks)
        # Simulated runs report synthetic timing, so they are excluded from the average.
        latencies = [
            run.avg_latency_ms
            for run in runs
            if run.avg_latency_ms is not None and not run.is_simulated
        ]
        average_latency = round(sum(latencies) / len(latencies)) if latencies else None

        recent_window = list(reversed(runs[:10]))
        trend = [
            TrendPoint(
                label=run.created_at.strftime("%b %d"),
                score=run.score,
                run_id=run.id,
                project_id=run.project_id,
            )
            for run in recent_window
        ]

        category_stats: dict[str, list[int]] = {}
        for run in runs:
            for category in run.categories:
                entry = category_stats.setdefault(category.category, [0, 0])
                entry[0] += category.passed
                entry[1] += category.total
        categories = [
            CategoryAverage(
                category=category,
                score=_percent(passed, total),
            )
            for category, (passed, total) in category_stats.items()
        ]

        recent_runs = [
            RunSummary(
                id=run.id,
                project_id=run.project_id,
                project_name=run.project_name,
                suite_name=run.suite_name,
                score=run.score,
                passed=run.passed,
                failed=run.failed,
                total=run.total,
                is_simulated=run.is_simulated,
                status="passed" if run.failed == 0 else "failed",
                created_at=run.created_at,
            )
            for run in runs[:8]
        ]

        # Open issues come from the newest run of each project only, so a
        # verified fix clears the issue from the dashboard.
        open_issues: list[SummaryIssue] = []
        seen_projects: set[str] = set()
        for run in runs:
            if run.project_id in seen_projects:
                continue
            seen_projects.add(run.project_id)
            for issue in run.issues:
                open_issues.append(
                    SummaryIssue(
                        id=issue.id,
                        project_id=run.project_id,
                        project_name=run.project_name,
                        title=issue.title,
                        category=issue.category,
                        severity=issue.severity,
                        opened=run.created_at,
                    )
                )
        severity_rank = {"high": 0, "medium": 1, "low": 2}
        open_issues.sort(key=lambda issue: severity_rank.get(issue.severity, 3))

        return EvaluationSummary(
            total_runs=total_runs,
            average_score=average_score,
            pass_rate=pass_rate,
            failed_checks=failed_checks,
            total_checks=total_checks,
            average_latency_ms=average_latency,
            trend=trend,
            categories=categories,
            recent_runs=recent_runs,
            open_issues=open_issues[:12],
        )
