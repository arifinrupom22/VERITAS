/** Display helpers for connections and project connection status. */

import type { Connection, ConnectionTestStatus } from "./types";

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatConnectionDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return dateTimeFormatter.format(date);
}

export type StatusBadgeVariant = "default" | "accent" | "secondary" | "outline" | "success" | "warning" | "danger";

export type ConnectionStatusView = {
  label: string;
  variant: StatusBadgeVariant;
};

/** Status for a connection itself (server test status, never invented). */
export function connectionStatusView(connection: Connection): ConnectionStatusView {
  const status: ConnectionTestStatus = connection.status;
  if (status === "connected") {
    return connection.uses_mock_adapter
      ? { label: "Connected (mock)", variant: "warning" }
      : { label: "Connected", variant: "success" };
  }
  if (status === "failed") return { label: "Connection failed", variant: "danger" };
  return { label: "Untested", variant: "secondary" };
}

/**
 * Status shown for a project based on its selected connection.
 * "Not connected" means no connection was selected. "Connection missing" means
 * the selected connection no longer exists on the server.
 */
export function projectConnectionStatusView(
  connection: Connection | undefined,
  selectedId: string | null,
): ConnectionStatusView {
  if (!selectedId) return { label: "Not connected", variant: "secondary" };
  if (!connection) return { label: "Connection missing", variant: "danger" };
  return connectionStatusView(connection);
}

export const ERROR_CODE_LABELS: Record<string, string> = {
  ok: "Success",
  invalid_credentials: "Invalid credentials",
  timeout: "Timeout",
  blocked_destination: "Blocked destination",
  redirect_blocked: "Redirect blocked",
  connection_failed: "Connection failed",
  rate_limited: "Rate limited",
  malformed_response: "Malformed response",
  provider_error: "Provider error",
  invalid_config: "Invalid configuration",
  unsupported_provider: "Unsupported provider",
};

export function errorCodeLabel(code: string): string {
  return ERROR_CODE_LABELS[code] ?? code;
}
