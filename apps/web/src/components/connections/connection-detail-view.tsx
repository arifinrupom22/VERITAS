"use client";

import {
  ArrowLeft,
  CalendarDays,
  Info,
  LoaderCircle,
  Pencil,
  Plug,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { NoticeBanner } from "@/components/app/notice-banner";
import {
  ConnectionStatusBadge,
  ConnectionTestResult,
  MockAdapterBadge,
} from "@/components/connections/connection-badges";
import { ConnectionForm } from "@/components/connections/connection-form";
import { useConnections } from "@/components/connections/connections-provider";
import { useDeleteConnection } from "@/components/connections/use-delete-connection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConnectionApiError } from "@/lib/connections/api-client";
import { AUTH_TYPE_LABELS, type ConnectionPayload } from "@/lib/connections/types";
import { formatConnectionDate } from "@/lib/connections/status";
import { existingHeaderNames, formValuesFromConnection } from "@/lib/connections/validation";

function errorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof ConnectionApiError) return cause.message;
  if (cause instanceof Error && cause.message) return cause.message;
  return fallback;
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading connection">
      <div className="space-y-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-96 w-full rounded-xl lg:col-span-2" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words text-foreground">{children}</dd>
    </div>
  );
}

export function ConnectionDetailView({ id }: { id: string }) {
  const { status, error, reload, getConnection, updateConnection, testConnection } =
    useConnections();
  const deleteAndClearProjects = useDeleteConnection();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isEditing, setIsEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(
    searchParams.get("created") === "1"
      ? "Connection saved. Test it now to check the configuration."
      : null,
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (status === "loading") return <DetailSkeleton />;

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

  const connection = getConnection(id);

  if (!connection) {
    return (
      <EmptyState
        icon={Info}
        title="Connection not found"
        description="This connection does not exist on the VERITAS API server. It may have been deleted."
        action={
          <Button asChild>
            <Link href="/connections">Back to connections</Link>
          </Button>
        }
      />
    );
  }

  async function handleTest() {
    if (!connection) return;
    setIsTesting(true);
    setActionError(null);
    setNotice(null);
    try {
      const result = await testConnection(connection.id);
      setNotice(
        result.ok
          ? "Connection test succeeded."
          : `Connection test failed: ${result.message}`,
      );
    } catch (cause) {
      setActionError(errorMessage(cause, "The connection test could not be started."));
    } finally {
      setIsTesting(false);
    }
  }

  async function handleSave(payload: ConnectionPayload) {
    setActionError(null);
    await updateConnection(id, payload);
    setIsEditing(false);
    setNotice("Changes saved. The status is Untested until you test the connection again.");
  }

  async function handleDelete() {
    if (!connection) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      await deleteAndClearProjects(connection.id);
      router.push("/connections?notice=deleted");
    } catch (cause) {
      setDeleteOpen(false);
      setIsDeleting(false);
      setActionError(errorMessage(cause, "The connection could not be deleted. Try again."));
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/connections"
          className="inline-flex items-center gap-1.5 rounded text-sm text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All connections
        </Link>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <ConnectionStatusBadge connection={connection} />
              {connection.uses_mock_adapter ? <MockAdapterBadge /> : null}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
              {connection.name}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {connection.provider_label}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleTest}
              disabled={isTesting || isDeleting || isEditing}
            >
              {isTesting ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Plug />
              )}
              {isTesting ? "Testing…" : "Test connection"}
            </Button>
            {isEditing ? null : (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setActionError(null);
                  setNotice(null);
                  setIsEditing(true);
                }}
                disabled={isTesting || isDeleting}
              >
                <Pencil />
                Edit connection
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDeleteOpen(true)}
              disabled={isTesting || isDeleting || isEditing}
              className="text-danger hover:bg-danger/10 hover:text-danger"
            >
              <Trash2 />
              Delete connection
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

      <ConnectionTestResult result={connection.last_test} pending={isTesting} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          {isEditing ? (
            <>
              <CardHeader>
                <CardTitle>Edit connection</CardTitle>
                <CardDescription>
                  Leave the API key and stored header values blank to keep them. Saving resets the
                  status to Untested.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ConnectionForm
                  mode="edit"
                  initialValues={formValuesFromConnection(connection)}
                  validationContext={{
                    hasStoredApiKey: connection.has_api_key,
                    storedHeaderNames: existingHeaderNames(connection),
                  }}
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
                <CardTitle>Configuration</CardTitle>
                <CardDescription>
                  The request settings stored on the server. Secret values are hidden.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-5 sm:grid-cols-2">
                  <DetailRow label="Provider">{connection.provider_label}</DetailRow>
                  <DetailRow label="Endpoint">
                    <span className="font-mono text-xs break-all">{connection.endpoint}</span>
                  </DetailRow>
                  <DetailRow label="Authentication type">
                    {AUTH_TYPE_LABELS[connection.auth_type]}
                  </DetailRow>
                  <DetailRow label="HTTP method">
                    <span className="font-mono">{connection.http_method}</span>
                  </DetailRow>
                  {connection.auth_type === "api_key_header" &&
                  connection.api_key_header_name ? (
                    <DetailRow label="API key header name">
                      <span className="font-mono text-xs">{connection.api_key_header_name}</span>
                    </DetailRow>
                  ) : null}
                  {connection.auth_type === "query_param" && connection.api_key_query_param ? (
                    <DetailRow label="API key query parameter">
                      <span className="font-mono text-xs">{connection.api_key_query_param}</span>
                    </DetailRow>
                  ) : null}
                  <DetailRow label="API key">
                    {connection.has_api_key ? (
                      <Badge variant="success">Stored on the server</Badge>
                    ) : (
                      <Badge variant="secondary">Not set</Badge>
                    )}
                  </DetailRow>
                  <DetailRow label="Timeout">{connection.timeout_seconds} seconds</DetailRow>
                  <DetailRow label="Response field path">
                    {connection.response_path ? (
                      <span className="font-mono text-xs">{connection.response_path}</span>
                    ) : (
                      "Any successful response"
                    )}
                  </DetailRow>
                  <DetailRow label="Last updated">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                      {formatConnectionDate(connection.updated_at)}
                    </span>
                  </DetailRow>
                  <DetailRow label="Created">
                    {formatConnectionDate(connection.created_at)}
                  </DetailRow>
                  <div className="sm:col-span-2">
                    <DetailRow label="Connection ID">
                      <span className="font-mono text-xs text-muted-foreground">
                        {connection.id}
                      </span>
                    </DetailRow>
                  </div>
                  <div className="sm:col-span-2">
                    <DetailRow label="Custom headers">
                      {connection.headers.length === 0 ? (
                        "No custom headers."
                      ) : (
                        <ul className="mt-1 flex flex-wrap gap-2">
                          {connection.headers.map((header) => (
                            <li key={header.name}>
                              <Badge variant="outline">
                                <span className="font-mono">{header.name}</span>
                                {header.has_value ? " · value stored" : " · no value"}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      )}
                    </DetailRow>
                  </div>
                  {!connection.uses_mock_adapter && connection.body_template ? (
                    <div className="sm:col-span-2">
                      <DetailRow label="Request body template">
                        <pre className="mt-1 max-h-56 overflow-auto rounded-lg border border-border bg-background/60 p-3 font-mono text-xs whitespace-pre-wrap text-foreground">
                          {connection.body_template}
                        </pre>
                      </DetailRow>
                    </div>
                  ) : null}
                </dl>
              </CardContent>
            </>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Last test</CardTitle>
              <CardDescription>The most recent server-side connection test.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
              <p>
                Status:{" "}
                <span className="font-medium text-foreground">
                  {connection.status === "connected"
                    ? "Connected"
                    : connection.status === "failed"
                      ? "Failed"
                      : "Not tested yet"}
                </span>
              </p>
              <p>
                {connection.last_test?.message ??
                  "Run Test connection to send one request with the saved configuration."}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Use in projects</CardTitle>
              <CardDescription>Link this connection to a project.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p>
                Open a project and choose this connection in its Connection card. Projects are
                stored on the VERITAS API server and keep only the connection ID.
              </p>
              <p>
                <Link
                  href="/projects"
                  className="rounded font-medium text-primary underline-offset-4 hover:underline"
                >
                  Open projects
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this connection?"
        description={`"${connection.name}" will be removed from the server. Projects that use it lose the selection. This cannot be undone.`}
        confirmLabel="Delete connection"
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
