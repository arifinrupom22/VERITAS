import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Suspense } from "react";

import { ProjectsView } from "@/components/projects/projects-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Projects",
  description: "Create, search, filter, archive and delete VERITAS AI application projects.",
};

function ProjectsFallback() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading projects">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-[520px] w-full rounded-xl" />
    </div>
  );
}

export default async function ProjectsPage() {
  await auth.protect();

  return (
    <Suspense fallback={<ProjectsFallback />}>
      <ProjectsView />
    </Suspense>
  );
}
