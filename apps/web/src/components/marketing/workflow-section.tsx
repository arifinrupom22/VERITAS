import { Reveal } from "@/components/motion/reveal";
import { workflowSteps } from "@/lib/content";

import { PreviewNote } from "./preview-note";
import { SectionHeading } from "./section-heading";

export function WorkflowSection() {
  return (
    <section id="how-it-works" className="scroll-mt-20 border-y border-foreground/20 bg-surface/50">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="How it works"
            title="From connected app to verified improvement"
            description="Every step of the VERITAS workflow feeds the next. Approved fixes return to the test suite, so quality stays measurable over time."
          />
        </Reveal>

        <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {workflowSteps.map((step, index) => (
            <li key={step.index}>
              <Reveal delay={(index % 3) * 90} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-foreground/80 bg-surface text-primary shadow-[2px_2px_0_0_rgb(26_23_18/0.2)]">
                  <step.icon className="size-4" aria-hidden="true" />
                </span>
                <div className="space-y-1.5 border-l border-border pb-2 pl-4">
                  <p className="font-mono text-[11px] tracking-[0.22em] text-primary">
                    {step.index}
                  </p>
                  <h3 className="text-base font-semibold">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>

        <div className="mt-10">
          <PreviewNote>
            Live today for the built-in Core Suite: connect a provider, run the eight deterministic
            checks, read the diagnosis, apply a fix and re-run to verify it. Custom suites and file
            import are planned.
          </PreviewNote>
        </div>
      </div>
    </section>
  );
}
