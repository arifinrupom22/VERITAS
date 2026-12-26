import { ArrowLeft, BadgeCheck, GitCompareArrows, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site-config";

const highlights = [
  {
    icon: ShieldCheck,
    title: "Evidence-backed results",
    description: "Every score is tied to a test case, a response and a stated criterion.",
  },
  {
    icon: BadgeCheck,
    title: "Human approval",
    description: "Recommendations wait for a person to approve, edit or reject them.",
  },
  {
    icon: GitCompareArrows,
    title: "Verified improvements",
    description: "Fixes are retested and compared with the baseline before they count.",
  },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border/70">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-6">
          <Link href="/" aria-label="VERITAS home" className="rounded-lg">
            <Logo />
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <ArrowLeft />
              Back to home
            </Link>
          </Button>
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden">
        <div className="relative mx-auto grid w-full max-w-6xl items-start gap-12 px-6 py-10 md:py-16 lg:grid-cols-[1fr_minmax(0,480px)] lg:gap-16">
          <aside className="hidden space-y-8 lg:block lg:pt-4">
            <div className="space-y-4">
              <Badge variant="default" className="gap-2 px-3 py-1">
                <span className="size-1.5 animate-pulse-soft rounded-full bg-primary" />
                Secure workspace access
              </Badge>
              <h2 className="text-3xl leading-tight font-semibold tracking-tight text-balance">
                Test. Diagnose.
                <span className="block text-gradient">Improve. Verify.</span>
              </h2>
              <p className="max-w-md leading-relaxed text-muted-foreground">
                VERITAS helps teams evaluate AI applications, understand failures and validate
                improvements with evidence.
              </p>
            </div>

            <ul className="space-y-5">
              {highlights.map((item) => (
                <li key={item.title} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/15">
                    <item.icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <p className="font-mono text-xs text-muted-foreground">
              Every workspace route requires a signed-in Clerk session.
            </p>
          </aside>

          <div className="mx-auto flex w-full max-w-md justify-center lg:pt-2">{children}</div>
        </div>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-6 text-xs text-muted-foreground">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 VERITAS. All rights reserved.</p>
            <p className="font-mono">Protected workspace · Clerk sign-in</p>
          </div>
          <p>{siteConfig.legalNotice}</p>
        </div>
      </footer>
    </div>
  );
}
