import { ArrowRight, Check } from "lucide-react";

import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { pipelineStages } from "@/lib/content";

import { PreviewNote } from "./preview-note";

/** Three-stage diagram of the evaluation pipeline. */
export function PipelineDiagram() {
  return (
    <section id="evaluation-loop" className="scroll-mt-20 border-y border-foreground/20 bg-surface/50">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <Reveal>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl space-y-3">
              <p className="flex items-center gap-2.5 font-mono text-[11px] tracking-[0.22em] text-primary uppercase">
                <span className="h-px w-6 bg-primary/70" aria-hidden="true" />
                Evaluation loop
              </p>
              <h2 className="font-display text-3xl leading-[1.08] tracking-tight text-balance sm:text-4xl">
                How the pieces fit together
              </h2>
              <p className="leading-relaxed text-muted-foreground">
                Data moves through three stages. Each stage keeps its inputs and outputs, so a final
                verdict can always be traced back to what produced it.
              </p>
            </div>
            <Badge variant="success" className="w-fit shrink-0">
              Live loop · Core Suite
            </Badge>
          </div>
        </Reveal>

        <ol className="mt-10 grid gap-5 lg:grid-cols-3">
          {pipelineStages.map((stage, index) => (
            <li key={stage.tag} className="relative">
              <Reveal delay={index * 100} className="h-full">
                <Card className="h-full border-t-2 border-t-foreground/70 border-foreground/15 shadow-soft transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-lift">
                  <CardHeader className="gap-2">
                    <p className="font-mono text-[10px] tracking-[0.2em] text-primary">{stage.tag}</p>
                    <CardTitle className="font-display text-xl">{stage.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5">
                      {stage.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 text-sm text-muted-foreground"
                        >
                          <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </Reveal>
              {index < pipelineStages.length - 1 ? (
                <span
                  className="absolute top-1/2 -right-3 z-10 hidden size-6 -translate-y-1/2 items-center justify-center rounded-full border border-foreground/30 bg-surface lg:flex"
                  aria-hidden="true"
                >
                  <ArrowRight className="size-3.5 text-primary" />
                </span>
              ) : null}
            </li>
          ))}
        </ol>

        <div className="mt-8">
          <PreviewNote>
            Stages 01–03 run today for the built-in Core Suite: connect a provider, run the suite,
            read the diagnosis, apply a fix and re-run to verify it. Custom suites and RAG grading
            are planned.
          </PreviewNote>
        </div>
      </div>
    </section>
  );
}
