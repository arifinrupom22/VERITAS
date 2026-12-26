"use client";

import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      title="Something went wrong"
      description="This workspace view could not be shown. Your projects are stored on the VERITAS API server. Try again or return to the dashboard."
      action={
        <div className="flex flex-wrap justify-center gap-3">
          <Button type="button" onClick={reset}>
            <RotateCcw />
            Try again
          </Button>
          <Button asChild variant="secondary">
            <a href="/dashboard">Back to dashboard</a>
          </Button>
        </div>
      }
    />
  );
}
