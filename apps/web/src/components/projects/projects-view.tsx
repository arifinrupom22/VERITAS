"use client";

import { Archive, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { NoticeBanner } from "@/components/app/notice-banner";
import { ProjectConnectionBadge } from "@/components/connections/connection-badges";
import { useConnections } from "@/components/connections/connections-provider";
import {
  EnvironmentBadge,
  ProjectStatusBadge,
  SampleBadge,
} from "@/components/projects/project-badges";
import { useProjects } from "@/components/projects/projects-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatProjectDate } from "@/lib/projects/format";
import { APP_TYPES, ENVIRONMENTS, type Project } from "@/lib/projects/types";

type StatusFilter = "all" | "active" | "archived";

function parseStatusFilter(value: string | null): StatusFilter {
  return value === "active" || value === "archived" ? value : "all";
}

function ProjectsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading projects">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-full rounded-lg" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-60 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/**
 * Projects list. Search text and the status filter are initialized from the URL
 * (`?q=`, `?view=`) and kept locally after that. The "deleted" notice comes from
 * the URL and is dismissed locally.
 */
export function ProjectsView() {
  const { projects, status, error, reload, archiveProject, restoreProject, deleteProject } =
    useProjects();
  const { connections } = useConnections();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlQuery = searchParams.get("q") ?? "";
  const urlView = parseStatusFilter(searchParams.get("view"));
  const urlNotice = searchParams.get("notice");

  const [query, setQuery] = useState(urlQuery);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(urlView);
  const [environmentFilter, setEnvironmentFilter] = useState("");
  const [appTypeFilter, setAppTypeFilter] = useState("");
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const notice =
    localNotice ?? (urlNotice === "deleted" && !noticeDismissed ? "Project deleted." : null);

  const [urlFilters, setUrlFilters] = useState({ q: urlQuery, view: urlView });
  if (urlFilters.q !== urlQuery || urlFilters.view !== urlView) {
    // React's documented "adjust state when props change" pattern, used here
    // because the top bar search and dashboard links navigate to a new URL.
    setUrlFilters({ q: urlQuery, view: urlView });
    setQuery(urlQuery);
    setStatusFilter(urlView);
  }

  function dismissNotice() {
    setLocalNotice(null);
    setNoticeDismissed(true);
    if (urlNotice) router.replace(pathname, { scroll: false });
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return projects.filter((project) => {
      if (statusFilter !== "all" && project.status !== statusFilter) return false;
      if (environmentFilter && project.environment !== environmentFilter) return false;
      if (appTypeFilter && project.appType !== appTypeFilter) return false;
      if (needle) {
        const haystack =
          `${project.name} ${project.description} ${project.appType} ${project.environment}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [projects, query, statusFilter, environmentFilter, appTypeFilter]);

  const hasFilters =
    query.trim() !== "" ||
    statusFilter !== "all" ||
    environmentFilter !== "" ||
    appTypeFilter !== "";

  function clearFilters() {
    setQuery("");
    setStatusFilter("all");
    setEnvironmentFilter("");
    setAppTypeFilter("");
    router.replace(pathname, { scroll: false });
  }

  async function handleArchive(project: Project) {
    setBusyId(project.id);
    setActionError(null);
    setLocalNotice(null);
    setNoticeDismissed(true);
    try {
      if (project.status === "archived") {
        await restoreProject(project.id);
        setLocalNotice(`"${project.name}" was restored.`);
      } else {
        await archiveProject(project.id);
        setLocalNotice(`"${project.name}" was archived. You can restore it at any time.`);
      }
    } catch (cause) {
      setActionError(
        cause instanceof Error && cause.message
          ? cause.message
          : "The project could not be updated. Try again.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      const name = deleteTarget.name;
      await deleteProject(deleteTarget.id);
      setDeleteTarget(null);
      setNoticeDismissed(true);
      setLocalNotice(`"${name}" was deleted.`);
    } catch (cause) {
      setActionError(
        cause instanceof Error && cause.message
          ? cause.message
          : "The project could not be deleted. Try again.",
      );
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  }

  if (status === "loading") return <ProjectsSkeleton />;

  if (status === "error") {
    return (
      <ErrorState
        title="Projects could not be loaded"
        description={error ?? "The project store could not be read."}
        action={
          <Button type="button" onClick={reload}>
            Try again
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">Projects</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Projects</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Create and manage the AI applications you want to evaluate. Projects are stored on the
            VERITAS API server.
          </p>
        </div>
        <Button asChild>
          <Link href="/projects/new">
            <Plus />
            New project
          </Link>
        </Button>
      </div>

      {notice ? (
        <NoticeBanner tone="success" title="Done" onDismiss={dismissNotice}>
          <p role="status">{notice}</p>
        </NoticeBanner>
      ) : null}

      {actionError ? (
        <NoticeBanner tone="error" title="Action failed" onDismiss={() => setActionError(null)}>
          <p>{actionError}</p>
        </NoticeBanner>
      ) : null}

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative md:col-span-2 xl:col-span-1">
            <label htmlFor="projects-search" className="sr-only">
              Search projects
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="projects-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name or description"
              className="h-10 w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-sm text-foreground transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/25"
            />
          </div>

          <div>
            <label htmlFor="filter-status" className="sr-only">
              Filter by status
            </label>
            <Select
              id="filter-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </Select>
          </div>

          <div>
            <label htmlFor="filter-environment" className="sr-only">
              Filter by environment
            </label>
            <Select
              id="filter-environment"
              value={environmentFilter}
              onChange={(event) => setEnvironmentFilter(event.target.value)}
            >
              <option value="">All environments</option>
              {ENVIRONMENTS.map((environment) => (
                <option key={environment} value={environment}>
                  {environment}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="filter-app-type" className="sr-only">
              Filter by AI application type
            </label>
            <Select
              id="filter-app-type"
              value={appTypeFilter}
              onChange={(event) => setAppTypeFilter(event.target.value)}
            >
              <option value="">All application types</option>
              {APP_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <p aria-live="polite">
            Showing {filtered.length} of {projects.length}{" "}
            {projects.length === 1 ? "project" : "projects"}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded text-primary underline-offset-4 transition-colors duration-150 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              Clear search and filters
            </button>
          ) : null}
        </div>
      </Card>

      {projects.length === 0 ? (
        <EmptyState
          icon={Plus}
          title="No projects yet"
          description="Create your first project to start organizing AI applications for evaluation."
          action={
            <Button asChild>
              <Link href="/projects/new">
                <Plus />
                New project
              </Link>
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching projects"
          description="No project matches the current search and filters. Change them or clear them to see every project."
          action={
            <Button type="button" variant="secondary" onClick={clearFilters}>
              Clear search and filters
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => {
            const isBusy = busyId === project.id;
            return (
              <li key={project.id} className="h-full">
                <Card className="h-full">
                  <CardContent className="flex h-full flex-col gap-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <Link
                          href={`/projects/${project.id}`}
                          className="rounded text-base font-semibold tracking-tight text-foreground underline-offset-4 transition-colors duration-150 hover:text-primary hover:underline"
                        >
                          {project.name}
                        </Link>
                        <p className="font-mono text-[11px] text-muted-foreground">{project.id}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                        {project.isSample ? <SampleBadge /> : null}
                        <ProjectStatusBadge project={project} />
                      </div>
                    </div>

                    <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {project.description}
                    </p>

                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                      <div>
                        <dt className="text-muted-foreground">Application type</dt>
                        <dd className="mt-0.5 text-foreground">{project.appType}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Environment</dt>
                        <dd className="mt-0.5">
                          <EnvironmentBadge environment={project.environment} />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Created</dt>
                        <dd className="mt-0.5 text-foreground">
                          {formatProjectDate(project.createdAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Connection status</dt>
                        <dd className="mt-0.5">
                          <ProjectConnectionBadge
                            connection={connections.find(
                              (connection) => connection.id === project.connectionId,
                            )}
                            selectedId={project.connectionId}
                          />
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
                      <Button asChild variant="secondary" size="sm">
                        <Link href={`/projects/${project.id}`}>View details</Link>
                      </Button>
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/projects/${project.id}?edit=1`}>
                          <Pencil />
                          Edit
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleArchive(project)}
                        disabled={isBusy || isDeleting}
                        aria-label={
                          project.status === "archived"
                            ? `Restore ${project.name}`
                            : `Archive ${project.name}`
                        }
                      >
                        {project.status === "archived" ? (
                          <>
                            <RotateCcw />
                            {isBusy ? "Restoring…" : "Restore"}
                          </>
                        ) : (
                          <>
                            <Archive />
                            {isBusy ? "Archiving…" : "Archive"}
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(project)}
                        disabled={isBusy || isDeleting}
                        aria-label={`Delete ${project.name}`}
                        className="text-danger hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this project?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" will be removed from the VERITAS workspace. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete project"
        pendingLabel="Deleting…"
        isPending={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
