"use client";

import { CircleAlert, CircleCheck, FlaskConical, LoaderCircle } from "lucide-react";

import { NoticeBanner } from "@/components/app/notice-banner";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import {
  connectionStatusView,
  errorCodeLabel,
  formatConnectionDate,
  projectConnectionStatusView,
} from "@/lib/connections/status";
import type { Connection, TestResult } from "@/lib/connections/types";

export function ConnectionStatusBadge({ connection }: { connection: Connection }) {
  const view = connectionStatusView(connection);
  return <Badge variant={view.variant}>{view.label}</Badge>;
}

/** Badge for a project, derived from its selected connection and the server test status. */
export function ProjectConnectionBadge({
  connection,
  selectedId,
}: {
  connection: Connection | undefined;
  selectedId: string | null;
}) {
  const view = projectConnectionStatusView(connection, selectedId);
  return <Badge variant={view.variant}>{view.label}</Badge>;
}

export function MockAdapterBadge({ className }: { className?: BadgeProps["className"] }) {
  return (
    <Badge
      variant="warning"
      title="Development mock adapter. No real network request is sent."
      className={className}
    >
      <FlaskConical aria-hidden="true" />
      Mock adapter
    </Badge>
  );
}

/**
 * Normalized test result panel. Shows the clear message, error code, HTTP status,
 * latency and a short response preview. Mock results are labeled as mock.
 */
export function ConnectionTestResult({
  result,
  pending,
}: {
  result: TestResult | null | undefined;
  pending?: boolean;
}) {
  if (pending) {
    return (
      <div
        role="status"
        className="flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/8 p-4 text-sm text-foreground"
      >
        <LoaderCircle className="size-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
        <span>Testing connection on the server…</span>
      </div>
    );
  }

  if (!result) return null;

  const Icon = result.ok ? CircleCheck : CircleAlert;

  return (
    <section aria-label="Connection test result" className="space-y-3">
      <NoticeBanner
        tone={result.ok ? "success" : "error"}
        title={result.is_mock ? "Test result (mock adapter)" : "Test result"}
      >
        <div className="space-y-2.5">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-foreground">
            <Icon
              className={result.ok ? "mt-0.5 size-4 shrink-0 text-success" : "mt-0.5 size-4 shrink-0 text-danger"}
              aria-hidden="true"
            />
            <span role="status">{result.message}</span>
          </p>

          <dl className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
            <div>
              <dt className="inline">Result: </dt>
              <dd className="inline font-medium text-foreground">{errorCodeLabel(result.code)}</dd>
            </div>
            <div>
              <dt className="inline">Code: </dt>
              <dd className="inline font-mono text-foreground">{result.code}</dd>
            </div>
            {result.http_status !== null ? (
              <div>
                <dt className="inline">HTTP status: </dt>
                <dd className="inline font-mono text-foreground">{result.http_status}</dd>
              </div>
            ) : null}
            {result.latency_ms !== null ? (
              <div>
                <dt className="inline">Latency: </dt>
                <dd className="inline font-mono text-foreground">{result.latency_ms} ms</dd>
              </div>
            ) : null}
            <div>
              <dt className="inline">Tested: </dt>
              <dd className="inline text-foreground">{formatConnectionDate(result.tested_at)}</dd>
            </div>
          </dl>

          {result.is_mock ? (
            <p className="flex flex-wrap items-center gap-2 text-xs">
              <MockAdapterBadge />
              <span>No real network request was sent. This result is simulated.</span>
            </p>
          ) : null}

          {result.output_preview ? (
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Response preview</p>
              <pre className="max-h-28 overflow-auto rounded-lg border border-border bg-background/60 px-3 py-2 font-mono text-xs break-words whitespace-pre-wrap text-foreground">
                {result.output_preview}
              </pre>
            </div>
          ) : null}
        </div>
      </NoticeBanner>
    </section>
  );
}
