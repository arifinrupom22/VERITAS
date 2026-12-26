import type { ReactNode } from "react";

type PageHeroProps = {
  eyebrow: string;
  title: ReactNode;
  description: string;
  children?: ReactNode;
};

/** Shared page header for secondary public pages (features, pricing). */
export function PageHero({ eyebrow, title, description, children }: PageHeroProps) {
  return (
    <section className="relative overflow-hidden border-b-2 border-foreground/80 bg-surface/40">
      <div className="relative mx-auto w-full max-w-6xl px-6 py-14 md:py-20">
        <div className="max-w-3xl space-y-5">
          <p className="flex items-center gap-2.5 font-mono text-[11px] tracking-[0.22em] text-primary uppercase">
            <span className="h-px w-6 bg-primary/70" aria-hidden="true" />
            {eyebrow}
          </p>
          <h1 className="animate-slide-up font-display text-4xl leading-[1] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
            {title}
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground [--stagger:100ms] animate-stagger sm:text-lg">
            {description}
          </p>
          {children ? (
            <div className="flex flex-wrap items-center gap-3 pt-2 [--stagger:200ms] animate-stagger">
              {children}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
