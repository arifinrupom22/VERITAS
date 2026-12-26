import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Info, Minus } from "lucide-react";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { FinalCta } from "@/components/marketing/final-cta";
import { PageHero } from "@/components/marketing/page-hero";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HorizontalScrollRegion } from "@/components/ui/horizontal-scroll-region";
import { pricingComparison, pricingFaq, pricingTiers } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Illustrative VERITAS pricing tiers: Starter, Professional and Enterprise. Plans and prices are placeholders and not an offer.",
};

export default function PricingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        <PageHero
          eyebrow="Pricing · Illustrative"
          title={
            <>
              Plans that can grow
              <span className="block text-gradient">with your AI quality program</span>
            </>
          }
          description="The tiers below show how VERITAS is planned to be packaged. Prices, limits and inclusions are illustrative and not final. Nothing can be purchased yet."
        >
          <Button asChild size="lg">
            <Link href="/sign-up">
              Start Testing
              <ArrowRight />
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link href="/features">Explore Features</Link>
          </Button>
        </PageHero>

        <section className="mx-auto w-full max-w-6xl space-y-8 px-6 py-12 md:py-16">
          <div
            role="note"
            className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm"
          >
            <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <p className="leading-relaxed text-foreground/90">
              <span className="font-medium">Illustrative pricing.</span> Plans, prices and limits
              are placeholders and not an offer. Checkout, payment processing and subscriptions are
              not available. Every plan button opens the signup page.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {pricingTiers.map((tier) => (
              <Card
                key={tier.id}
                className={cn(
                  "h-full",
                  tier.highlighted && "border-primary/45 bg-surface/90 shadow-glow",
                )}
              >
                <CardHeader className="gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-lg">{tier.name}</CardTitle>
                    <Badge variant={tier.highlighted ? "default" : "secondary"}>
                      {tier.badge ?? "Illustrative"}
                    </Badge>
                  </div>
                  <CardDescription>{tier.tagline}</CardDescription>
                  <div className="flex flex-wrap items-end gap-x-3 gap-y-1 pt-1">
                    <span className="text-4xl font-semibold tracking-tight text-foreground">
                      {tier.price}
                    </span>
                    <span className="pb-1 font-mono text-[11px] text-muted-foreground">
                      {tier.priceNote}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-6">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {tier.description}
                  </p>
                  <ul className="space-y-2.5">
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm">
                        <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto space-y-3 pt-2">
                    <Button
                      asChild
                      variant={tier.highlighted ? "primary" : "secondary"}
                      className="w-full"
                    >
                      <Link href="/sign-up">
                        {tier.ctaLabel}
                        <ArrowRight />
                      </Link>
                    </Button>
                    <p className="text-center text-xs text-muted-foreground">
                      No payment is taken. Create an account to open the workspace.
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="border-y border-border/70">
          <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-20">
            <SectionHeading
              eyebrow="Compare plans"
              title="Planned inclusions by tier"
              description="All values below are illustrative. Plan packaging may change before launch."
            />

            <Card className="mt-8 overflow-hidden">
              <HorizontalScrollRegion label="Planned inclusions by tier (scrolls horizontally)">
                <table className="w-full min-w-[680px] text-sm">
                  <caption className="sr-only">
                    Planned inclusions by tier. All values are illustrative.
                  </caption>
                  <thead>
                    <tr className="border-b border-border">
                      <th
                        scope="col"
                        className="px-6 py-4 text-left font-mono text-xs font-medium tracking-widest text-muted-foreground uppercase"
                      >
                        Capability
                      </th>
                      {pricingTiers.map((tier) => (
                        <th
                          key={tier.id}
                          scope="col"
                          className="px-4 py-4 text-left font-semibold text-foreground"
                        >
                          {tier.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pricingComparison.map((row) => (
                      <tr key={row.feature}>
                        <th
                          scope="row"
                          className="px-6 py-3.5 text-left font-normal text-muted-foreground"
                        >
                          {row.feature}
                        </th>
                        {row.values.map((value, valueIndex) => (
                          <td key={valueIndex} className="px-4 py-3.5">
                            {typeof value === "boolean" ? (
                              value ? (
                                <>
                                  <Check className="size-4 text-success" aria-hidden="true" />
                                  <span className="sr-only">Included</span>
                                </>
                              ) : (
                                <>
                                  <Minus
                                    className="size-4 text-muted-foreground/50"
                                    aria-hidden="true"
                                  />
                                  <span className="sr-only">Not included</span>
                                </>
                              )
                            ) : (
                              <span className="text-foreground">{value}</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </HorizontalScrollRegion>
              <p className="border-t border-border/70 px-6 py-3 text-xs text-muted-foreground md:hidden">
                Scroll sideways to see every tier.
              </p>
            </Card>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 py-16 md:py-20">
          <SectionHeading
            eyebrow="Questions"
            title="Before pricing becomes real"
            description="Short answers about the current state of plans and checkout."
          />

          <Card className="mt-8 divide-y divide-border">
            {pricingFaq.map((item) => (
              <details key={item.question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 text-left text-sm font-medium transition-colors duration-200 hover:bg-elevated/50 [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="px-6 pb-5 text-sm leading-relaxed text-muted-foreground">
                  {item.answer}
                </p>
              </details>
            ))}
          </Card>
        </section>

        <FinalCta />
      </main>

      <SiteFooter />
    </div>
  );
}
