import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";

import { NewProjectView } from "@/components/projects/new-project-view";

export const metadata: Metadata = {
  title: "New project",
  description: "Create a new VERITAS AI application project.",
};

export default async function NewProjectPage() {
  await auth.protect();

  return <NewProjectView />;
}
