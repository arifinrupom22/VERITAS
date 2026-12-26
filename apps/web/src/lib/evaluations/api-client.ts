/**
 * HTTP client for the VERITAS evaluation API (`/api/v1/evaluations`).
 * Evaluation prompts are sent by the API server, never from the browser.
 */

import type { ApplyFixWrite, EvaluationSummary, Run, RunWrite } from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000").replace(
  /\/+$/,
  "",
);

/** A full suite run sends one prompt per test case; allow time for real providers. */
const RUN_TIMEOUT_MS = 120_000;
const REQUEST_TIMEOUT_MS = 30_000;

const NETWORK_ERROR_MESSAGE =
  "The VERITAS API is not reachable. Start the API server on " + API_BASE + " and try again.";

export class EvaluationApiError extends Error {
  status: number | null;
  fieldErrors: Record<string, string>;

  constructor(message: string, status: number | null, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "EvaluationApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function errorFromBody(status: number, body: unknown): EvaluationApiError {
  let message = `The API request failed (HTTP ${status}).`;
  const fieldErrors: Record<string, string> = {};
  if (isRecord(body)) {
    if (typeof body.detail === "string" && body.detail) message = body.detail;
    if (isRecord(body.errors)) {
      for (const [key, value] of Object.entries(body.errors)) {
        if (typeof value === "string") fieldErrors[key] = value;
      }
    }
  }
  if (status >= 500 && status !== 502) {
    message = "The VERITAS API had an internal error. Try again.";
  }
  return new EvaluationApiError(message, status, fieldErrors);
}

async function request(
  path: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/v1/evaluations${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch (cause) {
    const timedOut = cause instanceof DOMException && cause.name === "TimeoutError";
    throw new EvaluationApiError(
      timedOut
        ? "The evaluation request did not answer in time. Check the API server and the provider."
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
    throw errorFromBody(response.status, body);
  }
  return response;
}

function assertRun(value: unknown): Run {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.score !== "number" ||
    !Array.isArray(value.results)
  ) {
    throw new EvaluationApiError("The API returned an unexpected evaluation run format.", null);
  }
  return value as Run;
}

export async function listRuns(projectId?: string): Promise<Run[]> {
  const query = projectId ? `?project_id=${encodeURIComponent(projectId)}` : "";
  const response = await request(`/runs${query}`, { method: "GET" });
  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new EvaluationApiError("The API returned an unexpected run list.", null);
  }
  return data.map(assertRun);
}

export async function createRun(payload: RunWrite): Promise<Run> {
  const response = await request(
    "/runs",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    RUN_TIMEOUT_MS,
  );
  return assertRun(await response.json());
}

export async function applyFix(runId: string, payload: ApplyFixWrite): Promise<Run> {
  const response = await request(
    `/runs/${encodeURIComponent(runId)}/apply-fix`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    RUN_TIMEOUT_MS,
  );
  return assertRun(await response.json());
}

export async function getSummary(): Promise<EvaluationSummary> {
  const response = await request("/summary", { method: "GET" });
  const data: unknown = await response.json();
  if (
    !isRecord(data) ||
    typeof data.total_runs !== "number" ||
    !Array.isArray(data.recent_runs) ||
    !Array.isArray(data.trend) ||
    !Array.isArray(data.categories) ||
    !Array.isArray(data.open_issues)
  ) {
    throw new EvaluationApiError("The API returned an unexpected summary format.", null);
  }
  return data as EvaluationSummary;
}
