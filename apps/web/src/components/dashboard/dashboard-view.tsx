"use client";

import {
  Archive,
  ArrowRight,
  CircleCheckBig,
  Clock3,
  FolderKanban,
  FlaskConical,
  Gauge,
  Plus,
  Timer,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { NoticeBanner } from "@/components/app/notice-banner";
import {
  CategoryPerformanceChart,
  PassFailChart,
  QualityTrendChart,
} from "@/components/charts/dashboard-charts";
import { useProjects } from "@/components/projects/projects-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { EvaluationApiError, getSummary } from "@/lib/evaluations/api-client";
import type { EvaluationSummary } from "@/lib/evaluations/types";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatRunDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return dateFormatter.format(date);
}

type StatCard = {
  label: string;
  value: string;
  helper: string;
  icon: LucideIcon;
  badge: string;
};

function formatResponseTime(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-36 w-full rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-96 w-full rounded-xl lg:col-span-2" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
      <Skeleton className="h-80 w-full rounded-xl" />
    </div>
  );
}

/** Dashboard: all evaluation metrics come from recorded runs on the API server. */
export function DashboardView() {
  const {
    projects,
    status: projectsStatus,
    error: projectsError,
    reload: reloadProjects,
  } = useProjects();
  const [summary, setSummary] = useState<EvaluationSummary | null>(null);
  const [summaryStatus, setSummaryStatus] = useState<"loading" | "ready" | "error">("loading");
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getSummary()
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setSummaryStatus("ready");
        setSummaryError(null);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setSummaryError(
          cause instanceof EvaluationApiError
            ? cause.message
            : "Evaluation metrics could not be loaded from the VERITAS API.",
        );
        setSummaryStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  if (projectsStatus === "loading" || summaryStatus === "loading" || !summary) {
    if (summaryStatus === "error" || projectsStatus === "error") {
      const message =
        summaryStatus === "error"
          ? (summaryError ?? "Evaluation metrics could not be loaded.")
          : (projectsError ?? "Projects could not be loaded.");
      return (
        <ErrorState
          title="Dashboard could not be loaded"
          description={message}
          action={
            <Button
              type="button"
              onClick={() => {
                if (summaryStatus === "error") {
                  setSummaryStatus("loading");
                  setSummaryError(null);
                  setReloadToken((token) => token + 1);
                }
                if (projectsStatus === "error") reloadProjects();
              }}
            >
              Try again
            </Button>
          }
        />
      );
    }
    return <DashboardSkeleton />;
  }

  const activeProjects = projects.filter((project) => project.status === "active").length;
  const archivedProjects = projects.length - activeProjects;
  const passedChecks = summary.total_checks - summary.failed_checks;
  const hasRuns = summary.total_runs > 0;

  const stats: StatCard[] = [
    {
      label: "Total Projects",
      value: String(projects.length),
      helper: `${activeProjects} active · ${archivedProjects} archived`,
      icon: FolderKanban,
      badge: "Stored on API",
    },
    {
      label: "Total Test Runs",
      value: summary.total_runs.toLocaleString("en-US"),
      helper: "Recorded evaluation runs across all projects.",
      icon: FlaskConical,
      badge: "Live",
    },
    {
      label: "Average Quality Score",
      value: hasRuns ? `${summary.average_score} / 100` : "—",
      helper: hasRuns
        ? "Mean score across recorded runs."
        : "Run the Core Suite to record a score.",
      icon: Gauge,
      badge: "Live",
    },
    {
      label: "Pass Rate",
      value: hasRuns ? `${summary.pass_rate}%` : "—",
      helper: hasRuns
        ? `${passedChecks} of ${summary.total_checks} checks passed.`
        : "No checks recorded yet.",
      icon: CircleCheckBig,
      badge: "Live",
    },
    {
      label: "Failed Checks",
      value: summary.failed_checks.toLocaleString("en-US"),
      helper: "Failed checks in recorded runs. Open issues use each project's latest run.",
      icon: TriangleAlert,
      badge: "Live",
    },
    {
      label: "Average Response Time",
      value:
        summary.average_latency_ms !== null ? formatResponseTime(summary.average_latency_ms) : "—",
      helper:
        summary.average_latency_ms !== null
          ? "Mean provider response time for live connections."
          : "No live provider runs yet. Simulated runs do not report timing.",
      icon: Timer,
      badge: "Live",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">
            Phase 04 · Workspace
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Dashboard</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Every evaluation metric on this page comes from recorded runs on the VERITAS API server.
            Open a project to run the Core Suite, read the diagnosis and verify a fix.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/projects/new">
              <Plus />
              New project
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/projects">
              View projects
              <ArrowRight />
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/projects?view=archived">
              <Archive />
              Archived
            </Link>
          </Button>
        </div>
      </div>

      {!hasRuns ? (
        <NoticeBanner tone="info" title="No evaluation runs yet">
          Open a project, link a connection and run the VERITAS Core Suite. The mock connection runs
          a simulated sandbox model without an API key, so you can try the test, diagnose, fix and
          verify loop right away.{" "}
          <Link
            href="/projects/prj_sample_support"
            className="rounded font-medium text-primary underline-offset-4 hover:underline"
          >
            Open Support Assistant
          </Link>
        </NoticeBanner>
      ) : null}

      <section aria-label="Workspace metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/15">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <Badge variant="default">{stat.badge}</Badge>
              </div>
              <p className="pt-4 text-sm text-muted-foreground">{stat.label}</p>
              <p className="pt-1 text-2xl font-semibold tracking-tight text-foreground">
                {stat.value}
              </p>
              <p className="pt-1 text-xs leading-relaxed text-muted-foreground">{stat.helper}</p>
            </Card>
          );
        })}
      </section>

      {hasRuns ? (
        <section aria-label="Evaluation charts" className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="space-y-1">
                <CardTitle>Quality trend</CardTitle>
                <CardDescription>
                  Score of each recorded run (latest 10), oldest to newest.{" "}
                  {summary.trend.length < 2
                    ? "Run again to see a trend line."
                    : "A line that rises after a fix is a verified improvement."}
                </CardDescription>
              </div>
              <Badge variant="default">Recorded runs</Badge>
            </CardHeader>
            <CardContent>
              <QualityTrendChart data={summary.trend} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="space-y-1">
                <CardTitle>Pass / fail</CardTitle>
                <CardDescription>All checks across recorded runs.</CardDescription>
              </div>
              <Badge variant="default">Recorded runs</Badge>
            </CardHeader>
            <CardContent>
              <PassFailChart passed={passedChecks} failed={summary.failed_checks} />
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="space-y-1">
                <CardTitle>Category performance</CardTitle>
                <CardDescription>Average score per evaluation category.</CardDescription>
              </div>
              <Badge variant="default">Recorded runs</Badge>
            </CardHeader>
            <CardContent>
              <CategoryPerformanceChart data={summary.categories} />
            </CardContent>
          </Card>
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <CardTitle>Recent test runs</CardTitle>
              <CardDescription>Latest recorded runs across your projects.</CardDescription>
            </div>
            <Badge variant="default">Live</Badge>
          </CardHeader>
          <CardContent>
            {summary.recent_runs.length === 0 ? (
              <EmptyState
                icon={FlaskConical}
                title="No test runs yet"
                description="Open a project, link a connection and run the Core Suite. Runs will appear here."
                action={
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/projects">Open projects</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {summary.recent_runs.map((run) => (
                  <li
                    key={run.id}
                    className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <Link
                        href={`/projects/${run.project_id}`}
                        className="block truncate rounded text-sm font-medium text-foreground underline-offset-4 transition-colors duration-150 hover:text-primary hover:underline"
                      >
                        {run.project_name}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">{run.suite_name}</p>
                      <p className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                        <Clock3 className="size-3" aria-hidden="true" />
                        {run.id} · {formatRunDate(run.created_at)}
                        {run.is_simulated ? (
                          <Badge variant="warning" className="ml-1">
                            Simulated
                          </Badge>
                        ) : null}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Badge variant={run.status === "passed" ? "success" : "danger"}>
                        {run.status === "passed" ? "Passed" : "Failed"}
                      </Badge>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{run.score}</span> / 100
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {run.passed} pass · {run.failed} fail
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <CardTitle>Open issues</CardTitle>
              <CardDescription>
                Diagnosed failures from the latest run of each project. A verified fix clears them.
              </CardDescription>
            </div>
            <Badge variant="default">Live</Badge>
          </CardHeader>
          <CardContent>
            {summary.open_issues.length === 0 ? (
              <EmptyState
                icon={TriangleAlert}
                title="No open issues"
                description="Failed checks on the latest run of each project appear here with a severity."
              />
            ) : (
              <ul className="divide-y divide-border">
                {summary.open_issues.map((issue) => (
                  <li
                    key={issue.id}
                    className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <Link
                        href={`/projects/${issue.project_id}`}
                        className="block rounded text-sm leading-snug font-medium text-foreground underline-offset-4 transition-colors duration-150 hover:text-primary hover:underline"
                      >
                        {issue.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {issue.project_name} · {issue.category}
                      </p>
                      <p className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                        <Clock3 className="size-3" aria-hidden="true" />
                        {formatRunDate(issue.opened)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        issue.severity === "high"
                          ? "danger"
                          : issue.severity === "medium"
                            ? "warning"
                            : "secondary"
                      }
                      className="shrink-0 capitalize"
                    >
                      {issue.severity}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
