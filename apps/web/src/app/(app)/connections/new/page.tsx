import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";

import { NewConnectionView } from "@/components/connections/new-connection-view";

export const metadata: Metadata = {
  title: "New connection",
  description: "Add an AI provider connection to VERITAS.",
};

export default async function NewConnectionPage() {
  await auth.protect();

  return <NewConnectionView />;
}
