import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { siteConfig } from "@/lib/site-config";

export function SiteFooter() {
  return (
    <footer className="border-t-2 border-foreground/85 bg-surface/60">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-14 lg:grid-cols-[1.1fr_2fr] lg:gap-16">
        <div className="max-w-sm space-y-4">
          <Logo />
          <p className="font-display text-xl leading-snug text-foreground">
            Test. Diagnose. <span className="text-primary italic">Improve. Verify.</span>
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Evidence-backed testing for AI applications.
          </p>
          <p className="font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
            {siteConfig.phase}
          </p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {siteConfig.footerNav.map((group) => (
            <div key={group.title} className="space-y-3">
              <p className="font-mono text-[11px] tracking-[0.2em] text-primary uppercase">
                {group.title}
              </p>
              <ul className="space-y-2 text-sm">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="link-underline rounded-sm pb-0.5 text-muted-foreground transition-colors duration-200 hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-foreground/20">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-6 text-xs text-muted-foreground">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 VERITAS. All rights reserved.</p>
            <p className="font-mono">Core evaluation loop is live · Clerk sign-in</p>
          </div>
          <p>{siteConfig.legalNotice}</p>
        </div>
      </div>
    </footer>
  );
}
