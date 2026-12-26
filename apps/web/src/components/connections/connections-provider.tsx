"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ConnectionApiError,
  createConnection as apiCreateConnection,
  deleteConnection as apiDeleteConnection,
  listConnections,
  testConnection as apiTestConnection,
  updateConnection as apiUpdateConnection,
} from "@/lib/connections/api-client";
import type {
  Connection,
  ConnectionPayload,
  TestResult,
} from "@/lib/connections/types";

export type ConnectionsStatus = "loading" | "ready" | "error";

type ConnectionsContextValue = {
  connections: Connection[];
  status: ConnectionsStatus;
  error: string | null;
  reload: () => void;
  getConnection: (id: string) => Connection | undefined;
  createConnection: (payload: ConnectionPayload) => Promise<Connection>;
  updateConnection: (id: string, payload: ConnectionPayload) => Promise<Connection>;
  deleteConnection: (id: string) => Promise<void>;
  testConnection: (id: string) => Promise<TestResult>;
};

const ConnectionsContext = createContext<ConnectionsContextValue | null>(null);

function messageFromError(error: unknown): string {
  if (error instanceof ConnectionApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Connections could not be loaded from the VERITAS API.";
}

export function ConnectionsProvider({ children }: { children: React.ReactNode }) {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [status, setStatus] = useState<ConnectionsStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listConnections()
      .then((list) => {
        if (cancelled) return;
        setConnections(list);
        setStatus("ready");
        setError(null);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(messageFromError(cause));
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = useCallback(() => {
    setStatus("loading");
    setError(null);
    setReloadToken((token) => token + 1);
  }, []);

  const getConnection = useCallback(
    (id: string) => connections.find((connection) => connection.id === id),
    [connections],
  );

  const upsert = useCallback((connection: Connection) => {
    setConnections((current) => {
      const exists = current.some((item) => item.id === connection.id);
      return exists
        ? current.map((item) => (item.id === connection.id ? connection : item))
        : [connection, ...current];
    });
  }, []);

  const createConnection = useCallback(
    async (payload: ConnectionPayload) => {
      const created = await apiCreateConnection(payload);
      upsert(created);
      return created;
    },
    [upsert],
  );

  const updateConnection = useCallback(
    async (id: string, payload: ConnectionPayload) => {
      const updated = await apiUpdateConnection(id, payload);
      upsert(updated);
      return updated;
    },
    [upsert],
  );

  const deleteConnection = useCallback(async (id: string) => {
    await apiDeleteConnection(id);
    setConnections((current) => current.filter((item) => item.id !== id));
  }, []);

  const testConnection = useCallback(async (id: string) => {
    const result = await apiTestConnection(id);
    setConnections((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              status: result.ok ? "connected" : "failed",
              last_test: result,
            }
          : item,
      ),
    );
    return result;
  }, []);

  const value = useMemo<ConnectionsContextValue>(
    () => ({
      connections,
      status,
      error,
      reload,
      getConnection,
      createConnection,
      updateConnection,
      deleteConnection,
      testConnection,
    }),
    [
      connections,
      status,
      error,
      reload,
      getConnection,
      createConnection,
      updateConnection,
      deleteConnection,
      testConnection,
    ],
  );

  return <ConnectionsContext.Provider value={value}>{children}</ConnectionsContext.Provider>;
}

export function useConnections() {
  const context = useContext(ConnectionsContext);
  if (!context) {
    throw new Error("useConnections must be used inside ConnectionsProvider.");
  }
  return context;
}
