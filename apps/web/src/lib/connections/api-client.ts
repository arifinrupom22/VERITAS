/**
 * HTTP client for the VERITAS connection API (`/api/v1/connections`).
 *
 * All secrets travel only to this API. The API never returns stored API keys or
 * header values, so they cannot be shown in the browser again.
 */

import {
  mapServerFieldErrors,
  type ConnectionFieldErrors,
} from "./validation";
import type {
  Connection,
  ConnectionPayload,
  TestResult,
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000").replace(
  /\/+$/,
  "",
);

const REQUEST_TIMEOUT_MS = 35_000;

export class ConnectionApiError extends Error {
  status: number | null;
  fieldErrors: ConnectionFieldErrors;

  constructor(message: string, status: number | null, fieldErrors: ConnectionFieldErrors = {}) {
    super(message);
    this.name = "ConnectionApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const NETWORK_ERROR_MESSAGE =
  "The VERITAS API is not reachable. Start the API server on " +
  API_BASE +
  " and try again.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTestResult(value: unknown): value is TestResult {
  return (
    isRecord(value) &&
    typeof value.ok === "boolean" &&
    typeof value.code === "string" &&
    typeof value.message === "string" &&
    typeof value.tested_at === "string"
  );
}

function errorFromBody(status: number, body: unknown): ConnectionApiError {
  let message = `The API request failed (HTTP ${status}).`;
  let fieldErrors: ConnectionFieldErrors = {};
  if (isRecord(body)) {
    if (typeof body.detail === "string" && body.detail) message = body.detail;
    if (isRecord(body.errors)) {
      const raw: Record<string, string> = {};
      for (const [key, value] of Object.entries(body.errors)) {
        if (typeof value === "string") raw[key] = value;
      }
      fieldErrors = mapServerFieldErrors(raw);
    }
  }
  if (status >= 500) {
    message = "The VERITAS API had an internal error. Try again.";
  }
  return new ConnectionApiError(message, status, fieldErrors);
}

async function request(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/v1/connections${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch (cause) {
    const timedOut = cause instanceof DOMException && cause.name === "TimeoutError";
    throw new ConnectionApiError(
      timedOut
        ? "The VERITAS API did not answer in time. Check that the API server is running."
        : NETWORK_ERROR_MESSAGE,
      null,
    );
  }

  if (!response.ok) {
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    throw Object.assign(errorFromBody(response.status, body), { body });
  }
  return response;
}

function assertConnection(value: unknown): Connection {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.provider !== "string" ||
    typeof value.status !== "string"
  ) {
    throw new ConnectionApiError("The API returned an unexpected connection format.", null);
  }
  return value as Connection;
}

export async function listConnections(): Promise<Connection[]> {
  const response = await request("", { method: "GET" });
  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new ConnectionApiError("The API returned an unexpected connection list.", null);
  }
  return data.map(assertConnection);
}

export async function createConnection(payload: ConnectionPayload): Promise<Connection> {
  const response = await request("", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return assertConnection(await response.json());
}

export async function updateConnection(
  id: string,
  payload: ConnectionPayload,
): Promise<Connection> {
  const response = await request(`/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return assertConnection(await response.json());
}

export async function deleteConnection(id: string): Promise<void> {
  await request(`/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/**
 * Run a connection test on the server. A normalized test result is returned for
 * success, errors and rate limiting. The request body is empty; the server uses
 * the stored (encrypted) credentials.
 */
export async function testConnection(id: string): Promise<TestResult> {
  let response: Response;
  try {
    response = await fetch(
      `${API_BASE}/api/v1/connections/${encodeURIComponent(id)}/test`,
      {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { Accept: "application/json" },
      },
    );
  } catch (cause) {
    const timedOut = cause instanceof DOMException && cause.name === "TimeoutError";
    throw new ConnectionApiError(
      timedOut
        ? "The test request did not answer in time. The API server may be busy or not running."
        : NETWORK_ERROR_MESSAGE,
      null,
    );
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (response.ok || response.status === 429) {
    if (isTestResult(body)) return body;
    throw new ConnectionApiError("The API returned an unexpected test result.", response.status);
  }
  if (response.status === 422) {
    const error = errorFromBody(response.status, body);
    if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
      throw new ConnectionApiError(
        "The saved configuration is not valid. Edit the connection and try again.",
        response.status,
        error.fieldErrors,
      );
    }
    throw error;
  }
  throw errorFromBody(response.status, body);
}
