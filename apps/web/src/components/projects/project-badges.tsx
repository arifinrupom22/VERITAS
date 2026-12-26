import { Badge } from "@/components/ui/badge";
import type { Environment, Project } from "@/lib/projects/types";

const environmentVariant: Record<Environment, "default" | "accent" | "secondary"> = {
  Development: "secondary",
  Staging: "accent",
  Production: "default",
};

export function EnvironmentBadge({ environment }: { environment: Environment }) {
  return <Badge variant={environmentVariant[environment]}>{environment}</Badge>;
}

export function ProjectStatusBadge({ project }: { project: Project }) {
  return project.status === "archived" ? (
    <Badge variant="secondary">Archived</Badge>
  ) : (
    <Badge variant="success">Active</Badge>
  );
}

export function SampleBadge() {
  return (
    <Badge variant="warning" title="Sample project created on first launch">
      Sample
    </Badge>
  );
}
