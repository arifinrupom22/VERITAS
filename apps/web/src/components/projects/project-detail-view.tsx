"use client";

import { Archive, ArrowLeft, CalendarDays, Info, Pencil, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { NoticeBanner } from "@/components/app/notice-banner";
import { ProjectConnectionBadge } from "@/components/connections/connection-badges";
import { EvaluationPanel } from "@/components/evaluations/evaluation-panel";
import { useConnections } from "@/components/connections/connections-provider";
import {
  EnvironmentBadge,
  ProjectStatusBadge,
  SampleBadge,
} from "@/components/projects/project-badges";
import { ProjectForm } from "@/components/projects/project-form";
import { useProjects } from "@/components/projects/projects-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatProjectDate } from "@/lib/projects/format";
import type { ProjectInput } from "@/lib/projects/types";
import { toProjectFormValues } from "@/lib/projects/validation";

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading project">
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-96 w-full rounded-xl lg:col-span-2" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  );
}

/**
 * Project details view. Edit mode starts from `?edit=1` and is then controlled
 * by local state, so the address bar never needs to be rewritten.
 */
export function ProjectDetailView({ id }: { id: string }) {
  const {
    status,
    error,
    reload,
    getProject,
    updateProject,
    archiveProject,
    restoreProject,
    setProjectConnection,
    deleteProject,
  } = useProjects();
  const { connections, status: connectionsStatus } = useConnections();
  const router = useRouter();
  const searchParams = useSearchParams();
  const justCreated = searchParams.get("created") === "1";
  const wantsEdit = searchParams.get("edit") === "1";

  const [isEditing, setIsEditing] = useState(wantsEdit);
  const [notice, setNotice] = useState<string | null>(
    justCreated ? "Project created. It is stored on the VERITAS API server." : null,
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (status === "loading") return <DetailSkeleton />;

  if (status === "error") {
    return (
      <ErrorState
        title="Project could not be loaded"
        description={error ?? "The project store could not be read."}
        action={
          <Button type="button" onClick={reload}>
            Try again
          </Button>
        }
      />
    );
  }

  const project = getProject(id);

  if (!project) {
    return (
      <EmptyState
        icon={Info}
        title="Project not found"
        description="This project does not exist on the VERITAS API server. It may have been deleted."
        action={
          <Button asChild>
            <Link href="/projects">Back to projects</Link>
          </Button>
        }
      />
    );
  }

  async function handleSave(input: ProjectInput) {
    setActionError(null);
    await updateProject(id, input);
    setIsEditing(false);
    setNotice("Changes saved.");
  }

  async function handleArchive() {
    if (!project) return;
    setIsArchiving(true);
    setActionError(null);
    setNotice(null);
    try {
      if (project.status === "archived") {
        await restoreProject(project.id);
        setNotice("Project restored. It is active again.");
      } else {
        await archiveProject(project.id);
        setNotice("Project archived. You can restore it at any time.");
      }
    } catch (cause) {
      setActionError(
        cause instanceof Error && cause.message
          ? cause.message
          : "The project could not be updated. Try again.",
      );
    } finally {
      setIsArchiving(false);
    }
  }

  const selectedConnection = connections.find(
    (connection) => connection.id === project.connectionId,
  );

  async function handleConnectionChange(connectionId: string) {
    if (!project) return;
    setIsLinking(true);
    setActionError(null);
    setNotice(null);
    try {
      await setProjectConnection(project.id, connectionId || null);
      setNotice(
        connectionId
          ? "Connection linked to this project."
          : "Connection removed from this project.",
      );
    } catch (cause) {
      setActionError(
        cause instanceof Error && cause.message
          ? cause.message
          : "The connection selection could not be saved. Try again.",
      );
    } finally {
      setIsLinking(false);
    }
  }

  async function handleDelete() {
    if (!project) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      await deleteProject(project.id);
      router.push("/projects?notice=deleted");
    } catch (cause) {
      setActionError(
        cause instanceof Error && cause.message
          ? cause.message
          : "The project could not be deleted. Try again.",
      );
      setDeleteOpen(false);
      setIsDeleting(false);
    }
  }

  const archived = project.status === "archived";

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 rounded text-sm text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All projects
        </Link>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <ProjectStatusBadge project={project} />
              <EnvironmentBadge environment={project.environment} />
              {project.isSample ? <SampleBadge /> : null}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
              {project.name}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {project.description}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {isEditing ? null : (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setActionError(null);
                  setNotice(null);
                  setIsEditing(true);
                }}
              >
                <Pencil />
                Edit project
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              onClick={handleArchive}
              disabled={isArchiving || isDeleting || isEditing}
            >
              {archived ? (
                <>
                  <RotateCcw />
                  {isArchiving ? "Restoring…" : "Restore project"}
                </>
              ) : (
                <>
                  <Archive />
                  {isArchiving ? "Archiving…" : "Archive project"}
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDeleteOpen(true)}
              disabled={isArchiving || isDeleting || isEditing}
              className="text-danger hover:bg-danger/10 hover:text-danger"
            >
              <Trash2 />
              Delete project
            </Button>
          </div>
        </div>
      </div>

      {notice ? (
        <NoticeBanner tone="success" title="Done" onDismiss={() => setNotice(null)}>
          <p role="status">{notice}</p>
        </NoticeBanner>
      ) : null}

      {actionError ? (
        <NoticeBanner tone="error" title="Action failed" onDismiss={() => setActionError(null)}>
          <p>{actionError}</p>
        </NoticeBanner>
      ) : null}

      {archived && !isEditing ? (
        <NoticeBanner tone="info" title="This project is archived">
          Archived projects stay on the server and are hidden from the project switcher. Restore it
          to make it active and run evaluations.
        </NoticeBanner>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          {isEditing ? (
            <>
              <CardHeader>
                <CardTitle>Edit project</CardTitle>
                <CardDescription>
                  Update the project details. The created date and project ID do not change.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ProjectForm
                  mode="edit"
                  initialValues={toProjectFormValues({
                    name: project.name,
                    description: project.description,
                    appType: project.appType,
                    environment: project.environment,
                  })}
                  onSubmit={handleSave}
                  onCancel={() => {
                    setActionError(null);
                    setIsEditing(false);
                  }}
                />
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader>
                <CardTitle>Project details</CardTitle>
                <CardDescription>The basic information for this AI application.</CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-5 sm:grid-cols-2">
                  <DetailRow label="Project name">{project.name}</DetailRow>
                  <DetailRow label="AI application type">{project.appType}</DetailRow>
                  <DetailRow label="Environment">
                    <EnvironmentBadge environment={project.environment} />
                  </DetailRow>
                  <DetailRow label="Connection status">
                    <ProjectConnectionBadge
                      connection={selectedConnection}
                      selectedId={project.connectionId}
                    />
                  </DetailRow>
                  <DetailRow label="Created date">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      {formatProjectDate(project.createdAt)}
                    </span>
                  </DetailRow>
                  <DetailRow label="Last updated">{formatProjectDate(project.updatedAt)}</DetailRow>
                  {archived && project.archivedAt ? (
                    <DetailRow label="Archived date">
                      {formatProjectDate(project.archivedAt)}
                    </DetailRow>
                  ) : null}
                  <DetailRow label="Project ID">
                    <span className="font-mono text-xs text-muted-foreground">{project.id}</span>
                  </DetailRow>
                  <div className="sm:col-span-2">
                    <DetailRow label="Description">
                      <span className="leading-relaxed">{project.description}</span>
                    </DetailRow>
                  </div>
                </dl>
              </CardContent>
            </>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Connection</CardTitle>
              <CardDescription>The provider connection for this project.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
              <div className="flex flex-wrap items-center gap-2">
                <span>Status:</span>
                <ProjectConnectionBadge
                  connection={selectedConnection}
                  selectedId={project.connectionId}
                />
              </div>

              {selectedConnection ? (
                <p>
                  Linked to{" "}
                  <Link
                    href={`/connections/${selectedConnection.id}`}
                    className="rounded font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {selectedConnection.name}
                  </Link>{" "}
                  ({selectedConnection.provider_label}).
                </p>
              ) : project.connectionId ? (
                <p>
                  The selected connection no longer exists on the server. Choose another connection
                  or create a new one.
                </p>
              ) : (
                <p>No connection is selected. Choose one below to link it to this project.</p>
              )}

              <div className="space-y-1.5">
                <label htmlFor="project-connection" className="text-xs text-muted-foreground">
                  Selected connection
                </label>
                <Select
                  id="project-connection"
                  value={selectedConnection ? selectedConnection.id : ""}
                  onChange={(event) => handleConnectionChange(event.target.value)}
                  disabled={isLinking || connectionsStatus !== "ready" || isEditing || archived}
                >
                  <option value="">
                    {project.connectionId && !selectedConnection
                      ? "Connection missing"
                      : "Not connected"}
                  </option>
                  {connections.map((connection) => (
                    <option key={connection.id} value={connection.id}>
                      {connection.name} ({connection.provider_label})
                    </option>
                  ))}
                </Select>
                {connectionsStatus === "error" ? (
                  <p className="text-xs text-danger">
                    Connections could not be loaded from the API server.
                  </p>
                ) : connectionsStatus === "loading" ? (
                  <p className="text-xs">Loading connections…</p>
                ) : isLinking ? (
                  <p className="text-xs">Saving connection…</p>
                ) : null}
              </div>

              <p className="text-xs">
                <Link
                  href="/connections"
                  className="rounded font-medium text-primary underline-offset-4 hover:underline"
                >
                  Manage connections
                </Link>
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>How the loop works</CardTitle>
              <CardDescription>From a failing check to a proven fix.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
              <ol className="list-decimal space-y-2 pl-4 text-xs">
                <li>Run the Core Suite against the linked connection.</li>
                <li>Read the evidence and likely cause for each failed check.</li>
                <li>Apply a recommended fix to the system prompt and re-run.</li>
                <li>Compare the scores: a gain on the same suite is verified.</li>
              </ol>
              <p className="text-xs">
                <Link
                  href="/dashboard"
                  className="rounded font-medium text-primary underline-offset-4 hover:underline"
                >
                  Open dashboard
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <EvaluationPanel key={project.id} project={project} connection={selectedConnection} />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this project?"
        description={`"${project.name}" will be removed from the VERITAS workspace, including its link to a connection. Recorded runs stay in the run history. This cannot be undone.`}
        confirmLabel="Delete project"
        pendingLabel="Deleting…"
        isPending={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => {
          if (!isDeleting) setDeleteOpen(false);
        }}
      />
    </div>
  );
}
