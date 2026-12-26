import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  className?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn("max-w-2xl space-y-3", align === "center" && "mx-auto text-center", className)}
    >
      <p
        className={cn(
          "flex items-center gap-2.5 font-mono text-[11px] tracking-[0.22em] text-primary uppercase",
          align === "center" && "justify-center",
        )}
      >
        <span className="h-px w-6 bg-primary/70" aria-hidden="true" />
        {eyebrow}
      </p>
      <h2 className="font-display text-3xl leading-[1.08] tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      {description ? (
        <p className="max-w-xl leading-relaxed text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
}
