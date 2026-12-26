import { FolderKanban, LayoutDashboard, Plug, Plus } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type DashboardNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

export const dashboardNav: DashboardNavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === "/dashboard",
  },
  {
    label: "Projects",
    href: "/projects",
    icon: FolderKanban,
    isActive: (pathname) =>
      pathname === "/projects" ||
      (pathname.startsWith("/projects/") && pathname !== "/projects/new"),
  },
  {
    label: "New project",
    href: "/projects/new",
    icon: Plus,
    isActive: (pathname) => pathname === "/projects/new",
  },
  {
    label: "Connections",
    href: "/connections",
    icon: Plug,
    isActive: (pathname) =>
      pathname === "/connections" || pathname.startsWith("/connections/"),
  },
];
