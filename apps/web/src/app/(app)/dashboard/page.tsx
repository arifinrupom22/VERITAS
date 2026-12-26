import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";

import { DashboardView } from "@/components/dashboard/dashboard-view";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "VERITAS dashboard with projects and metrics recorded from real evaluation runs.",
};

export default async function DashboardPage() {
  await auth.protect();

  return <DashboardView />;
}
