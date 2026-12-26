/**
 * Illustrative pricing data for the pricing page.
 * These plans, prices, limits and inclusions are placeholders and not an offer.
 */

export type PricingTier = {
  id: string;
  name: string;
  tagline: string;
  price: string;
  priceNote: string;
  description: string;
  features: string[];
  ctaLabel: string;
  highlighted?: boolean;
  badge?: string;
};

export const pricingTiers: PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "For trying the basics on one application.",
    price: "$0",
    priceNote: "Illustrative price",
    description: "A simple starting point for individuals and small teams.",
    features: [
      "1 AI application connection",
      "Factuality and instruction-following checks",
      "Manual test case creation",
      "Run history for one workspace",
      "Community support",
    ],
    ctaLabel: "Choose Starter",
  },
  {
    id: "professional",
    name: "Professional",
    tagline: "For product teams that test before every release.",
    price: "$49",
    priceNote: "Illustrative price · per month",
    description: "The full evaluation loop for teams that ship AI features often.",
    features: [
      "Up to 5 AI application connections",
      "All six evaluation types",
      "Failure diagnosis and improvement recommendations",
      "Human approval workflow",
      "Retest and baseline comparison",
      "Standard support",
    ],
    ctaLabel: "Choose Professional",
    highlighted: true,
    badge: "Recommended for teams",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "For organizations with many products and strict controls.",
    price: "Custom",
    priceNote: "Illustrative price",
    description: "Organization-wide quality management with custom criteria.",
    features: [
      "Organization-wide workspaces",
      "All six evaluation types plus custom criteria",
      "Advanced access controls",
      "Private deployment options",
      "Dedicated onboarding and support",
    ],
    ctaLabel: "Choose Enterprise",
  },
];

export type ComparisonValue = string | boolean;

export type ComparisonRow = {
  feature: string;
  values: [ComparisonValue, ComparisonValue, ComparisonValue];
};

export const pricingComparison: ComparisonRow[] = [
  {
    feature: "AI application connections",
    values: ["1", "Up to 5", "Organization-wide"],
  },
  {
    feature: "Evaluation types",
    values: ["Factuality, instructions", "All six types", "All six types + custom"],
  },
  {
    feature: "Test case management",
    values: ["Manual creation", "Create and import", "Create, import and share"],
  },
  {
    feature: "Failure diagnosis",
    values: [false, true, true],
  },
  {
    feature: "Improvement recommendations",
    values: [false, true, true],
  },
  {
    feature: "Human approval workflow",
    values: [false, true, true],
  },
  {
    feature: "Retest and baseline comparison",
    values: ["Basic", true, true],
  },
  {
    feature: "Audit trail",
    values: [false, true, true],
  },
  {
    feature: "Support",
    values: ["Community", "Standard", "Dedicated"],
  },
];

export type FaqItem = {
  question: string;
  answer: string;
};

export const pricingFaq: FaqItem[] = [
  {
    question: "Is this pricing final?",
    answer:
      "No. All plans, prices and limits on this page are illustrative. They show how VERITAS may be packaged and are not an offer.",
  },
  {
    question: "Can I buy a plan now?",
    answer:
      "No. Checkout, payment processing and subscriptions are not built yet. Every plan button opens the sign-up page.",
  },
  {
    question: "What is included today?",
    answer:
      "The public website, Clerk-backed sign-in, the workspace with projects, encrypted provider connections, the VERITAS Core Suite, failure diagnosis, verified re-runs and the recorded-run dashboard. Billing and paid plans are not built yet.",
  },
  {
    question: "Will every plan include every evaluation type?",
    answer:
      "That is not decided yet. The comparison above shows one possible packaging, and it may change before plans are released.",
  },
];
