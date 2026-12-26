import Link from "next/link";
import { ArrowRight, BookOpen, FlaskConical, HardDrive, KeyRound, Repeat2 } from "lucide-react";

import { Button } from "@/components/ui/button";

import { HeroPlate } from "./hero-plate";
import { Seal } from "./seal";
import { Ticker } from "./ticker";

const metrics = [
  {
    icon: FlaskConical,
    value: "08",
    label: "Deterministic checks",
    detail: "One Core Suite, fixed rules, no judge model",
  },
  {
    icon: Repeat2,
    value: "06",
    label: "Loop steps",
    detail: "From connect to verified re-run",
  },
  {
    icon: HardDrive,
    value: "100%",
    label: "Runs stored on Neon",
    detail: "Postgres behind the API, never in the browser",
  },
  {
    icon: KeyRound,
    value: "00",
    label: "Keys needed to start",
    detail: "Built-in mock sandbox model",
  },
] as const;

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-6 pt-10 pb-10 md:pt-12 md:pb-12 lg:grid-cols-[1.06fr_0.94fr] lg:gap-10">
        <div className="space-y-7">
          <p className="inline-flex animate-fade-in items-center gap-2.5 rounded-full border border-foreground/30 bg-surface/80 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.22em] text-foreground/80 uppercase shadow-soft">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-70" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            GenHacks 2026 · Working workspace
          </p>

          <div className="space-y-5">
            <h1 className="animate-slide-up font-display text-5xl leading-[0.98] font-semibold tracking-tight text-balance sm:text-6xl lg:text-[4.35rem]">
              Test. Diagnose.
              <span className="block text-gradient">Improve. Verify.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground [--stagger:120ms] animate-stagger sm:text-lg">
              VERITAS helps teams evaluate AI applications, identify reliability issues, understand
              failures, and validate improvements with evidence-backed testing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 [--stagger:220ms] animate-stagger">
            <Button asChild size="lg">
              <Link href="/dashboard">
                Open workspace
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/features">
                <BookOpen />
                Explore features
              </Link>
            </Button>
          </div>

          <p className="max-w-xl border-l-2 border-primary/50 pl-3 text-xs leading-relaxed text-muted-foreground [--stagger:300ms] animate-stagger">
            Working today: encrypted provider connections, a deterministic 8-check suite, root-cause
            diagnosis, one-click fixes and verified re-runs. The mock connection runs a simulated
            sandbox model without an API key.
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[560px] animate-slide-up [--stagger:160ms] animate-stagger">
          <Seal className="pointer-events-none absolute -top-4 -right-2 z-20 size-20 text-primary sm:size-24" />
          <HeroPlate />
          <p className="mt-1 text-center font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
            Plate 01 · The evaluation loop — illustration only
          </p>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-6 pb-10 md:pb-12">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border-2 border-foreground/80 bg-border shadow-lift lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="flex items-start gap-3 bg-surface p-4 sm:p-5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-primary">
                <metric.icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <dt className="text-sm leading-snug font-semibold">
                  <span className="mr-1.5 font-display text-2xl leading-none font-semibold text-foreground">
                    {metric.value}
                  </span>
                  {metric.label}
                </dt>
                <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {metric.detail}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </div>

      <Ticker />
    </section>
  );
}
