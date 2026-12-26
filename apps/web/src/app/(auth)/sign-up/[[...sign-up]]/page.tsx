import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your VERITAS account with Clerk.",
};

export default function SignUpPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading sign up…</p>}>
      <SignUp />
    </Suspense>
  );
}
