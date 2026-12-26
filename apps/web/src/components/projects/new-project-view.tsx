"use client";

import { ArrowLeft, Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { NoticeBanner } from "@/components/app/notice-banner";
import { ProjectForm } from "@/components/projects/project-form";
import { useProjects } from "@/components/projects/projects-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProjectInput } from "@/lib/projects/types";

export function NewProjectView() {
  const { status, error, reload, createProject } = useProjects();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);

  if (status === "loading") {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading project form">
        <div className="space-y-2">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-[520px] w-full max-w-2xl rounded-xl" />
      </div>
    );
  }

  if (status === "error") {
    return (
      <ErrorState
        title="The project form is not ready"
        description={error ?? "The project store could not be read."}
        action={
          <Button type="button" onClick={reload}>
            Try again
          </Button>
        }
      />
    );
  }

  async function handleSubmit(input: ProjectInput) {
    setNotice(null);
    const created = await createProject(input);
    router.push(`/projects/${created.id}?created=1`);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 rounded text-sm text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All projects
        </Link>
        <div className="space-y-1.5">
          <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">Projects</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">New project</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Add an AI application to your workspace. After you create it, you can link a saved
            provider connection from the project page.
          </p>
        </div>
      </div>

      <NoticeBanner tone="info" title="Stored on the VERITAS API">
        Projects are saved on the VERITAS API server, so they survive reloads and are available in
        every browser on this machine. Link a connection and run the Core Suite from the project
        page after you create it.
      </NoticeBanner>

      {notice ? (
        <NoticeBanner
          tone="error"
          title="Could not create project"
          onDismiss={() => setNotice(null)}
        >
          <p>{notice}</p>
        </NoticeBanner>
      ) : null}

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Project details</CardTitle>
          <CardDescription>
            All fields are required except the connection status, which is set by the system.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProjectForm
            mode="create"
            onSubmit={async (input) => {
              try {
                await handleSubmit(input);
              } catch (cause) {
                setNotice(
                  cause instanceof Error && cause.message
                    ? cause.message
                    : "The project could not be created. Try again.",
                );
              }
            }}
          />
          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            The created date is recorded automatically when you create the project.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
