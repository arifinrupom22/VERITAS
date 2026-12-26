import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Suspense } from "react";

import { ConnectionsView } from "@/components/connections/connections-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Connections",
  description: "Manage the AI provider connections used by VERITAS projects.",
};

function ConnectionsFallback() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading connections">
      <div className="space-y-2">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}

export default async function ConnectionsPage() {
  await auth.protect();

  return (
    <Suspense fallback={<ConnectionsFallback />}>
      <ConnectionsView />
    </Suspense>
  );
}
