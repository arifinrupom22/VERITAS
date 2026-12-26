"use client";

import { useCallback } from "react";

import { useConnections } from "@/components/connections/connections-provider";
import { useProjects } from "@/components/projects/projects-provider";

/**
 * Deletes a connection on the server. The server also clears every project
 * link to that connection; this hook mirrors the change in local state and
 * returns how many projects were linked.
 */
export function useDeleteConnection() {
  const { deleteConnection } = useConnections();
  const { projects, clearConnectionLinks } = useProjects();

  return useCallback(
    async (id: string): Promise<number> => {
      const affected = projects.filter((project) => project.connectionId === id).length;
      await deleteConnection(id);
      clearConnectionLinks(id);
      return affected;
    },
    [clearConnectionLinks, deleteConnection, projects],
  );
}
