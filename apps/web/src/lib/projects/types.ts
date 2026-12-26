/**
 * Project domain types.
 * Shared by the UI, the validation rules and any future API repository.
 */

export const APP_TYPES = [
  "Chat assistant",
  "RAG / knowledge base",
  "Agent workflow",
  "Text generation",
  "Other",
] as const;

export type AppType = (typeof APP_TYPES)[number];

export const ENVIRONMENTS = ["Development", "Staging", "Production"] as const;

export type Environment = (typeof ENVIRONMENTS)[number];

export type ProjectStatus = "active" | "archived";

export type Project = {
  id: string;
  name: string;
  description: string;
  appType: AppType;
  environment: Environment;
  /**
   * ID of the connection selected for this project, or null when no connection
   * is selected. Connections live on the VERITAS API server; the ID is stored
   * with the project on the API server.
   */
  connectionId: string | null;
  status: ProjectStatus;
  /** ISO date string. */
  createdAt: string;
  /** ISO date string. */
  updatedAt: string;
  /** ISO date string when archived, otherwise null. */
  archivedAt: string | null;
  /** True for projects seeded by the development mock repository. */
  isSample: boolean;
};

/** Fields a user can set when creating or editing a project. */
export type ProjectInput = {
  name: string;
  description: string;
  appType: AppType;
  environment: Environment;
};
