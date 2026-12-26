import { auth } from "@clerk/nextjs/server";
import type { ReactNode } from "react";

import { AppShell } from "@/components/app/app-shell";
import { ConnectionsProvider } from "@/components/connections/connections-provider";
import { ProjectsProvider } from "@/components/projects/projects-provider";

export default async function AppLayout({ children }: { children: ReactNode }) {
  await auth.protect();

  return (
    <ProjectsProvider>
      <ConnectionsProvider>
        <AppShell>{children}</AppShell>
      </ConnectionsProvider>
    </ProjectsProvider>
  );
}
