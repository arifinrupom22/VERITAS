import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to your VERITAS workspace with Clerk.",
};

export default function SignInPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading sign in…</p>}>
      <SignIn />
    </Suspense>
  );
}
