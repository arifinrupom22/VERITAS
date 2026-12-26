/**
 * Phase 03 connection domain types and provider metadata.
 *
 * The metadata here mirrors the server adapter registry in
 * `apps/api/app/connections/adapters.py`. The server remains the source of
 * truth: it re-validates every value and applies the same defaults.
 */

export const PROVIDERS = ["openai", "gemini", "openai_compatible", "custom_rest", "mock"] as const;
export type ProviderId = (typeof PROVIDERS)[number];

export const AUTH_TYPES = ["bearer", "api_key_header", "query_param", "none"] as const;
export type AuthType = (typeof AUTH_TYPES)[number];

export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

export type ConnectionTestStatus = "untested" | "connected" | "failed";

export type ErrorCode =
  | "ok"
  | "invalid_credentials"
  | "timeout"
  | "blocked_destination"
  | "redirect_blocked"
  | "connection_failed"
  | "rate_limited"
  | "malformed_response"
  | "provider_error"
  | "invalid_config"
  | "unsupported_provider";

export type TestResult = {
  ok: boolean;
  status: "success" | "error";
  code: ErrorCode;
  message: string;
  http_status: number | null;
  latency_ms: number | null;
  tested_at: string;
  is_mock: boolean;
  output_preview: string | null;
};

export type ConnectionHeaderSummary = {
  name: string;
  has_value: boolean;
};

/** Public connection data from the API. It never contains an API key or header value. */
export type Connection = {
  id: string;
  name: string;
  provider: ProviderId;
  provider_label: string;
  endpoint: string;
  auth_type: AuthType;
  api_key_header_name: string | null;
  api_key_query_param: string | null;
  http_method: HttpMethod;
  headers: ConnectionHeaderSummary[];
  body_template: string;
  response_path: string;
  timeout_seconds: number;
  has_api_key: boolean;
  uses_mock_adapter: boolean;
  status: ConnectionTestStatus;
  last_test: TestResult | null;
  created_at: string;
  updated_at: string;
};

export type ConnectionHeaderInput = {
  name: string;
  value: string;
};

/** Body sent to POST /connections and PUT /connections/{id}. */
export type ConnectionPayload = {
  name: string;
  provider: ProviderId;
  endpoint: string;
  api_key?: string;
  auth_type: AuthType;
  api_key_header_name?: string;
  api_key_query_param?: string;
  http_method: HttpMethod;
  headers: ConnectionHeaderInput[];
  body_template?: string;
  response_path?: string;
  timeout_seconds: number;
};

export const AUTH_TYPE_LABELS: Record<AuthType, string> = {
  bearer: "Bearer token (Authorization header)",
  api_key_header: "API key in a header",
  query_param: "API key in a query parameter",
  none: "No authentication",
};

export type MockScenario = {
  value: string;
  label: string;
  description: string;
};

export type ProviderMeta = {
  id: ProviderId;
  label: string;
  description: string;
  authTypes: AuthType[];
  defaultAuthType: AuthType;
  methods: HttpMethod[];
  defaultMethod: HttpMethod;
  defaultEndpoint: string;
  endpointPlaceholder: string;
  defaultBodyTemplate: string;
  defaultResponsePath: string;
  defaultApiKeyHeaderName: string;
  defaultApiKeyQueryParam: string;
  requiresBody: boolean;
  isMock: boolean;
  notes: string[];
  mockScenarios?: MockScenario[];
};

export const MOCK_SCENARIOS: MockScenario[] = [
  {
    value: "mock://success",
    label: "Success",
    description: "Simulates a successful provider answer.",
  },
  {
    value: "mock://invalid-key",
    label: "Invalid key",
    description: "Simulates a rejected API key (HTTP 401).",
  },
  {
    value: "mock://timeout",
    label: "Timeout",
    description: "Simulates a provider that does not answer in time.",
  },
  {
    value: "mock://malformed",
    label: "Malformed response",
    description: "Simulates a response without the expected field.",
  },
  {
    value: "mock://server-error",
    label: "Provider server error",
    description: "Simulates a provider server error (HTTP 500).",
  },
];

const OPENAI_BODY_TEMPLATE = JSON.stringify(
  {
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: "ping" }],
    max_tokens: 1,
  },
  null,
  2,
);

const GEMINI_BODY_TEMPLATE = JSON.stringify(
  {
    contents: [{ parts: [{ text: "ping" }] }],
  },
  null,
  2,
);

export const PROVIDER_META: Record<ProviderId, ProviderMeta> = {
  openai: {
    id: "openai",
    label: "OpenAI API",
    description: "Official OpenAI chat completions endpoint.",
    authTypes: ["bearer", "api_key_header"],
    defaultAuthType: "bearer",
    methods: ["POST"],
    defaultMethod: "POST",
    defaultEndpoint: "https://api.openai.com/v1/chat/completions",
    endpointPlaceholder: "https://api.openai.com/v1/chat/completions",
    defaultBodyTemplate: OPENAI_BODY_TEMPLATE,
    defaultResponsePath: "choices[0].message.content",
    defaultApiKeyHeaderName: "api-key",
    defaultApiKeyQueryParam: "",
    requiresBody: true,
    isMock: false,
    notes: [
      "The test sends one chat completion request to the endpoint. Keep the model small to limit cost.",
      "Set the model in the request body template.",
    ],
  },
  gemini: {
    id: "gemini",
    label: "Gemini API",
    description: "Google Gemini generateContent endpoint.",
    authTypes: ["api_key_header", "query_param"],
    defaultAuthType: "api_key_header",
    methods: ["POST"],
    defaultMethod: "POST",
    defaultEndpoint:
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
    endpointPlaceholder:
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
    defaultBodyTemplate: GEMINI_BODY_TEMPLATE,
    defaultResponsePath: "candidates[0].content.parts[0].text",
    defaultApiKeyHeaderName: "x-goog-api-key",
    defaultApiKeyQueryParam: "key",
    requiresBody: true,
    isMock: false,
    notes: [
      "The x-goog-api-key header keeps the key out of the URL. A query parameter is also supported.",
      "Set the model in the endpoint URL.",
    ],
  },
  openai_compatible: {
    id: "openai_compatible",
    label: "OpenAI-compatible API",
    description: "A third-party or self-hosted API that uses the OpenAI chat format.",
    authTypes: ["bearer", "api_key_header", "none"],
    defaultAuthType: "bearer",
    methods: ["POST"],
    defaultMethod: "POST",
    defaultEndpoint: "",
    endpointPlaceholder: "https://api.example.com/v1/chat/completions",
    defaultBodyTemplate: OPENAI_BODY_TEMPLATE,
    defaultResponsePath: "choices[0].message.content",
    defaultApiKeyHeaderName: "api-key",
    defaultApiKeyQueryParam: "",
    requiresBody: true,
    isMock: false,
    notes: [
      "Enter the full HTTPS chat completions URL of the compatible service.",
      "The request and response follow the OpenAI chat completions format.",
    ],
  },
  custom_rest: {
    id: "custom_rest",
    label: "Custom REST API",
    description: "Any HTTPS JSON endpoint with a configurable method, body and response field.",
    authTypes: ["bearer", "api_key_header", "query_param", "none"],
    defaultAuthType: "bearer",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    defaultMethod: "GET",
    defaultEndpoint: "",
    endpointPlaceholder: "https://api.example.com/v1/health",
    defaultBodyTemplate: "",
    defaultResponsePath: "",
    defaultApiKeyHeaderName: "X-API-Key",
    defaultApiKeyQueryParam: "api_key",
    requiresBody: false,
    isMock: false,
    notes: [
      "GET and DELETE requests cannot have a body.",
      "Leave the response field empty to accept any successful JSON or text response.",
    ],
  },
  mock: {
    id: "mock",
    label: "Mock adapter (development only)",
    description: "Simulates connection test results. No network request is sent.",
    authTypes: ["none"],
    defaultAuthType: "none",
    methods: ["GET"],
    defaultMethod: "GET",
    defaultEndpoint: "mock://success",
    endpointPlaceholder: "mock://success",
    defaultBodyTemplate: "",
    defaultResponsePath: "",
    defaultApiKeyHeaderName: "",
    defaultApiKeyQueryParam: "",
    requiresBody: false,
    isMock: true,
    notes: [
      "Development only. The server simulates each outcome and labels the result as mock.",
      "Use this adapter to try the test flow without real credentials.",
    ],
    mockScenarios: MOCK_SCENARIOS,
  },
};

export const PROVIDER_LIST: ProviderMeta[] = PROVIDERS.map((id) => PROVIDER_META[id]);

export function isProviderId(value: string): value is ProviderId {
  return (PROVIDERS as readonly string[]).includes(value);
}

export function isAuthType(value: string): value is AuthType {
  return (AUTH_TYPES as readonly string[]).includes(value);
}

export function isHttpMethod(value: string): value is HttpMethod {
  return (HTTP_METHODS as readonly string[]).includes(value);
}
