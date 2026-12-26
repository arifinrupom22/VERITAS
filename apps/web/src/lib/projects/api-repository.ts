/**
 * HTTP implementation of the ProjectRepository (`/api/v1/projects`).
 *
 * Projects are stored on the VERITAS API server (Neon Postgres). The provider uses
 * this repository by default; the mock repository was removed in Phase 04.
 */

import type { ProjectRepository } from "./repository";
import type { Project, ProjectInput } from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000").replace(
  /\/+$/,
  "",
);

const REQUEST_TIMEOUT_MS = 15_000;

const NETWORK_ERROR_MESSAGE =
  "The VERITAS API is not reachable. Start the API server on " + API_BASE + " and try again.";

export class ProjectApiError extends Error {
  status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = "ProjectApiError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function projectFrom(value: unknown): Project {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.status !== "string"
  ) {
    throw new ProjectApiError("The API returned an unexpected project format.", null);
  }
  return {
    id: value.id,
    name: value.name,
    description: typeof value.description === "string" ? value.description : "",
    appType: value.appType as Project["appType"],
    environment: value.environment as Project["environment"],
    connectionId: typeof value.connectionId === "string" ? value.connectionId : null,
    status: value.status === "archived" ? "archived" : "active",
    createdAt: typeof value.createdAt === "string" ? value.createdAt : "",
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
    archivedAt: typeof value.archivedAt === "string" ? value.archivedAt : null,
    isSample: value.isSample === true,
  };
}

async function request(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/v1/projects${path}`, {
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
    throw new ProjectApiError(
      timedOut
        ? "The VERITAS API did not answer in time. Check that the API server is running."
        : NETWORK_ERROR_MESSAGE,
      null,
    );
  }

  if (!response.ok) {
    let detail = "";
    try {
      const body: unknown = await response.json();
      if (isRecord(body) && typeof body.detail === "string") detail = body.detail;
    } catch {
      detail = "";
    }
    if (response.status === 404) {
      throw new ProjectApiError(detail || "This project no longer exists.", 404);
    }
    if (response.status >= 500) {
      throw new ProjectApiError("The VERITAS API had an internal error. Try again.", 500);
    }
    throw new ProjectApiError(
      detail || `The API request failed (HTTP ${response.status}).`,
      response.status,
    );
  }
  return response;
}

function encodeId(id: string): string {
  return encodeURIComponent(id);
}

export const apiProjectRepository: ProjectRepository = {
  async list() {
    const response = await request("", { method: "GET" });
    const data: unknown = await response.json();
    if (!Array.isArray(data)) {
      throw new ProjectApiError("The API returned an unexpected project list.", null);
    }
    return data.map(projectFrom);
  },

  async get(id) {
    try {
      const response = await request(`/${encodeId(id)}`, { method: "GET" });
      return projectFrom(await response.json());
    } catch (cause) {
      if (cause instanceof ProjectApiError && cause.status === 404) return null;
      throw cause;
    }
  },

  async create(input: ProjectInput) {
    const response = await request("", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return projectFrom(await response.json());
  },

  async update(id: string, input: ProjectInput) {
    const response = await request(`/${encodeId(id)}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    return projectFrom(await response.json());
  },

  async archive(id: string) {
    const response = await request(`/${encodeId(id)}/archive`, { method: "POST" });
    return projectFrom(await response.json());
  },

  async restore(id: string) {
    const response = await request(`/${encodeId(id)}/restore`, { method: "POST" });
    return projectFrom(await response.json());
  },

  async setConnection(id: string, connectionId: string | null) {
    const response = await request(`/${encodeId(id)}/connection`, {
      method: "PUT",
      body: JSON.stringify({ connectionId }),
    });
    return projectFrom(await response.json());
  },

  async remove(id: string) {
    await request(`/${encodeId(id)}`, { method: "DELETE" });
  },
};
