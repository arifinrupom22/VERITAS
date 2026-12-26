"use client";

import {
  Bell,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  FolderKanban,
  Plus,
  Search,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { usePopover } from "@/hooks/use-popover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useProjects } from "@/components/projects/projects-provider";
import { cn } from "@/lib/utils";

const panelClass =
  "absolute right-0 top-[calc(100%+8px)] z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-2 shadow-elevated";

const triggerClass =
  "inline-flex h-10 items-center gap-2 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors duration-200 outline-none hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60";

/** Global project search. Submitting opens the projects page with the query. */
export function TopbarSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/projects?q=${encodeURIComponent(trimmed)}` : "/projects");
  }

  return (
    <>
      <form
        role="search"
        onSubmit={handleSubmit}
        className="hidden min-w-0 flex-1 md:block md:max-w-xs"
      >
        <label htmlFor="global-project-search" className="sr-only">
          Search projects
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="global-project-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search projects…"
            className="h-10 w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-sm text-foreground transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/25"
          />
        </div>
      </form>
      <Link
        href="/projects"
        aria-label="Search projects"
        className="inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-200 outline-none hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 md:hidden"
      >
        <Search className="size-5" aria-hidden="true" />
      </Link>
    </>
  );
}

/** Dropdown that lists projects and links to the current one, all projects and create. */
export function ProjectSwitcher() {
  const { projects, status } = useProjects();
  const pathname = usePathname();
  const popover = usePopover();

  const activeProjects = projects.filter((project) => project.status === "active");
  const currentProject = projects.find((project) => pathname === `/projects/${project.id}`);
  const label =
    status === "loading"
      ? "Loading…"
      : status === "error"
        ? "Projects unavailable"
        : currentProject
          ? currentProject.name
          : "Select project";

  return (
    <div {...popover.containerProps} className="relative hidden lg:block">
      <button
        {...popover.triggerProps}
        type="button"
        onClick={popover.toggle}
        aria-expanded={popover.open}
        aria-haspopup="true"
        aria-controls={popover.panelId}
        className={cn(triggerClass, "max-w-52")}
      >
        <FolderKanban className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate text-foreground">{label}</span>
        <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
      </button>

      {popover.open ? (
        <div id={popover.panelId} className={panelClass}>
          <p className="px-2 py-1.5 font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
            Project switcher
          </p>
          {status === "loading" ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">Loading projects…</p>
          ) : status === "error" ? (
            <p className="px-2 py-3 text-sm text-danger">Projects could not be loaded.</p>
          ) : activeProjects.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              No active projects yet. Create one to see it here.
            </p>
          ) : (
            <ul className="max-h-64 space-y-0.5 overflow-y-auto">
              {activeProjects.map((project) => (
                <li key={project.id}>
                  <Link
                    href={`/projects/${project.id}`}
                    onClick={() => popover.setOpen(false)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm transition-colors duration-150 hover:bg-elevated",
                      currentProject?.id === project.id
                        ? "bg-elevated text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className="truncate">{project.name}</span>
                    {currentProject?.id === project.id ? (
                      <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 space-y-0.5 border-t border-border/70 pt-2">
            <Link
              href="/projects"
              onClick={() => popover.setOpen(false)}
              className="block rounded-lg px-2 py-2 text-sm text-muted-foreground transition-colors duration-150 hover:bg-elevated hover:text-foreground"
            >
              All projects
            </Link>
            <Link
              href="/projects/new"
              onClick={() => popover.setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-primary transition-colors duration-150 hover:bg-elevated"
            >
              <Plus className="size-4" aria-hidden="true" />
              New project
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const sampleNotifications = [
  {
    id: "note-1",
    title: "Sample notification",
    body: "An evaluation run for Support Assistant needs review.",
    icon: CircleAlert,
    tone: "text-warning",
  },
  {
    id: "note-2",
    title: "Sample notification",
    body: "Release Notes Writer finished a sample check with no failures.",
    icon: CircleCheck,
    tone: "text-success",
  },
];

/** Notification menu. Entries are labeled sample data because no event backend exists. */
export function NotificationsMenu() {
  const popover = usePopover();
  const [seen, setSeen] = useState(false);

  return (
    <div {...popover.containerProps} className="relative">
      <button
        {...popover.triggerProps}
        type="button"
        onClick={popover.toggle}
        aria-label={
          seen
            ? "Notifications"
            : `Notifications, ${sampleNotifications.length} unread sample items`
        }
        aria-expanded={popover.open}
        aria-haspopup="true"
        aria-controls={popover.panelId}
        className={cn(triggerClass, "relative px-2.5")}
      >
        <Bell className="size-5" aria-hidden="true" />
        {!seen ? (
          <span
            className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground"
            aria-hidden="true"
          >
            {sampleNotifications.length}
          </span>
        ) : null}
      </button>

      {popover.open ? (
        <div id={popover.panelId} className={panelClass}>
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
              Notifications
            </p>
            <Badge variant="warning">Sample data</Badge>
          </div>
          <ul className="space-y-0.5">
            {sampleNotifications.map((note) => {
              const Icon = note.icon;
              return (
                <li key={note.id} className="flex gap-3 rounded-lg px-2 py-2">
                  <Icon className={cn("mt-0.5 size-4 shrink-0", note.tone)} aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">{note.title}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">{note.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-1 border-t border-border/70 px-2 pt-2 text-xs leading-relaxed text-muted-foreground">
            Notifications are development mock data. No real alerts are sent yet.
          </p>
          <button
            type="button"
            onClick={() => setSeen(true)}
            className="mt-2 w-full rounded-lg px-2 py-2 text-left text-xs text-primary transition-colors duration-150 outline-none hover:bg-elevated focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Mark sample items as read
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Shared primary action used on empty and error states in the dashboard area. */
export function NewProjectButton({ label = "New project" }: { label?: string }) {
  return (
    <Button asChild>
      <Link href="/projects/new">
        <Plus />
        {label}
      </Link>
    </Button>
  );
}
