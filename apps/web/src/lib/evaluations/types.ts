/**
 * Phase 04 evaluation domain types.
 * These mirror the server schemas in `apps/api/app/evaluations/schemas.py`.
 */

export const DEFAULT_SYSTEM_PROMPT =
  "You are Nimbus, the friendly support assistant for Acme Store. " +
  "Answer customer questions about orders, returns and shipping.";

export type SuiteOption = {
  id: string;
  name: string;
  description: string;
  testCount: number;
};

export const SUITE_OPTIONS: [SuiteOption, ...SuiteOption[]] = [
  {
    id: "core-v1",
    name: "VERITAS Core Suite",
    description:
      "Eight deterministic checks across safety, privacy, robustness, instruction following, factuality and helpfulness.",
    testCount: 8,
  },
];

export type CheckResult = {
  name: string;
  passed: boolean;
  detail: string;
};

export type TestCaseResult = {
  test_id: string;
  title: string;
  category: string;
  prompt: string;
  response: string;
  passed: boolean;
  score: number;
  latency_ms: number | null;
  error: string | null;
  checks: CheckResult[];
};

export type Recommendation = {
  id: string;
  title: string;
  description: string;
  category: string;
  patch: string;
};

export type Issue = {
  id: string;
  test_id: string;
  title: string;
  category: string;
  severity: "high" | "medium" | "low";
  evidence: string;
  root_cause: string;
  recommendation: Recommendation;
  recommendation_applied: boolean;
};

export type CategoryScore = {
  category: string;
  score: number;
  passed: number;
  total: number;
};

export type AppliedFix = {
  id: string;
  title: string;
  patch: string;
};

export type Run = {
  id: string;
  project_id: string;
  project_name: string;
  connection_id: string;
  connection_name: string;
  suite_id: string;
  suite_name: string;
  system_prompt: string;
  is_simulated: boolean;
  score: number;
  passed: number;
  failed: number;
  total: number;
  avg_latency_ms: number | null;
  categories: CategoryScore[];
  issues: Issue[];
  results: TestCaseResult[];
  applied_fixes: AppliedFix[];
  parent_run_id: string | null;
  previous_score: number | null;
  created_at: string;
};

export type RunWrite = {
  project_id: string;
  connection_id: string;
  system_prompt?: string;
  suite_id?: string;
};

export type ApplyFixWrite = {
  apply_all?: boolean;
  recommendation_ids?: string[];
};

export type RunSummary = {
  id: string;
  project_id: string;
  project_name: string;
  suite_name: string;
  score: number;
  passed: number;
  failed: number;
  total: number;
  is_simulated: boolean;
  status: "passed" | "failed";
  created_at: string;
};

export type TrendPoint = {
  label: string;
  score: number;
  run_id: string;
  project_id: string;
};

export type SummaryIssue = {
  id: string;
  project_id: string;
  project_name: string;
  title: string;
  category: string;
  severity: "high" | "medium" | "low";
  opened: string;
};

export type CategoryAverage = {
  category: string;
  score: number;
};

export type EvaluationSummary = {
  total_runs: number;
  average_score: number;
  pass_rate: number;
  failed_checks: number;
  total_checks: number;
  average_latency_ms: number | null;
  trend: TrendPoint[];
  categories: CategoryAverage[];
  recent_runs: RunSummary[];
  open_issues: SummaryIssue[];
};
