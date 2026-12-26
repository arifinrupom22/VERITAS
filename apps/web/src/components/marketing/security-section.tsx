import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { securityPillars } from "@/lib/content";

import { PreviewNote } from "./preview-note";
import { SectionHeading } from "./section-heading";

export function SecuritySection() {
  return (
    <section id="security" className="scroll-mt-20">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="Security & privacy"
            title="Built for teams that handle real customer data"
            description="Testing an AI application means handling its inputs and outputs. VERITAS treats that access as a responsibility, not a feature."
          />
        </Reveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {securityPillars.map((pillar, index) => (
            <Reveal key={pillar.title} delay={(index % 4) * 70} className="h-full">
              <Card className="h-full border-t-2 border-t-foreground/70 border-foreground/15 transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-lift">
                <CardHeader className="gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex size-10 items-center justify-center rounded-md border border-success/30 bg-success/10 text-success">
                      <pillar.icon className="size-5" aria-hidden="true" />
                    </span>
                    <Badge variant="outline">{pillar.badge}</Badge>
                  </div>
                  <CardTitle className="font-display text-lg">{pillar.title}</CardTitle>
                  <CardDescription>{pillar.description}</CardDescription>
                </CardHeader>
              </Card>
            </Reveal>
          ))}
        </div>

        <div className="mt-8 rounded-lg border border-border bg-surface/70 p-4">
          <PreviewNote>
            Workspace pages require a Clerk session, and projects, connections and evaluation
            runs are stored by the VERITAS API server in Neon Postgres. Connection secrets stay
            encrypted on the server and are never returned to the browser.
          </PreviewNote>
        </div>
      </div>
    </section>
  );
}
