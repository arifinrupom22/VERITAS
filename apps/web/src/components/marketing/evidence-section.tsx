import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { evidencePillars } from "@/lib/content";

import { PreviewNote } from "./preview-note";
import { SectionHeading } from "./section-heading";

const trail = [
  { tag: "CASE", text: "The stored test case and the behavior it expects." },
  { tag: "RESPONSE", text: "The exact output produced during the run." },
  { tag: "EVIDENCE", text: "The source passage or rule used to judge it." },
  { tag: "VERDICT", text: "A pass or fail with a reason you can inspect." },
] as const;

export function EvidenceSection() {
  return (
    <section id="evidence" className="scroll-mt-20">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-16 md:py-24 lg:grid-cols-[1fr_0.9fr] lg:gap-16">
        <Reveal className="space-y-8">
          <SectionHeading
            eyebrow="Evidence-based evaluation"
            title="Scores you can trace back to the source"
            description="A number alone does not tell a team what to fix. VERITAS is designed so every result keeps the evidence around it."
          />

          <ul className="space-y-5">
            {evidencePillars.map((pillar) => (
              <li key={pillar.title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-foreground/20 bg-elevated text-primary">
                  <pillar.icon className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">{pillar.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {pillar.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <PreviewNote>
            Live today: every recorded run keeps the prompt, the model answer, each check detail,
            the applied fixes and the previous score for comparison.
          </PreviewNote>
        </Reveal>

        <Reveal delay={120}>
          <Card className="overflow-hidden rounded-xl border-foreground/25 bg-surface shadow-lift">
            <div className="flex items-center justify-between gap-3 border-b-2 border-foreground/80 bg-elevated/60 px-5 py-3">
              <span className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                Form 01 · Evidence trail
              </span>
              <Badge variant="secondary">Illustrative</Badge>
            </div>

            <ol className="divide-y divide-border">
              {trail.map((item, index) => (
                <li key={item.tag} className="flex items-start gap-4 px-5 py-4">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-foreground/25 bg-surface font-mono text-[10px] text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="space-y-1">
                    <p className="font-mono text-[10px] tracking-[0.2em] text-primary">{item.tag}</p>
                    <p className="text-sm leading-relaxed text-foreground/90">{item.text}</p>
                  </div>
                </li>
              ))}
            </ol>

            <p className="border-t border-border bg-elevated/40 px-5 py-3 text-xs text-muted-foreground">
              Layout example only. No real test data is shown.
            </p>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}
