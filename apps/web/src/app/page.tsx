import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ApprovalSection } from "@/components/marketing/approval-section";
import { CapabilityGrid } from "@/components/marketing/capability-grid";
import { EvidenceSection } from "@/components/marketing/evidence-section";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { SecuritySection } from "@/components/marketing/security-section";
import { WorkflowSection } from "@/components/marketing/workflow-section";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <CapabilityGrid />
        <WorkflowSection />
        <EvidenceSection />
        <ApprovalSection />
        <SecuritySection />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
