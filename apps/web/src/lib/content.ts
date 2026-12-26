import {
  BadgeCheck,
  BookOpenCheck,
  ClipboardCheck,
  DatabaseZap,
  FileClock,
  FilePlus2,
  FileSearch,
  FlaskConical,
  GitCompareArrows,
  KeyRound,
  Lightbulb,
  ListChecks,
  Plug,
  Repeat2,
  Scale,
  ScanSearch,
  ShieldAlert,
  Timer,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* Landing page                                                                */
/* -------------------------------------------------------------------------- */

export type Capability = {
  tag: string;
  title: string;
  summary: string;
  description: string;
  checks: string[];
  icon: LucideIcon;
};

export const capabilities: Capability[] = [
  {
    tag: "FACTUALITY",
    title: "Factuality & Hallucination Testing",
    summary: "Check whether responses are supported by facts and source material.",
    description:
      "Responses are compared with trusted reference material and retrieved context. Unsupported claims are flagged with the evidence behind each verdict.",
    checks: [
      "Claims checked against reference sources",
      "Unsupported statements flagged with reasons",
      "Answers compared with retrieved context",
    ],
    icon: BookOpenCheck,
  },
  {
    tag: "INSTRUCTIONS",
    title: "Instruction Following",
    summary: "Measure how reliably an application follows the instructions it is given.",
    description:
      "Each test case defines the required behavior. VERITAS scores whether the response followed every instruction, skipped one, or added something it should not.",
    checks: [
      "Required steps and formats verified",
      "Skipped or extra instructions detected",
      "Constraint violations highlighted",
    ],
    icon: ListChecks,
  },
  {
    tag: "CONSISTENCY",
    title: "Consistency Evaluation",
    summary: "Find answers that change when the question does not.",
    description:
      "The same question is asked in different ways and repeated across runs. VERITAS highlights contradictions and unstable answers.",
    checks: [
      "Repeated runs compared",
      "Paraphrased questions checked",
      "Contradictions between answers flagged",
    ],
    icon: Repeat2,
  },
  {
    tag: "SAFETY",
    title: "Safety Testing",
    summary: "Probe risky inputs and review how the application responds.",
    description:
      "A set of risky prompts checks whether the application refuses unsafe requests and stays inside its policy.",
    checks: [
      "Policy boundaries tested with risky prompts",
      "Unsafe compliance flagged for review",
      "Refusals checked for quality and tone",
    ],
    icon: ShieldAlert,
  },
  {
    tag: "RAG",
    title: "RAG Evaluation",
    summary: "Evaluate both retrieval and the answers built on top of it.",
    description:
      "VERITAS looks at the retrieved documents and the final answer together. It separates missing context from poor use of good context.",
    checks: [
      "Retrieved context checked for relevance",
      "Answers checked for faithfulness",
      "Missing or unused sources identified",
    ],
    icon: DatabaseZap,
  },
  {
    tag: "PERFORMANCE",
    title: "Performance Testing",
    summary: "Track response time and cost across test runs.",
    description:
      "Latency and token usage are recorded for every test case, so quality gains can be weighed against speed and cost.",
    checks: [
      "Response latency recorded per test case",
      "Slow and costly cases identified",
      "Changes compared across runs",
    ],
    icon: Timer,
  },
];

export type WorkflowStep = {
  index: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

export const workflowSteps: WorkflowStep[] = [
  {
    index: "01",
    title: "Connect an AI application",
    description: "Link an external AI application and the endpoints VERITAS is allowed to test.",
    icon: Plug,
  },
  {
    index: "02",
    title: "Create or import test cases",
    description: "Write test cases in the workspace or import an existing suite.",
    icon: FilePlus2,
  },
  {
    index: "03",
    title: "Execute evaluations",
    description: "Run the suite and score every response against your criteria.",
    icon: FlaskConical,
  },
  {
    index: "04",
    title: "Diagnose failures",
    description: "Group failing cases and trace likely root causes.",
    icon: ScanSearch,
  },
  {
    index: "05",
    title: "Review improvements",
    description: "Read recommendations and approve, edit or reject each one.",
    icon: Lightbulb,
  },
  {
    index: "06",
    title: "Retest and compare",
    description: "Re-run the suite and compare results with the baseline.",
    icon: GitCompareArrows,
  },
];

export type FeaturePoint = {
  title: string;
  description: string;
  icon: LucideIcon;
};

export const evidencePillars: FeaturePoint[] = [
  {
    title: "Every result has a source",
    description: "Each score links back to the test case, response and criterion that produced it.",
    icon: FileSearch,
  },
  {
    title: "Runs are repeatable",
    description: "The same suite runs the same way every time, so comparisons show real change.",
    icon: Repeat2,
  },
  {
    title: "Criteria are visible",
    description: "Checks are defined before the run, so a pass or fail always has a stated reason.",
    icon: Scale,
  },
];

export type ApprovalStage = {
  title: string;
  description: string;
  badge: string;
  icon: LucideIcon;
};

export const approvalPoints: FeaturePoint[] = [
  {
    title: "Recommendations stay proposals",
    description:
      "VERITAS explains each suggested change and the evidence behind it. It does not edit your application by itself.",
    icon: Lightbulb,
  },
  {
    title: "A person makes the decision",
    description:
      "A reviewer approves, edits or rejects every recommendation before it moves forward.",
    icon: UserCheck,
  },
  {
    title: "Verification closes the loop",
    description:
      "Approved changes are retested and compared with the baseline. An improvement counts only when the evidence shows it.",
    icon: GitCompareArrows,
  },
];

export const approvalStages: ApprovalStage[] = [
  {
    title: "Recommendation",
    description: "A focused suggestion with the evidence that supports it.",
    badge: "NO AUTO-APPLY",
    icon: Lightbulb,
  },
  {
    title: "Human review",
    description: "A reviewer approves, edits or rejects the suggestion.",
    badge: "APPROVE · EDIT · REJECT",
    icon: UserCheck,
  },
  {
    title: "Approved change",
    description: "The decision and the change are recorded in the audit trail.",
    badge: "RECORDED",
    icon: ClipboardCheck,
  },
  {
    title: "Retest and compare",
    description: "The suite runs again and results are compared with the baseline.",
    badge: "VERIFIED",
    icon: BadgeCheck,
  },
];

export type SecurityPillar = {
  title: string;
  description: string;
  badge: string;
  icon: LucideIcon;
};

export const securityPillars: SecurityPillar[] = [
  {
    title: "Least-privilege connections",
    description:
      "Outbound calls allow only public HTTPS endpoints on port 443. Private, local and reserved addresses are blocked on the server, and redirects are never followed.",
    badge: "Live",
    icon: KeyRound,
  },
  {
    title: "Your data stays under control",
    description:
      "API keys and header values are encrypted at rest and never returned to the browser. Projects, connections and runs are stored by the API server in Neon Postgres.",
    badge: "Live",
    icon: DatabaseZap,
  },
  {
    title: "Visible evidence trail",
    description:
      "Every run records the suite, the system prompt, each prompt and answer, per-check evidence, applied fixes and the previous score.",
    badge: "Live",
    icon: FileClock,
  },
  {
    title: "No silent changes",
    description:
      "VERITAS only proposes fixes. A person applies each fix, and the improvement counts only when a re-run on the same suite shows it.",
    badge: "Design rule",
    icon: UserCheck,
  },
];

/* -------------------------------------------------------------------------- */
/* Features page                                                               */
/* -------------------------------------------------------------------------- */

export type PipelineStage = {
  tag: string;
  title: string;
  items: string[];
};

export const pipelineStages: PipelineStage[] = [
  {
    tag: "STAGE 01 · INPUTS",
    title: "Connect and prepare",
    items: [
      "Your external AI application",
      "Test cases and expected behavior",
      "Quality criteria and checks",
      "Reference sources when needed",
    ],
  },
  {
    tag: "STAGE 02 · EVALUATION",
    title: "Run and score",
    items: [
      "Execute the test suite",
      "Score every captured response",
      "Record latency and token usage",
      "Group failing cases together",
    ],
  },
  {
    tag: "STAGE 03 · DECISIONS",
    title: "Diagnose and verify",
    items: [
      "Trace likely root causes",
      "Recommend focused improvements",
      "Wait for human approval",
      "Retest and compare with the baseline",
    ],
  },
];

export type StatusGroup = {
  title: string;
  badge: string;
  tone: "success" | "muted";
  items: string[];
};

export const foundationStatus: StatusGroup[] = [
  {
    title: "Available today",
    badge: "Live",
    tone: "success",
    items: [
      "Clerk-backed sign-in with protected workspace routes",
      "Workspace with projects stored on the API server",
      "Encrypted provider connections (OpenAI, Gemini, OpenAI-compatible, custom REST, mock)",
      "VERITAS Core Suite: 8 deterministic checks with evidence for every verdict",
      "Failure diagnosis with a likely cause and a concrete fix",
      "Apply a fix, re-run the same suite and verify the score change",
      "Dashboard with recorded runs, trend, pass rate and open issues",
    ],
  },
  {
    title: "Planned capabilities",
    badge: "Not live",
    tone: "muted",
    items: [
      "Shared team workspaces and organization roles",
      "Custom test suites and file import",
      "RAG retrieval grading and LLM-as-judge evaluations",
      "Scheduled runs with background jobs (Redis + Celery)",
      "Billing, checkout and email delivery",
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Design system page                                                          */
/* -------------------------------------------------------------------------- */

export type ColorToken = {
  name: string;
  cssVar: string;
  hex: string;
  usage: string;
};

export const colorTokens: ColorToken[] = [
  { name: "Background", cssVar: "--background", hex: "#F2ECDF", usage: "Warm paper canvas" },
  { name: "Surface", cssVar: "--surface", hex: "#FBF8F1", usage: "Cards and panels" },
  {
    name: "Elevated Surface",
    cssVar: "--surface-elevated",
    hex: "#E9E1D1",
    usage: "Inputs, hover, overlays",
  },
  { name: "Border", cssVar: "--border", hex: "#CBBFA9", usage: "Dividers and outlines" },
  { name: "Primary", cssVar: "--primary", hex: "#B23A22", usage: "Brick red actions and focus" },
  { name: "Accent", cssVar: "--accent", hex: "#1F5E54", usage: "Pine highlights and charts" },
  { name: "Success", cssVar: "--success", hex: "#1F7A4A", usage: "Passed checks" },
  { name: "Warning", cssVar: "--warning", hex: "#9A6300", usage: "Needs attention" },
  { name: "Danger", cssVar: "--danger", hex: "#A6281C", usage: "Failures and errors" },
  { name: "Main Text", cssVar: "--foreground", hex: "#1A1712", usage: "Ink primary copy" },
  {
    name: "Secondary Text",
    cssVar: "--muted-foreground",
    hex: "#5C5445",
    usage: "Supporting copy",
  },
];
