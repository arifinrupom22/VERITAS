import { Check, CircleDashed, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { foundationStatus } from "@/lib/content";

import { SectionHeading } from "./section-heading";

export function FoundationStatus() {
  return (
    <section id="status" className="scroll-mt-20">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <SectionHeading
          eyebrow="Current status"
          title="What is live today, and what is planned"
          description="VERITAS reports only what is real. These lists show which parts of the platform exist today and which parts come in later phases."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {foundationStatus.map((group) => (
            <Card key={group.title} className={group.tone === "success" ? "border-success/25" : ""}>
              <CardHeader className="gap-3">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle>{group.title}</CardTitle>
                  <Badge variant={group.tone === "success" ? "success" : "secondary"}>
                    {group.badge}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {group.items.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm">
                      {group.tone === "success" ? (
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-success/12 text-success">
                          <Check className="size-3" aria-hidden="true" />
                        </span>
                      ) : (
                        <CircleDashed
                          className="mt-0.5 size-4 shrink-0 text-muted-foreground/70"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          group.tone === "success" ? "text-foreground" : "text-muted-foreground"
                        }
                      >
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}

          <Card className="border-t-2 border-t-primary border-foreground/25 shadow-lift">
            <CardHeader className="gap-3">
              <span className="flex size-11 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
                <ShieldCheck className="size-5" aria-hidden="true" />
              </span>
              <CardTitle>Real backend, no fake metrics</CardTitle>
              <CardDescription>
                Projects, connections and evaluation runs are stored by the FastAPI service in
                Neon Postgres. Every dashboard number comes from recorded runs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Core API endpoints used by the app:
              </p>
              <pre className="overflow-x-auto rounded-md border border-border bg-elevated/60 p-3 font-mono text-[11px] leading-relaxed">
                <code>
                  <span className="text-success">POST</span> /api/v1/evaluations/runs{"\n"}
                  <span className="text-success">POST</span>{" "}
                  /api/v1/evaluations/runs/&#123;id&#125;/apply-fix
                </code>
              </pre>
              <p className="text-xs leading-relaxed text-muted-foreground">
                API keys and header values are encrypted at rest and never returned to the browser.
                The mock connection uses a clearly labelled simulated model; all other results come
                from the connected provider.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
