/**
 * Project repository boundary.
 *
 * The UI talks only to this interface. `ProjectsProvider` uses the HTTP
 * implementation in `./api-repository.ts` (`/api/v1/projects`) by default. A
 * different implementation can be injected in tests or previews.
 */

import type { Project, ProjectInput } from "./types";

export interface ProjectRepository {
  list(): Promise<Project[]>;
  get(id: string): Promise<Project | null>;
  create(input: ProjectInput): Promise<Project>;
  update(id: string, input: ProjectInput): Promise<Project>;
  archive(id: string): Promise<Project>;
  restore(id: string): Promise<Project>;
  /** Select a connection for the project, or clear it with null. */
  setConnection(id: string, connectionId: string | null): Promise<Project>;
  remove(id: string): Promise<void>;
}
