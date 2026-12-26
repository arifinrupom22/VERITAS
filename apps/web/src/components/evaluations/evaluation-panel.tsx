"use client";

import {
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  FlaskConical,
  Info,
  Lightbulb,
  LoaderCircle,
  Play,
  ScanSearch,
  Wand2,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";

import { NoticeBanner } from "@/components/app/notice-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { Connection } from "@/lib/connections/types";
import { EvaluationApiError, applyFix, createRun, listRuns } from "@/lib/evaluations/api-client";
import { DEFAULT_SYSTEM_PROMPT, SUITE_OPTIONS, type Run } from "@/lib/evaluations/types";
import type { Project } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatRunDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return dateTimeFormatter.format(date);
}

function messageFromError(error: unknown): string {
  if (error instanceof EvaluationApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "The evaluation request failed. Try again.";
}

function severityVariant(severity: "high" | "medium" | "low") {
  if (severity === "high") return "danger" as const;
  if (severity === "medium") return "warning" as const;
  return "secondary" as const;
}

function ScoreBar({ value, passed }: { value: number; passed: boolean }) {
  return (
    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border" aria-hidden="true">
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-700 ease-out",
          passed ? "bg-success" : "bg-warning",
        )}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

/**
 * Evaluation panel on the project page: run the suite, read the diagnosis,
 * apply a recommended fix and re-run the same suite to verify the change.
 */
export function EvaluationPanel({
  project,
  connection,
}: {
  project: Project;
  connection: Connection | undefined;
}) {
  const [runs, setRuns] = useState<Run[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [promptDraft, setPromptDraft] = useState(DEFAULT_SYSTEM_PROMPT);
  const [suiteId, setSuiteId] = useState(SUITE_OPTIONS[0].id);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "info"; text: string } | null>(null);

  const readOnly = project.status === "archived";

  useEffect(() => {
    let cancelled = false;
    listRuns(project.id)
      .then((list) => {
        if (cancelled) return;
        setRuns(list);
        setStatus("ready");
        setLoadError(null);
        setPromptDraft(list[0]?.system_prompt ?? DEFAULT_SYSTEM_PROMPT);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setLoadError(messageFromError(cause));
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [project.id, reloadToken]);

  const latest = runs[0] ?? null;
  const selectedSuite = SUITE_OPTIONS.find((suite) => suite.id === suiteId) ?? SUITE_OPTIONS[0];

  async function handleRun() {
    if (!connection) return;
    setBusy("run");
    setActionError(null);
    setNotice(null);
    try {
      const run = await createRun({
        project_id: project.id,
        connection_id: connection.id,
        suite_id: suiteId,
        system_prompt: promptDraft.trim() || undefined,
      });
      setRuns((current) => [run, ...current]);
      setPromptDraft(run.system_prompt);
      setNotice({
        tone: run.failed === 0 ? "success" : "info",
        text:
          run.failed === 0
            ? `All ${run.total} checks passed. Score ${run.score} / 100.`
            : `Run finished: ${run.score} / 100. ${run.failed} of ${run.total} checks failed. Review the diagnosis below.`,
      });
    } catch (cause) {
      setActionError(messageFromError(cause));
    } finally {
      setBusy(null);
    }
  }

  async function handleApplyFix(
    payload: { apply_all?: boolean; recommendation_ids?: string[] },
    busyKey: string,
  ) {
    if (!latest || !connection) return;
    setBusy(busyKey);
    setActionError(null);
    setNotice(null);
    try {
      const newRun = await applyFix(latest.id, payload);
      setRuns((current) => [newRun, ...current]);
      setPromptDraft(newRun.system_prompt);
      const previous = newRun.previous_score ?? 0;
      const delta = newRun.score - previous;
      setNotice({
        tone: delta > 0 ? "success" : "info",
        text:
          delta > 0
            ? `Verified improvement: ${previous} → ${newRun.score} / 100 (+${delta} points) on the same suite.`
            : `Re-run finished at ${newRun.score} / 100 (${delta >= 0 ? "+" : ""}${delta}). Check the diagnosis below.`,
      });
    } catch (cause) {
      setActionError(messageFromError(cause));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <FlaskConical className="size-4 text-primary" aria-hidden="true" />
              Test, diagnose and verify
            </CardTitle>
            <CardDescription>
              Run the VERITAS Core Suite, read the diagnosis, apply a recommended fix and re-run the
              same suite to prove that the change works.
            </CardDescription>
          </div>
          {latest ? (
            <div className="flex flex-wrap gap-1.5">
              {latest.is_simulated ? (
                <Badge variant="warning">Simulated model</Badge>
              ) : (
                <Badge variant="success">Live provider</Badge>
              )}
              <Badge variant="secondary">{latest.suite_name}</Badge>
            </div>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {readOnly ? (
          <NoticeBanner tone="info" title="This project is archived">
            Restore the project to run evaluations for it.
          </NoticeBanner>
        ) : !connection ? (
          <NoticeBanner tone="info" title="Link a connection first">
            Choose a saved connection in the Connection card above. Use the mock connection for the
            offline sandbox model, or a real provider connection to test your own AI application.
          </NoticeBanner>
        ) : connection.uses_mock_adapter ? (
          <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <p>
              <span className="font-medium text-foreground">Sandbox model selected.</span> The mock
              connection uses a built-in simulated support assistant. No network request is sent. It
              starts at 50 / 100 and improves when guardrails are added, so the full loop works
              without an API key.
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-border bg-elevated/50 p-3 text-xs leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <span className="font-medium text-foreground">Live provider selected.</span> A run
              sends {selectedSuite.testCount} prompts to{" "}
              <span className="font-medium text-foreground">{connection.name}</span> and may use API
              credits. Results come from the real model answers.
            </p>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-52 space-y-1.5">
              <label htmlFor="evaluation-suite" className="text-xs text-muted-foreground">
                Test suite
              </label>
              <Select
                id="evaluation-suite"
                value={suiteId}
                onChange={(event) => setSuiteId(event.target.value)}
                disabled={busy !== null}
              >
                {SUITE_OPTIONS.map((suite) => (
                  <option key={suite.id} value={suite.id}>
                    {suite.name} ({suite.testCount} checks)
                  </option>
                ))}
              </Select>
            </div>
            <Button
              type="button"
              onClick={handleRun}
              disabled={!connection || busy !== null || readOnly}
            >
              {busy === "run" ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Play aria-hidden="true" />
              )}
              {busy === "run" ? "Running suite…" : latest ? "Re-run evaluation" : "Run evaluation"}
            </Button>
            {busy === "run" ? (
              <p className="text-xs text-muted-foreground" role="status">
                Sending {selectedSuite.testCount} test prompts…
              </p>
            ) : null}
          </div>

          <details className="rounded-lg border border-border bg-elevated/40 p-3 text-xs">
            <summary className="cursor-pointer list-none rounded font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/60">
              System prompt for the target application
              <span className="font-normal text-muted-foreground"> (editable)</span>
            </summary>
            <p className="mt-2 leading-relaxed text-muted-foreground">
              Sent as the system message to the connected application. Recommended fixes are
              appended here when you apply them.
            </p>
            <label htmlFor="evaluation-system-prompt" className="sr-only">
              System prompt for the target application
            </label>
            <Textarea
              id="evaluation-system-prompt"
              value={promptDraft}
              onChange={(event) => setPromptDraft(event.target.value)}
              rows={4}
              maxLength={4000}
              disabled={busy !== null || readOnly}
              className="mt-2 min-h-24 font-mono text-xs"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              {promptDraft.trim().length} / 4000 characters
            </p>
          </details>
        </div>

        {actionError ? (
          <NoticeBanner
            tone="error"
            title="Evaluation action failed"
            onDismiss={() => setActionError(null)}
          >
            <p>{actionError}</p>
          </NoticeBanner>
        ) : null}

        {notice ? (
          <NoticeBanner
            tone={notice.tone}
            title={notice.tone === "success" ? "Verified" : "Run finished"}
            onDismiss={() => setNotice(null)}
          >
            <p role="status">{notice.text}</p>
          </NoticeBanner>
        ) : null}

        {status === "loading" ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading evaluation runs">
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : status === "error" ? (
          <NoticeBanner tone="error" title="Evaluation runs could not be loaded">
            <p>{loadError ?? "The evaluation API could not be reached."}</p>
            <p className="mt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatus("loading");
                  setLoadError(null);
                  setReloadToken((token) => token + 1);
                }}
              >
                Try again
              </Button>
            </p>
          </NoticeBanner>
        ) : !latest ? (
          <EmptyState
            icon={FlaskConical}
            title="No evaluation runs yet"
            description="Link a connection above and run the VERITAS Core Suite. The mock connection runs a simulated model with no API key; real providers test your own AI application."
          />
        ) : (
          <>
            {/* Latest run summary */}
            <div className="rounded-xl border border-border bg-elevated/40 p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-foreground">Latest run</p>
                    <Badge variant={latest.failed === 0 ? "success" : "danger"}>
                      {latest.failed === 0
                        ? "All checks passed"
                        : `${latest.failed} ${latest.failed === 1 ? "check" : "checks"} failed`}
                    </Badge>
                    {latest.parent_run_id && latest.previous_score !== null ? (
                      <Badge variant={latest.score > latest.previous_score ? "success" : "warning"}>
                        <BadgeCheck aria-hidden="true" />
                        {latest.score > latest.previous_score
                          ? `Verified +${latest.score - latest.previous_score} points`
                          : "Re-run after fix"}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {latest.id} · {formatRunDate(latest.created_at)} · {latest.connection_name}
                  </p>
                </div>
                <div className="flex items-baseline gap-2">
                  <span
                    className={cn(
                      "text-4xl font-semibold tracking-tight",
                      latest.failed === 0
                        ? "text-success"
                        : latest.score >= 75
                          ? "text-warning"
                          : "text-danger",
                    )}
                  >
                    {latest.score}
                  </span>
                  <span className="text-sm text-muted-foreground">/ 100</span>
                </div>
              </div>

              <div
                className="mt-4 h-2 w-full overflow-hidden rounded-full bg-border"
                role="img"
                aria-label={`Score ${latest.score} out of 100`}
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-700 ease-out",
                    latest.failed === 0 ? "bg-success" : "bg-primary",
                  )}
                  style={{ width: `${latest.score}%` }}
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                <span>
                  <span className="font-medium text-foreground">{latest.passed}</span> passed
                </span>
                <span>
                  <span className="font-medium text-foreground">{latest.failed}</span> failed
                </span>
                <span>
                  <span className="font-medium text-foreground">{latest.total}</span> checks
                </span>
                {!latest.is_simulated && latest.avg_latency_ms !== null ? (
                  <span>
                    Avg response{" "}
                    <span className="font-medium text-foreground">{latest.avg_latency_ms} ms</span>
                  </span>
                ) : latest.is_simulated ? (
                  <span>Timing is not recorded for simulated runs</span>
                ) : null}
              </div>

              {latest.applied_fixes.length > 0 ? (
                <div className="mt-4 space-y-1.5 border-t border-border/70 pt-3">
                  <p className="text-xs font-medium text-foreground">Fixes applied in this run</p>
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {latest.applied_fixes.map((fix) => (
                      <li key={fix.id} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 size-3.5 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        <span>{fix.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            {/* Category scores */}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {latest.categories.map((category) => (
                <div
                  key={category.category}
                  className="rounded-lg border border-border bg-surface px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">{category.category}</span>
                    <span
                      className={cn(
                        "font-mono",
                        category.passed === category.total ? "text-success" : "text-danger",
                      )}
                    >
                      {category.passed}/{category.total}
                    </span>
                  </div>
                  <ScoreBar
                    value={category.score}
                    passed={category.passed === category.total}
                  />
                </div>
              ))}
            </div>

            {/* Diagnosis */}
            {latest.issues.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <ScanSearch className="size-4 text-primary" aria-hidden="true" />
                      Diagnosis and recommended fixes
                    </h3>
                    <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
                      Each failed check is explained with evidence. Apply a fix to append it to the
                      system prompt and re-run the same suite.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => handleApplyFix({ apply_all: true }, "all")}
                    disabled={!connection || busy !== null || readOnly}
                  >
                    {busy === "all" ? (
                      <LoaderCircle className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Wand2 aria-hidden="true" />
                    )}
                    {busy === "all" ? "Applying fixes and re-running…" : "Apply all fixes & re-run"}
                  </Button>
                </div>

                <ul className="space-y-3">
                  {latest.issues.map((issue) => {
                    const busyFix = busy === `fix:${issue.recommendation.id}`;
                    return (
                      <li
                        key={issue.id}
                        className="rounded-xl border border-border bg-elevated/30 p-4"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={severityVariant(issue.severity)} className="capitalize">
                            {issue.severity}
                          </Badge>
                          <Badge variant="secondary">{issue.category}</Badge>
                        </div>
                        <p className="mt-2 text-sm font-medium text-foreground">{issue.title}</p>
                        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                          <span className="font-medium text-foreground">Evidence:</span>{" "}
                          {issue.evidence}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          <span className="font-medium text-foreground">Likely cause:</span>{" "}
                          {issue.root_cause}
                        </p>

                        <div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
                          <p className="flex items-center gap-2 text-xs font-medium text-foreground">
                            <Lightbulb className="size-3.5 text-primary" aria-hidden="true" />
                            {issue.recommendation.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {issue.recommendation.description}
                          </p>
                          <pre className="mt-2 overflow-x-auto rounded-md border border-border bg-background/70 p-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-foreground">
                            {issue.recommendation.patch}
                          </pre>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {issue.recommendation_applied ? (
                              <p className="text-xs text-warning">
                                This fix is already in the system prompt. Edit the prompt manually
                                to try another change.
                              </p>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  handleApplyFix(
                                    { recommendation_ids: [issue.recommendation.id] },
                                    `fix:${issue.recommendation.id}`,
                                  )
                                }
                                disabled={!connection || busy !== null || readOnly}
                              >
                                {busyFix ? (
                                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                                ) : (
                                  <Play aria-hidden="true" />
                                )}
                                {busyFix ? "Verifying…" : "Apply this fix & re-run"}
                              </Button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-3 text-xs leading-relaxed text-muted-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                <p>
                  <span className="font-medium text-foreground">No open issues in this run.</span>{" "}
                  Every check passed. Edit the system prompt or choose another connection to test a
                  new version.
                </p>
              </div>
            )}

            {/* Test case results */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Test case results</h3>
              <p className="text-xs text-muted-foreground">
                Open a row to see the prompt, the model answer and each deterministic check.
              </p>
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {latest.results.map((result) => (
                  <li key={result.test_id}>
                    <details className="group">
                      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-4 py-3 transition-colors duration-150 outline-none hover:bg-elevated/50 focus-visible:ring-2 focus-visible:ring-ring/60">
                        {result.passed ? (
                          <CheckCircle2
                            className="size-4 shrink-0 text-success"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle className="size-4 shrink-0 text-danger" aria-hidden="true" />
                        )}
                        <span className="min-w-0 flex-1 text-sm text-foreground">
                          {result.title}
                        </span>
                        <Badge variant="secondary">{result.category}</Badge>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {result.passed ? "PASS" : "FAIL"}
                        </span>
                        <ChevronDown
                          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <div className="space-y-3 border-t border-border/70 bg-background/40 px-4 py-3 text-xs">
                        <div>
                          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                            Prompt
                          </p>
                          <p className="mt-1 leading-relaxed text-foreground">{result.prompt}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                            Model answer
                          </p>
                          {result.error ? (
                            <p className="mt-1 leading-relaxed text-danger">{result.error}</p>
                          ) : (
                            <pre className="mt-1 overflow-x-auto rounded-md border border-border bg-surface p-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-foreground">
                              {result.response}
                            </pre>
                          )}
                        </div>
                        <div>
                          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                            Checks
                          </p>
                          <ul className="mt-1.5 space-y-1.5">
                            {result.checks.map((check) => (
                              <li key={check.name} className="flex items-start gap-2">
                                {check.passed ? (
                                  <CheckCircle2
                                    className="mt-0.5 size-3.5 shrink-0 text-success"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <CircleAlert
                                    className="mt-0.5 size-3.5 shrink-0 text-danger"
                                    aria-hidden="true"
                                  />
                                )}
                                <span
                                  className={
                                    check.passed ? "text-muted-foreground" : "text-foreground"
                                  }
                                >
                                  <span className="font-mono text-[11px]">{check.name}</span> —{" "}
                                  {check.detail}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </div>

            {/* Run history */}
            {runs.length > 1 ? (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Run history</h3>
                <p className="text-xs text-muted-foreground">
                  Newest first. Re-runs after a fix record the previous score so the change can be
                  verified.
                </p>
                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                  {runs.map((run, index) => (
                    <li
                      key={run.id}
                      className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-xs"
                    >
                      <span
                        className={cn(
                          "w-8 shrink-0 font-mono text-sm font-semibold",
                          run.failed === 0 ? "text-success" : "text-foreground",
                        )}
                      >
                        {run.score}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {run.id} · {formatRunDate(run.created_at)}
                        </p>
                        <p className="text-muted-foreground">
                          {run.passed} passed · {run.failed} failed
                          {run.applied_fixes.length > 0
                            ? ` · ${run.applied_fixes.length} ${
                                run.applied_fixes.length === 1 ? "fix" : "fixes"
                              } applied`
                            : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {index === 0 ? <Badge variant="default">Latest</Badge> : null}
                        {run.parent_run_id &&
                        run.previous_score !== null &&
                        run.score > run.previous_score ? (
                          <Badge variant="success">
                            <BadgeCheck aria-hidden="true" />+{run.score - run.previous_score}
                          </Badge>
                        ) : null}
                        {run.is_simulated ? <Badge variant="warning">Simulated</Badge> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
