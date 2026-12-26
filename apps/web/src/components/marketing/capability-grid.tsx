import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/motion/reveal";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { capabilities } from "@/lib/content";

import { PreviewNote } from "./preview-note";
import { SectionHeading } from "./section-heading";

export function CapabilityGrid() {
  return (
    <section id="capabilities" className="scroll-mt-20">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="Core capabilities"
            title="Six ways to test what your AI application delivers"
            description="VERITAS is designed to cover the quality questions that matter most for production AI. Each capability focuses on one clear question."
          />
        </Reveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((item, index) => (
            <Reveal key={item.tag} delay={(index % 3) * 90} className="h-full">
              <Card className="group h-full border-foreground/20 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 hover:border-foreground/45 hover:shadow-lift">
                <CardHeader className="flex-row items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-md border border-foreground/20 bg-elevated text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                      <item.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-3xl leading-none text-foreground/25 transition-colors duration-300 group-hover:text-primary">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground">
                    {item.tag}
                  </span>
                </CardHeader>
                <CardTitle className="px-6 font-display text-xl leading-snug">
                  {item.title}
                </CardTitle>
                <CardContent className="mt-2">
                  <CardDescription>{item.summary}</CardDescription>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>

        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <PreviewNote>
            The live Core Suite runs eight deterministic checks across safety, privacy, robustness,
            instruction following, factuality and helpfulness. Deeper RAG grading and LLM judges are
            on the roadmap.
          </PreviewNote>
          <Link
            href="/features#capabilities"
            className="link-underline inline-flex shrink-0 items-center gap-2 self-start rounded-sm text-sm font-medium text-primary sm:self-auto"
          >
            See how each capability works
            <ArrowRight className="size-4 transition-transform duration-200 hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
