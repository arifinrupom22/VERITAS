import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Suspense } from "react";

import { ConnectionDetailView } from "@/components/connections/connection-detail-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Connection details",
  description: "View, test, edit or delete a VERITAS AI provider connection.",
};

function DetailFallback() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading connection">
      <div className="space-y-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-8 w-64 max-w-full" />
      </div>
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

export default async function ConnectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await auth.protect();
  const { id } = await params;

  return (
    <Suspense fallback={<DetailFallback />}>
      <ConnectionDetailView id={id} />
    </Suspense>
  );
}
