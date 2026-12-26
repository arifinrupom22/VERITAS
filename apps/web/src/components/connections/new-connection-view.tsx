"use client";

import { ArrowLeft, Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { NoticeBanner } from "@/components/app/notice-banner";
import { ConnectionForm } from "@/components/connections/connection-form";
import { useConnections } from "@/components/connections/connections-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { defaultFormValues } from "@/lib/connections/validation";

export function NewConnectionView() {
  const { createConnection } = useConnections();
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/connections"
          className="inline-flex items-center gap-1.5 rounded text-sm text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All connections
        </Link>
        <div className="space-y-1.5">
          <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">
            Phase 04 · Connections
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">New connection</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Enter the provider endpoint and credentials. VERITAS stores them encrypted on the API
            server. Saving does not send a request; you test the connection on the next page.
          </p>
        </div>
      </div>

      <NoticeBanner tone="info" title="How secrets are handled">
        API keys and custom header values go only to the VERITAS API. They are encrypted at rest
        and are never returned to the browser, so keep your own copy of each key.
      </NoticeBanner>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Connection configuration</CardTitle>
          <CardDescription>
            Choose a provider to load its default endpoint, request body and response field.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ConnectionForm
            mode="create"
            initialValues={defaultFormValues()}
            validationContext={{ hasStoredApiKey: false, storedHeaderNames: [] }}
            onSubmit={async (payload) => {
              const created = await createConnection(payload);
              router.push(`/connections/${created.id}?created=1`);
            }}
          />
          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            Start with the mock adapter to try the test flow without a real API key.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
