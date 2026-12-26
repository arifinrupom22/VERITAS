import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { approvalPoints, approvalStages } from "@/lib/content";

import { PreviewNote } from "./preview-note";
import { SectionHeading } from "./section-heading";

export function ApprovalSection() {
  return (
    <section id="approval" className="scroll-mt-20 border-y border-foreground/20 bg-surface/50">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-16 md:py-24 lg:grid-cols-[1fr_0.95fr] lg:gap-16">
        <Reveal className="space-y-8">
          <SectionHeading
            eyebrow="Human approval & controlled improvement"
            title="Improvements move only when a person approves"
            description="VERITAS is designed to recommend, not to act alone. Teams stay in control of every change to their AI application."
          />

          <ul className="space-y-5">
            {approvalPoints.map((point) => (
              <li key={point.title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-accent/30 bg-accent/10 text-accent">
                  <point.icon className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">{point.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {point.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <PreviewNote>
            Live today for the Core Suite: every failed check shows evidence, a likely cause and a
            proposed fix. A person applies each change, and the re-run on the same suite verifies
            it.
          </PreviewNote>
        </Reveal>

        <Reveal delay={120}>
          <Card className="overflow-hidden rounded-xl border-foreground/25 bg-surface shadow-lift">
            <div className="flex items-center justify-between gap-3 border-b-2 border-foreground/80 bg-elevated/60 px-5 py-3">
              <span className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                Form 02 · Approval gate
              </span>
              <Badge variant="secondary">Illustrative</Badge>
            </div>

            <ol className="px-5 py-5">
              {approvalStages.map((stage, index) => (
                <li key={stage.title} className="relative flex gap-4 pb-6 last:pb-0">
                  {index < approvalStages.length - 1 ? (
                    <span
                      className="absolute top-10 left-5 h-[calc(100%-2.5rem)] w-px bg-border"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-md border border-foreground/25 bg-elevated">
                    <stage.icon className="size-4 text-primary" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold">{stage.title}</h3>
                      <Badge variant="outline">{stage.badge}</Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {stage.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <p className="border-t border-border bg-elevated/40 px-5 py-3 text-xs text-muted-foreground">
              Illustrative flow. In the app, the recommendation is a proposed system-prompt change
              that you apply with one click.
            </p>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}
