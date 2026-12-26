import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const AUTH_PATHS = ["/sign-in", "/sign-up"];
const PROTECTED_PATHS = ["/dashboard", "/projects", "/connections"];

function matchesPath(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`);
}

const clerk = clerkMiddleware(
  async (auth, req) => {
    const { pathname } = req.nextUrl;

    if (AUTH_PATHS.some((base) => matchesPath(pathname, base))) {
      const { userId } = await auth();
      if (userId) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
      return;
    }

    if (PROTECTED_PATHS.some((base) => matchesPath(pathname, base))) {
      await auth.protect();
    }
  },
  {
    signInUrl: "/sign-in",
    signUpUrl: "/sign-up",
  },
);

export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  const response = await clerk(request, event);

  if (!(response instanceof Response)) {
    return response;
  }

  // Clerk converts NextResponse.next() into a rewrite to the current URL using a
  // NextURL-normalized loopback hostname (`localhost`). Next.js compares that
  // absolute URL against its internal origin built from the literal bind address
  // (`127.0.0.1`), treats the rewrite as external, and proxies the request back
  // to itself. That fails when the server listens on IPv4 only (and loops on the
  // internal rewrite). Restore the standard "continue" header for same-URL
  // rewrites while keeping Clerk's decorated request headers.
  const rewrite = response.headers.get("x-middleware-rewrite");
  if (rewrite) {
    const url = new URL(rewrite, request.url);
    if (
      url.pathname === request.nextUrl.pathname &&
      url.search === request.nextUrl.search
    ) {
      response.headers.delete("x-middleware-rewrite");
      response.headers.set("x-middleware-next", "1");
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
    // Always run for Clerk-specific frontend API routes
    "/__clerk/(.*)",
  ],
};
