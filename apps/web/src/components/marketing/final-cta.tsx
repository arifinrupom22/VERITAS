import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";

export function FinalCta() {
  return (
    <section>
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <Reveal>
          <div className="relative overflow-hidden rounded-xl border-2 border-foreground bg-foreground p-8 text-background shadow-lift sm:p-12 md:p-16">
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(242_236_223/0.16)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)]"
              aria-hidden="true"
            />
            <div className="relative mx-auto max-w-2xl space-y-6 text-center">
              <span className="inline-flex items-center gap-2 rounded-md border border-background/35 px-2.5 py-1 font-mono text-[11px] tracking-[0.18em] text-background/85 uppercase">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                Phase 04 · Live evaluation loop
              </span>
              <h2 className="font-display text-3xl leading-[1.05] font-semibold text-balance text-background sm:text-5xl">
                Start with evidence,{" "}
                <span className="text-[#e9a08d] italic">not guesses.</span>
              </h2>
              <p className="mx-auto max-w-xl leading-relaxed text-background/70">
                Bring structured testing, clear diagnosis and verified improvements to your AI
                applications with VERITAS.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Open workspace
                    <ArrowRight />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="secondary"
                  size="lg"
                  className="border-background/40 bg-transparent text-background shadow-none hover:border-background/70 hover:bg-background/10 hover:text-background"
                >
                  <Link href="/pricing">View pricing</Link>
                </Button>
              </div>
              <p className="text-xs text-background/55">
                Sign in with Clerk to open your workspace.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
