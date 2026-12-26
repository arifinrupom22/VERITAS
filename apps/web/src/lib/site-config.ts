export const siteConfig = {
  name: "VERITAS",
  tagline: "AI Testing, Diagnosis and Improvement Platform",
  positioning: "Test. Diagnose. Improve. Verify.",
  description:
    "VERITAS helps teams evaluate AI applications, identify reliability issues, understand failures, and validate improvements with evidence-backed testing.",
  version: "0.1.0",
  phase: "Phase 04 — Evaluations, diagnosis and verified fixes",
  legalNotice: "Terms of Service and Privacy Policy are not published yet.",
  headerNav: [
    { label: "Features", href: "/features" },
    { label: "Pricing", href: "/pricing" },
  ],
  footerNav: [
    {
      title: "Product",
      links: [
        { label: "Features", href: "/features" },
        { label: "Pricing", href: "/pricing" },
        { label: "How it works", href: "/#how-it-works" },
        { label: "Evidence", href: "/#evidence" },
      ],
    },
    {
      title: "Platform",
      links: [
        { label: "Capabilities", href: "/features#capabilities" },
        { label: "Evaluation loop", href: "/features#evaluation-loop" },
        { label: "Human approval", href: "/#approval" },
        { label: "Security & privacy", href: "/#security" },
      ],
    },
    {
      title: "Account",
      links: [
        { label: "Log in", href: "/sign-in" },
        { label: "Create account", href: "/sign-up" },
        { label: "Open workspace", href: "/dashboard" },
      ],
    },
    {
      title: "Resources",
      links: [
        { label: "Current status", href: "/features#status" },
        { label: "Design system", href: "/design-system" },
        { label: "Back to top", href: "/" },
      ],
    },
  ],
} as const;

export type SiteNavItem = (typeof siteConfig.headerNav)[number];
export type SiteFooterGroup = (typeof siteConfig.footerNav)[number];
