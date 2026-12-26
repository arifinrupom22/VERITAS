import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { FinalCta } from "@/components/marketing/final-cta";
import { FoundationStatus } from "@/components/marketing/foundation-status";
import { PageHero } from "@/components/marketing/page-hero";
import { PipelineDiagram } from "@/components/marketing/pipeline-diagram";
import { PreviewNote } from "@/components/marketing/preview-note";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { capabilities } from "@/lib/content";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore the planned capabilities of VERITAS: factuality, instruction following, consistency, safety, RAG and performance evaluation for AI applications.",
};

export default function FeaturesPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        <PageHero
          eyebrow="Features"
          title={
            <>
              Evaluate what matters.
              <span className="block text-gradient">Prove what changed.</span>
            </>
          }
          description="VERITAS is a testing, diagnosis and improvement loop for external AI applications. This page explains what each capability does and which parts are live today."
        >
          <Button asChild size="lg">
            <Link href="/dashboard">
              Open workspace
              <ArrowRight />
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link href="/pricing">View pricing</Link>
          </Button>
        </PageHero>

        <FoundationStatus />

        <section id="capabilities" className="scroll-mt-20">
          <div className="mx-auto w-full max-w-6xl px-6 pb-16 md:pb-24">
            <SectionHeading
              eyebrow="Capability detail"
              title="What each evaluation covers"
              description="Six evaluation areas answer different quality questions. The live Core Suite already runs checks for safety, privacy, instruction following, factuality and helpfulness; the deeper checks on each card are on the roadmap."
            />

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {capabilities.map((item) => (
                <Card key={item.tag} className="h-full">
                  <CardHeader className="gap-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex size-11 items-center justify-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/15">
                        <item.icon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground/70">
                          {item.tag}
                        </span>
                        <Badge variant="secondary">Roadmap</Badge>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <CardTitle>{item.title}</CardTitle>
                      <CardDescription>{item.description}</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
                      What it will check
                    </p>
                    <ul className="mt-3 space-y-2.5">
                      {item.checks.map((check) => (
                        <li key={check} className="flex items-start gap-2.5 text-sm">
                          <Check
                            className="mt-0.5 size-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <span>{check}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mt-8">
              <PreviewNote>
                The live Core Suite runs eight deterministic checks in Phase 04. Advanced RAG
                grading, LLM judges and custom test import are planned for later phases.
              </PreviewNote>
            </div>
          </div>
        </section>

        <PipelineDiagram />

        <section className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
          <div className="flex flex-col gap-6 rounded-2xl border border-border bg-surface/60 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-xl font-semibold tracking-tight">
                See how results and approvals fit together
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                The landing page explains the evidence trail and the human approval gate in more
                detail.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="secondary">
                <Link href="/#evidence">Evidence-based evaluation</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/#approval">Human approval</Link>
              </Button>
            </div>
          </div>
        </section>

        <FinalCta />
      </main>

      <SiteFooter />
    </div>
  );
}
