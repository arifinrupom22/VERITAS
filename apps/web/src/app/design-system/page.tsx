import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Bell,
  FileSearch,
  Inbox,
  LayoutTemplate,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { colorTokens } from "@/lib/content";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Design system",
  description: "Global design tokens and reusable UI primitives for the VERITAS platform.",
};

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-6">
      <div className="max-w-2xl space-y-2">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        <div className="relative overflow-hidden border-b border-border/70">
          <div
            className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_10%,transparent_75%)] opacity-40"
            aria-hidden="true"
          />
          <div className="relative mx-auto w-full max-w-6xl px-6 py-14 md:py-20">
            <Badge variant="accent" className="mb-5 gap-2">
              <LayoutTemplate />
              Design system
            </Badge>
            <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Tokens and primitives for a consistent VERITAS
            </h1>
            <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
              Every screen in VERITAS uses the tokens and components on this page. Change them here,
              and the whole platform stays consistent. Version{" "}
              <span className="font-mono text-xs">{siteConfig.version}</span>
            </p>
          </div>
        </div>

        <div className="mx-auto w-full max-w-6xl space-y-16 px-6 py-14">
          <Section
            title="Color tokens"
            description="Warm paper palette with ink text, brick red actions and pine accents. Use semantic tokens, never raw hex values, in components."
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {colorTokens.map((token) => (
                <div
                  key={token.cssVar}
                  className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4 shadow-soft"
                >
                  <span
                    className="size-12 shrink-0 rounded-lg ring-1 ring-border ring-inset"
                    style={{ backgroundColor: token.hex }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{token.name}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {token.hex} · {token.cssVar}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{token.usage}</p>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Separator />

          <Section
            title="Typography"
            description="Fraunces for display headings. IBM Plex Sans for interface text. IBM Plex Mono for code, identifiers and technical values."
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardDescription className="font-mono text-xs">
                    font-display · Fraunces
                  </CardDescription>
                  <CardTitle className="font-display text-3xl">
                    Clear answers from noisy signals
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm leading-relaxed text-foreground">
                    VERITAS tests responses, scores quality and explains failures in plain language.
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Secondary text stays readable on every surface with accessible contrast.
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription className="font-mono text-xs">
                    font-mono · IBM Plex Mono
                  </CardDescription>
                  <CardTitle className="font-mono text-lg">quality.score = 0.94</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <pre className="overflow-x-auto rounded-lg border border-border bg-background/80 p-4 font-mono text-xs leading-relaxed">
                    <code>
                      <span className="text-muted-foreground">{"// "}run the Core Suite</span>
                      {"\n"}
                      <span className="text-accent">POST</span> /api/v1/evaluations/runs{"\n"}
                      <span className="text-success">201</span> {"{"} score:{" "}
                      <span className="text-warning">50</span>, failed: 4 {"}"}
                    </code>
                  </pre>
                  <p className="text-xs text-muted-foreground">
                    Example response shape. This endpoint is live on the VERITAS API server.
                  </p>
                </CardContent>
              </Card>
            </div>
          </Section>

          <Separator />

          <Section
            title="Buttons and badges"
            description="Buttons use one primary action per view. Badges label status without shouting."
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Button variants</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex flex-wrap gap-3">
                    <Button>
                      <Plus />
                      Primary
                    </Button>
                    <Button variant="secondary">Secondary</Button>
                    <Button variant="outline">Outline</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button variant="success">Approve</Button>
                    <Button variant="danger">
                      <Trash2 />
                      Delete
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button size="sm">Small</Button>
                    <Button size="md">
                      Medium
                      <ArrowRight />
                    </Button>
                    <Button size="lg">Large</Button>
                    <Button size="icon" variant="secondary" aria-label="Notifications">
                      <Bell />
                    </Button>
                    <Button disabled>Disabled</Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Badge variants</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-3">
                  <Badge>Default</Badge>
                  <Badge variant="accent">Accent</Badge>
                  <Badge variant="secondary">Secondary</Badge>
                  <Badge variant="outline">Outline</Badge>
                  <Badge variant="success">Passed</Badge>
                  <Badge variant="warning">Review</Badge>
                  <Badge variant="danger">Failed</Badge>
                </CardContent>
              </Card>
            </div>
          </Section>

          <Separator />

          <Section
            title="Cards and form controls"
            description="Print-like cards with hard offset shadows and clear focus and error states."
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle>Card title</CardTitle>
                    <Badge variant="success">Ready</Badge>
                  </div>
                  <CardDescription>
                    Cards group related content. The header, content and footer keep 24px padding.
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  Use <span className="font-medium text-foreground">CardFooter</span> for actions.
                </CardContent>
                <CardFooter>
                  <Button variant="secondary" size="sm">
                    Secondary action
                  </Button>
                  <Button size="sm">Primary action</Button>
                </CardFooter>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Input states</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="ds-name" className="text-sm font-medium">
                      Workspace name
                    </label>
                    <Input id="ds-name" placeholder="e.g. Support assistant" />
                    <p className="text-xs text-muted-foreground">
                      Use a name your team will recognize.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="ds-error" className="text-sm font-medium">
                      Endpoint URL
                    </label>
                    <Input id="ds-error" defaultValue="not-a-url" aria-invalid="true" />
                    <p className="text-xs text-danger">
                      Enter a valid URL that starts with https://
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </Section>

          <Separator />

          <Section
            title="Loading, empty and error states"
            description="Every data view must handle all three states. Components below are ready to use."
          >
            <div className="grid gap-5 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Loading</CardTitle>
                  <CardDescription>Skeleton</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="mt-5 h-24 w-full rounded-lg" />
                </CardContent>
              </Card>

              <div className="space-y-3">
                <EmptyState
                  icon={Inbox}
                  title="No test runs yet"
                  description="Connect an application and start a test run to see results here."
                  className="h-full"
                />
              </div>

              <div className="space-y-3">
                <ErrorState
                  title="Could not load results"
                  description="The service did not respond. Check your connection and try again."
                  icon={FileSearch}
                  action={
                    <Button variant="secondary" size="sm">
                      <RefreshCw />
                      Try again
                    </Button>
                  }
                  className="h-full"
                />
              </div>
            </div>
          </Section>

          <Separator />

          <Section
            title="Motion"
            description="Motion supports the content, runs only on the client and turns off when the user asks for less."
          >
            <div className="grid gap-5 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <Sparkles className="size-5 text-primary" aria-hidden="true" />
                  <CardTitle className="text-sm">Scroll reveal</CardTitle>
                  <CardDescription>
                    Sections and card grids fade in and rise 18px when they enter the viewport, with
                    a short stagger between cards. The hero uses CSS entrance motion.
                  </CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <RefreshingIcon />
                  <CardTitle className="text-sm">Ticker, seal and charts</CardTitle>
                  <CardDescription>
                    The workflow ticker loops seamlessly and pauses on hover. The hero seal rotates
                    slowly. Charts draw in once and respect the motion preference.
                  </CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <Bell className="size-5 text-primary" aria-hidden="true" />
                  <CardTitle className="text-sm">Reduced motion</CardTitle>
                  <CardDescription>
                    <span className="font-mono text-xs">prefers-reduced-motion</span> turns off
                    animations, reveal transitions and smooth scrolling across the site.
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </Section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

function RefreshingIcon() {
  return <RefreshCw className="size-5 text-primary" aria-hidden="true" />;
}
