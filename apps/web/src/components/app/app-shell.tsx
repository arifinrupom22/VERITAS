"use client";

import { UserButton } from "@clerk/nextjs";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

import {
  NotificationsMenu,
  ProjectSwitcher,
  TopbarSearch,
} from "@/components/app/topbar-menus";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useProjects } from "@/components/projects/projects-provider";
import { dashboardNav } from "@/lib/projects/navigation";
import { cn } from "@/lib/utils";

const COLLAPSE_KEY = "veritas.ui.sidebar.collapsed";

/* Sidebar collapse state lives in localStorage; useSyncExternalStore keeps it
   synced without setting React state inside an effect. */
const collapseListeners = new Set<() => void>();

function subscribeCollapse(onChange: () => void) {
  collapseListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    collapseListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getCollapseSnapshot(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

function setCollapsePreference(next: boolean) {
  try {
    window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
  } catch {
    // Storage can be blocked; keep working for this session.
  }
  collapseListeners.forEach((listener) => listener());
}

function NavLinks({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="space-y-1">
      {dashboardNav.map((item) => {
        const isActive = item.isActive(pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            aria-label={collapsed ? item.label : undefined}
            title={collapsed ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors duration-200",
              collapsed && "justify-center px-0",
              isActive
                ? "bg-primary/15 font-medium text-foreground ring-1 ring-primary/25"
                : "text-muted-foreground hover:bg-elevated hover:text-foreground",
            )}
          >
            <Icon
              className={cn("size-4 shrink-0", isActive ? "text-primary" : undefined)}
              aria-hidden="true"
            />
            {collapsed ? null : <span>{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBody({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const { projects, status } = useProjects();
  const activeCount = projects.filter((project) => project.status === "active").length;

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-16 items-center border-b border-border/70 px-4",
          collapsed && "justify-center px-0",
        )}
      >
        <Link
          href="/dashboard"
          aria-label="VERITAS dashboard"
          className="rounded-lg"
          onClick={onNavigate}
        >
          <Logo wordmark={!collapsed} />
        </Link>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {collapsed ? null : (
          <p className="px-3 font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
            Workspace
          </p>
        )}
        <NavLinks collapsed={collapsed} onNavigate={onNavigate} />
      </div>

      {collapsed ? null : (
        <div className="space-y-1 border-t border-border/70 px-4 py-4 text-xs leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">Workspace</p>
          <p aria-live="polite">
            {status === "ready"
              ? `${activeCount} active ${activeCount === 1 ? "project" : "projects"} · stored on the API`
              : status === "loading"
                ? "Loading projects…"
                : "Project storage unavailable"}
          </p>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeCollapse, getCollapseSnapshot, () => false);
  // The drawer records the route it was opened on, so any navigation closes it
  // without a state-setting effect.
  const [mobileOpenOnPath, setMobileOpenOnPath] = useState<string | null>(null);
  const mobileOpen = mobileOpenOnPath === pathname;

  // Close the mobile drawer with Escape.
  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpenOnPath(null);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main-content"
        className="sr-only z-[70] rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 border-r border-border/70 bg-surface/60 transition-[width] duration-200 lg:block",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <SidebarBody collapsed={collapsed} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
          <div
            className="absolute inset-0 bg-background/75 backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => setMobileOpenOnPath(null)}
          />
          <div
            id="mobile-dashboard-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Dashboard navigation"
            className="relative flex h-full w-72 max-w-[85vw] animate-slide-up flex-col border-r border-border/70 bg-surface shadow-elevated"
          >
            <button
              type="button"
              onClick={() => setMobileOpenOnPath(null)}
              aria-label="Close navigation menu"
              className="absolute top-3.5 right-3 inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-200 outline-none hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <SidebarBody onNavigate={() => setMobileOpenOnPath(null)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-border/70 bg-background/85 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpenOnPath(pathname)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-dashboard-navigation"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-foreground transition-colors duration-200 outline-none hover:bg-elevated focus-visible:ring-2 focus-visible:ring-ring/60 lg:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>

          <Link
            href="/dashboard"
            aria-label="VERITAS dashboard"
            className="shrink-0 rounded-lg lg:hidden"
          >
            <Logo wordmark={false} />
          </Link>

          <TopbarSearch />

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <ProjectSwitcher />
            <NotificationsMenu />
            <UserButton />
          </div>
        </header>

        <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-7xl space-y-6">{children}</div>
        </main>

        <footer className="border-t border-border/70 px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 VERITAS.</p>
            <p>
              Projects, connections and evaluation runs are stored on the VERITAS API server.
              Connection secrets are encrypted at rest.
            </p>
          </div>
        </footer>
      </div>

      {/* Desktop collapse toggle lives outside the aside so it is always reachable. */}
      <Button
        type="button"
        variant="secondary"
        size="icon"
        onClick={() => setCollapsePreference(!collapsed)}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!collapsed}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="fixed bottom-4 left-4 z-40 hidden size-9 lg:inline-flex"
      >
        {collapsed ? (
          <PanelLeftOpen className="size-4" aria-hidden="true" />
        ) : (
          <PanelLeftClose className="size-4" aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
