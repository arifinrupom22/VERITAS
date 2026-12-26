"use client";

import { Show, UserButton } from "@clerk/nextjs";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b-2 border-foreground/85 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-6">
        <Link
          href="/"
          aria-label={siteConfig.name + " home"}
          className="rounded-md"
          onClick={closeMenu}
        >
          <Logo />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {siteConfig.headerNav.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "link-underline rounded-sm pb-1 font-mono text-[12px] tracking-[0.12em] uppercase transition-colors duration-200",
                  isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Suspense fallback={<div className="h-8 w-40" aria-hidden="true" />}>
            <Show when="signed-out">
              <Button asChild variant="ghost" size="sm">
                <Link href="/sign-in">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/sign-up">Get started</Link>
              </Button>
            </Show>
            <Show when="signed-in">
              <Button asChild variant="ghost" size="sm">
                <Link href="/dashboard">Open workspace</Link>
              </Button>
              <UserButton />
            </Show>
          </Suspense>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <Suspense fallback={null}>
            <Show when="signed-in">
              <UserButton />
            </Show>
          </Suspense>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex size-10 items-center justify-center rounded-md text-foreground transition-colors duration-200 outline-none hover:bg-elevated focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            {menuOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div
          id="mobile-navigation"
          className="animate-fade-in border-t border-foreground/20 bg-background/95 backdrop-blur-md md:hidden"
        >
          <nav aria-label="Mobile" className="mx-auto w-full max-w-6xl space-y-1 px-6 py-4">
            {siteConfig.headerNav.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "block rounded-md px-3 py-2.5 font-mono text-xs tracking-[0.12em] uppercase transition-colors duration-200",
                    isActive
                      ? "bg-elevated font-medium text-foreground"
                      : "text-muted-foreground hover:bg-elevated hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-3 border-t border-foreground/20 pt-4">
              <Suspense fallback={null}>
                <Show when="signed-out">
                  <div className="grid grid-cols-2 gap-3">
                    <Button asChild variant="secondary">
                      <Link href="/sign-in" onClick={closeMenu}>
                        Log in
                      </Link>
                    </Button>
                    <Button asChild>
                      <Link href="/sign-up" onClick={closeMenu}>
                        Get started
                      </Link>
                    </Button>
                  </div>
                </Show>
                <Show when="signed-in">
                  <Button asChild className="w-full">
                    <Link href="/dashboard" onClick={closeMenu}>
                      Open workspace
                    </Link>
                  </Button>
                </Show>
              </Suspense>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
