/**
 * Pure validation and form mapping for the connection form.
 * The server repeats every check; this gives fast feedback in the browser.
 */

import {
  PROVIDER_META,
  type AuthType,
  type Connection,
  type ConnectionHeaderInput,
  type ConnectionPayload,
  type HttpMethod,
  type ProviderId,
} from "./types";

export const CONNECTION_NAME_MIN = 2;
export const CONNECTION_NAME_MAX = 80;
export const CONNECTION_TIMEOUT_MIN = 1;
export const CONNECTION_TIMEOUT_MAX = 30;
export const CONNECTION_MAX_HEADERS = 20;

const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/;
const QUERY_PARAM_RE = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;
const RESPONSE_PATH_RE = /^[A-Za-z0-9_-]+(?:\[\d+\])?(?:\.[A-Za-z0-9_-]+(?:\[\d+\])?)*$/;
const FORBIDDEN_HEADERS = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "keep-alive",
  "upgrade",
  "te",
  "trailer",
  "proxy-authorization",
  "proxy-connection",
  "expect",
  "forwarded",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-real-ip",
  "via",
]);

export type ConnectionField =
  | "name"
  | "provider"
  | "endpoint"
  | "apiKey"
  | "authType"
  | "apiKeyHeaderName"
  | "apiKeyQueryParam"
  | "httpMethod"
  | "headers"
  | "bodyTemplate"
  | "responsePath"
  | "timeoutSeconds";

export type ConnectionFieldErrors = Partial<Record<ConnectionField, string>>;

export type HeaderRow = {
  id: string;
  name: string;
  value: string;
};

export type ConnectionFormValues = {
  name: string;
  provider: ProviderId;
  endpoint: string;
  apiKey: string;
  authType: AuthType;
  apiKeyHeaderName: string;
  apiKeyQueryParam: string;
  httpMethod: HttpMethod;
  headers: HeaderRow[];
  bodyTemplate: string;
  responsePath: string;
  timeoutSeconds: string;
};

let headerRowCounter = 0;

export function newHeaderRow(name = "", value = ""): HeaderRow {
  headerRowCounter += 1;
  return { id: `header-row-${headerRowCounter}`, name, value };
}

export function defaultFormValues(provider: ProviderId = "openai"): ConnectionFormValues {
  const meta = PROVIDER_META[provider];
  return {
    name: "",
    provider,
    endpoint: meta.defaultEndpoint,
    apiKey: "",
    authType: meta.defaultAuthType,
    apiKeyHeaderName: meta.defaultApiKeyHeaderName,
    apiKeyQueryParam: meta.defaultApiKeyQueryParam,
    httpMethod: meta.defaultMethod,
    headers: [],
    bodyTemplate: meta.defaultBodyTemplate,
    responsePath: meta.defaultResponsePath,
    timeoutSeconds: "10",
  };
}

/** Provider-specific fields that reset when the provider changes. */
export function valuesForProvider(
  provider: ProviderId,
  current: ConnectionFormValues,
): ConnectionFormValues {
  const defaults = defaultFormValues(provider);
  return {
    ...defaults,
    name: current.name,
    timeoutSeconds: current.timeoutSeconds,
    headers: [],
  };
}

export function formValuesFromConnection(connection: Connection): ConnectionFormValues {
  return {
    name: connection.name,
    provider: connection.provider,
    endpoint: connection.endpoint,
    // Stored secrets are never sent back to the browser. Leave the fields blank.
    apiKey: "",
    authType: connection.auth_type,
    apiKeyHeaderName: connection.api_key_header_name ?? "",
    apiKeyQueryParam: connection.api_key_query_param ?? "",
    httpMethod: connection.http_method,
    headers: connection.headers.map((header) => newHeaderRow(header.name, "")),
    bodyTemplate: connection.body_template,
    responsePath: connection.response_path,
    timeoutSeconds: String(connection.timeout_seconds),
  };
}

export function existingHeaderNames(connection: Connection): string[] {
  return connection.headers.map((header) => header.name.toLowerCase());
}

function isBlockedHost(host: string): boolean {
  const lower = host.toLowerCase().replace(/\.$/, "");
  if (
    lower === "localhost" ||
    lower === "metadata" ||
    lower === "metadata.google.internal" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower.endsWith(".home.arpa") ||
    lower.endsWith(".lan")
  ) {
    return true;
  }
  return !lower.includes(".");
}

function validateEndpointShape(endpoint: string): string | null {
  if (!endpoint) return "Enter the API endpoint URL.";
  if (/[\u0000-\u001f\u007f]/.test(endpoint)) {
    return "The endpoint URL must not contain control characters or line breaks.";
  }
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return "Enter a full URL, for example https://api.example.com/v1/chat.";
  }
  if (url.protocol !== "https:") {
    return "Only HTTPS endpoints are allowed. Plain HTTP is blocked.";
  }
  if (url.username || url.password) {
    return "The endpoint URL must not contain a user name or password.";
  }
  if (url.hash) {
    return "The endpoint URL must not contain a fragment.";
  }
  if (url.port && url.port !== "443") {
    return "Only the standard HTTPS port (443) is allowed.";
  }
  if (!url.hostname || isBlockedHost(url.hostname)) {
    return "Local and internal host names are blocked. Use a public HTTPS endpoint.";
  }
  return null;
}

export type ValidationContext = {
  mode: "create" | "edit";
  /** True when the existing connection already has a stored API key. */
  hasStoredApiKey: boolean;
  /** Lower-case names of headers that already have a stored value. */
  storedHeaderNames: string[];
};

export function validateConnectionValues(
  values: ConnectionFormValues,
  context: ValidationContext,
): ConnectionFieldErrors {
  const errors: ConnectionFieldErrors = {};
  const meta = PROVIDER_META[values.provider];

  const name = values.name.trim();
  if (!name) {
    errors.name = "Enter a connection name.";
  } else if (name.length < CONNECTION_NAME_MIN) {
    errors.name = `Use at least ${CONNECTION_NAME_MIN} characters.`;
  } else if (name.length > CONNECTION_NAME_MAX) {
    errors.name = `Use ${CONNECTION_NAME_MAX} characters or less.`;
  }

  if (!meta.isMock) {
    const endpointError = validateEndpointShape(values.endpoint.trim());
    if (endpointError) errors.endpoint = endpointError;

    if (!meta.authTypes.includes(values.authType)) {
      errors.authType = `${meta.label} does not support this authentication type.`;
    }
    if (!meta.methods.includes(values.httpMethod)) {
      errors.httpMethod = `${meta.label} does not support this HTTP method.`;
    }

    const needsKey = values.authType !== "none";
    if (needsKey) {
      const hasKey =
        values.apiKey.trim() !== "" || (context.mode === "edit" && context.hasStoredApiKey);
      if (!hasKey) {
        errors.apiKey = "Enter an API key for this authentication type.";
      }
    }

    if (values.authType === "api_key_header") {
      const headerName = values.apiKeyHeaderName.trim();
      if (!HEADER_NAME_RE.test(headerName)) {
        errors.apiKeyHeaderName = "Enter a valid header name, for example x-api-key.";
      } else if (FORBIDDEN_HEADERS.has(headerName.toLowerCase())) {
        errors.apiKeyHeaderName = "This header is managed by the server and cannot be used.";
      }
    }
    if (values.authType === "query_param" && !QUERY_PARAM_RE.test(values.apiKeyQueryParam.trim())) {
      errors.apiKeyQueryParam =
        "Enter a valid query parameter name (letters, digits, _ or -).";
    }

    // Auth header conflict with custom headers.
    let authHeader: string | null = null;
    if (values.authType === "bearer") authHeader = "authorization";
    if (values.authType === "api_key_header") authHeader = values.apiKeyHeaderName.trim().toLowerCase() || null;

    const seen = new Set<string>();
    for (const row of values.headers) {
      const rowName = row.name.trim();
      const lower = rowName.toLowerCase();
      if (!rowName) {
        errors.headers = "Enter a header name, or remove the empty header row.";
        break;
      }
      if (!HEADER_NAME_RE.test(rowName)) {
        errors.headers = `"${rowName}" is not a valid header name.`;
        break;
      }
      if (FORBIDDEN_HEADERS.has(lower)) {
        errors.headers = `The "${rowName}" header is managed by the server and cannot be set.`;
        break;
      }
      if (seen.has(lower)) {
        errors.headers = `The header "${rowName}" is listed more than once.`;
        break;
      }
      seen.add(lower);
      if (authHeader && lower === authHeader) {
        errors.headers = `The "${rowName}" header is set by the authentication type. Remove it from custom headers.`;
        break;
      }
      const hasStoredValue = context.mode === "edit" && context.storedHeaderNames.includes(lower);
      if (!row.value && !hasStoredValue) {
        errors.headers = `Enter a value for the header "${rowName}".`;
        break;
      }
      if (/[\r\n\u0000]/.test(row.value)) {
        errors.headers = `The value for header "${rowName}" must be a single line.`;
        break;
      }
    }
    if (!errors.headers && values.headers.length > CONNECTION_MAX_HEADERS) {
      errors.headers = `Use ${CONNECTION_MAX_HEADERS} custom headers or less.`;
    }

    const body = values.bodyTemplate.trim();
    if (values.httpMethod === "GET" || values.httpMethod === "DELETE") {
      if (body) {
        errors.bodyTemplate = `A ${values.httpMethod} request cannot have a request body. Leave the body template empty.`;
      }
    } else if (!body) {
      if (meta.requiresBody) errors.bodyTemplate = "Enter a JSON request body template.";
    } else {
      try {
        const parsed: unknown = JSON.parse(body);
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          errors.bodyTemplate = "The request body template must be a JSON object.";
        }
      } catch {
        errors.bodyTemplate = "The request body template must be valid JSON.";
      }
    }

    const responsePath = values.responsePath.trim();
    if (!responsePath) {
      if (meta.defaultResponsePath) {
        errors.responsePath = "Enter the field path to extract from the response.";
      }
    } else if (!RESPONSE_PATH_RE.test(responsePath)) {
      errors.responsePath =
        "Use a field path such as choices[0].message.content (letters, digits, dots, brackets and indexes only).";
    }
  }

  const timeout = Number(values.timeoutSeconds);
  if (
    !values.timeoutSeconds.trim() ||
    !Number.isInteger(timeout) ||
    timeout < CONNECTION_TIMEOUT_MIN ||
    timeout > CONNECTION_TIMEOUT_MAX
  ) {
    errors.timeoutSeconds = `Enter a whole number from ${CONNECTION_TIMEOUT_MIN} to ${CONNECTION_TIMEOUT_MAX} seconds.`;
  }

  return errors;
}

export function hasConnectionErrors(errors: ConnectionFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Build the API payload. Secrets are only included when the user typed a new value. */
export function toConnectionPayload(values: ConnectionFormValues): ConnectionPayload {
  const meta = PROVIDER_META[values.provider];
  const endpoint = meta.isMock ? values.endpoint : values.endpoint.trim();
  const headers: ConnectionHeaderInput[] = meta.isMock
    ? []
    : values.headers.map((row) => ({ name: row.name.trim(), value: row.value }));

  const payload: ConnectionPayload = {
    name: values.name.trim(),
    provider: values.provider,
    endpoint,
    auth_type: meta.isMock ? "none" : values.authType,
    http_method: meta.isMock ? "GET" : values.httpMethod,
    headers,
    timeout_seconds: Number(values.timeoutSeconds),
  };

  if (!meta.isMock && values.authType === "api_key_header") {
    payload.api_key_header_name = values.apiKeyHeaderName.trim();
  }
  if (!meta.isMock && values.authType === "query_param") {
    payload.api_key_query_param = values.apiKeyQueryParam.trim();
  }
  if (!meta.isMock && values.apiKey.trim() !== "") {
    payload.api_key = values.apiKey.trim();
  }
  if (!meta.isMock) {
    payload.body_template = values.httpMethod === "GET" || values.httpMethod === "DELETE"
      ? ""
      : values.bodyTemplate;
    payload.response_path = values.responsePath.trim();
  }
  return payload;
}

/** Map server field errors (`api_key`, `body_template`, ...) to form field names. */
export function mapServerFieldErrors(
  serverErrors: Record<string, string>,
): ConnectionFieldErrors {
  const mapping: Record<string, ConnectionField> = {
    name: "name",
    provider: "provider",
    endpoint: "endpoint",
    api_key: "apiKey",
    auth_type: "authType",
    api_key_header_name: "apiKeyHeaderName",
    api_key_query_param: "apiKeyQueryParam",
    http_method: "httpMethod",
    headers: "headers",
    body_template: "bodyTemplate",
    response_path: "responsePath",
    timeout_seconds: "timeoutSeconds",
  };
  const result: ConnectionFieldErrors = {};
  for (const [key, message] of Object.entries(serverErrors)) {
    const base = key.split(".")[0] ?? key;
    const field = mapping[base];
    if (field && !result[field]) result[field] = message;
  }
  return result;
}
