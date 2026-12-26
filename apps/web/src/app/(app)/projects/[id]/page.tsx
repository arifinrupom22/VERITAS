import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Suspense } from "react";

import { ProjectDetailView } from "@/components/projects/project-detail-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Project details",
  description: "View, edit, archive or delete a VERITAS AI application project.",
};

function DetailFallback() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading project">
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-64 max-w-full" />
      </div>
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await auth.protect();
  const { id } = await params;

  return (
    <Suspense fallback={<DetailFallback />}>
      <ProjectDetailView id={id} />
    </Suspense>
  );
}
