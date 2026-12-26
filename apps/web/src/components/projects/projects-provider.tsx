"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { apiProjectRepository } from "@/lib/projects/api-repository";
import type { ProjectRepository } from "@/lib/projects/repository";
import type { Project, ProjectInput } from "@/lib/projects/types";

export type ProjectsStatus = "loading" | "ready" | "error";

type ProjectsContextValue = {
  projects: Project[];
  status: ProjectsStatus;
  error: string | null;
  reload: () => void;
  getProject: (id: string) => Project | undefined;
  createProject: (input: ProjectInput) => Promise<Project>;
  updateProject: (id: string, input: ProjectInput) => Promise<Project>;
  archiveProject: (id: string) => Promise<Project>;
  restoreProject: (id: string) => Promise<Project>;
  setProjectConnection: (id: string, connectionId: string | null) => Promise<Project>;
  clearConnectionLinks: (connectionId: string) => void;
  deleteProject: (id: string) => Promise<void>;
};

const ProjectsContext = createContext<ProjectsContextValue | null>(null);

function messageFromError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Projects could not be loaded. Try again.";
}

export function ProjectsProvider({
  children,
  repository = apiProjectRepository,
}: {
  children: React.ReactNode;
  /** Test injection point. Defaults to the API repository (`/api/v1/projects`). */
  repository?: ProjectRepository;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [status, setStatus] = useState<ProjectsStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const currentRequest = ++requestId.current;
    repository
      .list()
      .then((list) => {
        if (cancelled || requestId.current !== currentRequest) return;
        setProjects(list);
        setStatus("ready");
        setError(null);
      })
      .catch((cause: unknown) => {
        if (cancelled || requestId.current !== currentRequest) return;
        setError(messageFromError(cause));
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [repository, reloadToken]);

  const reload = useCallback(() => {
    setStatus("loading");
    setError(null);
    setReloadToken((token) => token + 1);
  }, []);

  const getProject = useCallback(
    (id: string) => projects.find((project) => project.id === id),
    [projects],
  );

  const upsert = useCallback((project: Project) => {
    setProjects((current) => {
      const exists = current.some((item) => item.id === project.id);
      return exists
        ? current.map((item) => (item.id === project.id ? project : item))
        : [project, ...current];
    });
  }, []);

  const createProject = useCallback(
    async (input: ProjectInput) => {
      const created = await repository.create(input);
      upsert(created);
      return created;
    },
    [repository, upsert],
  );

  const updateProject = useCallback(
    async (id: string, input: ProjectInput) => {
      const updated = await repository.update(id, input);
      upsert(updated);
      return updated;
    },
    [repository, upsert],
  );

  const archiveProject = useCallback(
    async (id: string) => {
      const updated = await repository.archive(id);
      upsert(updated);
      return updated;
    },
    [repository, upsert],
  );

  const restoreProject = useCallback(
    async (id: string) => {
      const updated = await repository.restore(id);
      upsert(updated);
      return updated;
    },
    [repository, upsert],
  );

  const setProjectConnection = useCallback(
    async (id: string, connectionId: string | null) => {
      const updated = await repository.setConnection(id, connectionId);
      upsert(updated);
      return updated;
    },
    [repository, upsert],
  );

  // The server clears project links when a connection is deleted. This mirrors
  // that change in local state without extra requests.
  const clearConnectionLinks = useCallback((connectionId: string) => {
    setProjects((current) =>
      current.map((project) =>
        project.connectionId === connectionId ? { ...project, connectionId: null } : project,
      ),
    );
  }, []);

  const deleteProject = useCallback(
    async (id: string) => {
      await repository.remove(id);
      setProjects((current) => current.filter((item) => item.id !== id));
    },
    [repository],
  );

  const value = useMemo<ProjectsContextValue>(
    () => ({
      projects,
      status,
      error,
      reload,
      getProject,
      createProject,
      updateProject,
      archiveProject,
      restoreProject,
      setProjectConnection,
      clearConnectionLinks,
      deleteProject,
    }),
    [
      projects,
      status,
      error,
      reload,
      getProject,
      createProject,
      updateProject,
      archiveProject,
      restoreProject,
      setProjectConnection,
      clearConnectionLinks,
      deleteProject,
    ],
  );

  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>;
}

export function useProjects() {
  const context = useContext(ProjectsContext);
  if (!context) {
    throw new Error("useProjects must be used inside ProjectsProvider.");
  }
  return context;
}
