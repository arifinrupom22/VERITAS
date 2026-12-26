"use client";

import { FlaskConical, LoaderCircle, Plug, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { NoticeBanner } from "@/components/app/notice-banner";
import { ConnectionStatusBadge } from "@/components/connections/connection-badges";
import { useConnections } from "@/components/connections/connections-provider";
import { useDeleteConnection } from "@/components/connections/use-delete-connection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConnectionApiError } from "@/lib/connections/api-client";
import { formatConnectionDate } from "@/lib/connections/status";
import type { Connection } from "@/lib/connections/types";

function errorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof ConnectionApiError) return cause.message;
  if (cause instanceof Error && cause.message) return cause.message;
  return fallback;
}

function ConnectionsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading connections">
      <div className="space-y-2">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <Skeleton className="h-16 w-full rounded-xl" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-56 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function ConnectionsView() {
  const { connections, status, error, reload, testConnection } = useConnections();
  const deleteAndClearProjects = useDeleteConnection();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(
    searchParams.get("notice") === "deleted" ? "Connection deleted." : null,
  );
  const [deleteTarget, setDeleteTarget] = useState<Connection | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return connections;
    return connections.filter((connection) =>
      `${connection.name} ${connection.provider_label} ${connection.endpoint}`
        .toLowerCase()
        .includes(needle),
    );
  }, [connections, query]);

  async function handleTest(connection: Connection) {
    setBusyId(connection.id);
    setActionError(null);
    setLocalNotice(null);
    try {
      const result = await testConnection(connection.id);
      setLocalNotice(
        result.ok
          ? `"${connection.name}" answered successfully.`
          : `"${connection.name}" failed the test: ${result.message}`,
      );
    } catch (cause) {
      setActionError(errorMessage(cause, "The connection test could not be started."));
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
      const cleared = await deleteAndClearProjects(deleteTarget.id);
      setDeleteTarget(null);
      setLocalNotice(
        cleared > 0
          ? `"${name}" was deleted. ${cleared} ${cleared === 1 ? "project" : "projects"} lost the selection.`
          : `"${name}" was deleted.`,
      );
    } catch (cause) {
      setDeleteTarget(null);
      setActionError(errorMessage(cause, "The connection could not be deleted. Try again."));
    } finally {
      setIsDeleting(false);
    }
  }

  if (status === "loading") return <ConnectionsSkeleton />;

  if (status === "error") {
    return (
      <ErrorState
        title="Connections could not be loaded"
        description={error ?? "The VERITAS API did not answer. Check that the API server is running."}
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
          <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">
            Phase 04 · Connections
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Connections</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Save the provider endpoints and credentials that your projects use. Secrets are stored
            encrypted on the VERITAS API server and are never sent back to the browser.
          </p>
        </div>
        <Button asChild>
          <Link href="/connections/new">
            <Plus />
            New connection
          </Link>
        </Button>
      </div>

      {localNotice ? (
        <NoticeBanner tone="success" title="Done" onDismiss={() => setLocalNotice(null)}>
          <p role="status">{localNotice}</p>
        </NoticeBanner>
      ) : null}

      {actionError ? (
        <NoticeBanner tone="error" title="Action failed" onDismiss={() => setActionError(null)}>
          <p>{actionError}</p>
        </NoticeBanner>
      ) : null}

      {connections.length === 0 ? (
        <EmptyState
          icon={Plug}
          title="No connections yet"
          description="Add a connection to test a provider. You can start with the mock adapter to try the flow without real credentials."
          action={
            <Button asChild>
              <Link href="/connections/new">
                <Plus />
                New connection
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <Card className="p-4">
            <div className="relative max-w-md">
              <label htmlFor="connections-search" className="sr-only">
                Search connections
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="connections-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, provider or endpoint"
                className="h-10 w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-sm text-foreground transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/25"
              />
            </div>
            <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
              Showing {filtered.length} of {connections.length}{" "}
              {connections.length === 1 ? "connection" : "connections"}
            </p>
          </Card>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No matching connections"
              description="No connection matches your search. Clear the search to see every connection."
              action={
                <Button type="button" variant="secondary" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((connection) => {
                const isBusy = busyId === connection.id;
                return (
                  <li key={connection.id} className="h-full">
                    <Card className="h-full">
                      <CardContent className="flex h-full flex-col gap-4 p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <Link
                              href={`/connections/${connection.id}`}
                              className="rounded text-base font-semibold tracking-tight text-foreground underline-offset-4 transition-colors duration-150 hover:text-primary hover:underline"
                            >
                              {connection.name}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {connection.provider_label}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                            {connection.uses_mock_adapter ? (
                              <Badge variant="warning">
                                <FlaskConical aria-hidden="true" />
                                Mock adapter
                              </Badge>
                            ) : null}
                            <ConnectionStatusBadge connection={connection} />
                          </div>
                        </div>

                        <p className="line-clamp-2 font-mono text-xs break-all text-muted-foreground">
                          {connection.endpoint}
                        </p>

                        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                          <div>
                            <dt className="text-muted-foreground">Auth</dt>
                            <dd className="mt-0.5 text-foreground">{connection.auth_type}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Method</dt>
                            <dd className="mt-0.5 font-mono text-foreground">
                              {connection.http_method}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Last tested</dt>
                            <dd className="mt-0.5 text-foreground">
                              {connection.last_test
                                ? formatConnectionDate(connection.last_test.tested_at)
                                : "Never"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Updated</dt>
                            <dd className="mt-0.5 text-foreground">
                              {formatConnectionDate(connection.updated_at)}
                            </dd>
                          </div>
                        </dl>

                        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
                          <Button asChild variant="secondary" size="sm">
                            <Link href={`/connections/${connection.id}`}>View details</Link>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleTest(connection)}
                            disabled={isBusy || isDeleting}
                            aria-label={`Test ${connection.name}`}
                          >
                            {isBusy ? (
                              <LoaderCircle className="animate-spin" aria-hidden="true" />
                            ) : (
                              <Plug />
                            )}
                            {isBusy ? "Testing…" : "Test"}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(connection)}
                            disabled={isBusy || isDeleting}
                            aria-label={`Delete ${connection.name}`}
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
        </>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this connection?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" will be removed from the server. Projects that use it lose the selection. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete connection"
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
