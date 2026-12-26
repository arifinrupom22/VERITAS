"use client";

import { CirclePlus, Info, LoaderCircle, ShieldCheck, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { FieldError, FormField, fieldDescribedBy } from "@/components/auth/form-field";
import { NoticeBanner } from "@/components/app/notice-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ConnectionApiError } from "@/lib/connections/api-client";
import {
  AUTH_TYPE_LABELS,
  PROVIDER_LIST,
  PROVIDER_META,
  isProviderId,
  type AuthType,
  type ConnectionPayload,
  type HttpMethod,
  type ProviderId,
} from "@/lib/connections/types";
import {
  CONNECTION_MAX_HEADERS,
  CONNECTION_NAME_MAX,
  CONNECTION_TIMEOUT_MAX,
  CONNECTION_TIMEOUT_MIN,
  hasConnectionErrors,
  newHeaderRow,
  toConnectionPayload,
  validateConnectionValues,
  valuesForProvider,
  type ConnectionField,
  type ConnectionFieldErrors,
  type ConnectionFormValues,
  type ValidationContext,
} from "@/lib/connections/validation";
import { cn } from "@/lib/utils";

const FIELD_ORDER: ConnectionField[] = [
  "name",
  "provider",
  "endpoint",
  "apiKey",
  "authType",
  "apiKeyHeaderName",
  "apiKeyQueryParam",
  "httpMethod",
  "headers",
  "bodyTemplate",
  "responsePath",
  "timeoutSeconds",
];

const FIELD_IDS: Partial<Record<ConnectionField, string>> = {
  name: "connection-name",
  provider: "connection-provider",
  endpoint: "connection-endpoint",
  apiKey: "connection-api-key",
  authType: "connection-auth-type",
  apiKeyHeaderName: "connection-api-key-header-name",
  apiKeyQueryParam: "connection-api-key-query-param",
  httpMethod: "connection-http-method",
  bodyTemplate: "connection-body",
  responsePath: "connection-response-path",
  timeoutSeconds: "connection-timeout",
};

function focusField(field: ConnectionField) {
  if (field === "headers") {
    const firstHeader = document.getElementById("connection-header-name-0");
    if (firstHeader) {
      firstHeader.focus();
      return;
    }
    document.getElementById("connection-add-header")?.focus();
    return;
  }
  const id = FIELD_IDS[field];
  if (id) document.getElementById(id)?.focus();
}

type ConnectionFormProps = {
  mode: "create" | "edit";
  initialValues: ConnectionFormValues;
  validationContext: Omit<ValidationContext, "mode">;
  onSubmit: (payload: ConnectionPayload) => Promise<void>;
  onCancel?: () => void;
};

export function ConnectionForm({
  mode,
  initialValues,
  validationContext,
  onSubmit,
  onCancel,
}: ConnectionFormProps) {
  const [values, setValues] = useState<ConnectionFormValues>(initialValues);
  const [errors, setErrors] = useState<ConnectionFieldErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isEdit = mode === "edit";
  const meta = PROVIDER_META[values.provider];
  const context: ValidationContext = { mode, ...validationContext };

  function update(patch: Partial<ConnectionFormValues>) {
    const next = { ...values, ...patch };
    setValues(next);
    if (attempted) setErrors(validateConnectionValues(next, context));
    setSubmitError(null);
  }

  function handleProviderChange(provider: ProviderId) {
    const next = valuesForProvider(provider, values);
    setValues(next);
    setErrors(attempted ? validateConnectionValues(next, context) : {});
    setSubmitError(null);
  }

  function handleAuthTypeChange(authType: AuthType) {
    const patch: Partial<ConnectionFormValues> = { authType };
    if (authType === "api_key_header" && !values.apiKeyHeaderName.trim()) {
      patch.apiKeyHeaderName = meta.defaultApiKeyHeaderName;
    }
    if (authType === "query_param" && !values.apiKeyQueryParam.trim()) {
      patch.apiKeyQueryParam = meta.defaultApiKeyQueryParam;
    }
    update(patch);
  }

  function handleMethodChange(httpMethod: HttpMethod) {
    const noBody = httpMethod === "GET" || httpMethod === "DELETE";
    update({ httpMethod, bodyTemplate: noBody ? "" : values.bodyTemplate });
  }

  function addHeader() {
    if (values.headers.length >= CONNECTION_MAX_HEADERS) return;
    update({ headers: [...values.headers, newHeaderRow()] });
  }

  function removeHeader(id: string) {
    update({ headers: values.headers.filter((row) => row.id !== id) });
  }

  function updateHeader(id: string, patch: { name?: string; value?: string }) {
    update({
      headers: values.headers.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setSubmitError(null);

    const nextErrors = validateConnectionValues(values, context);
    setErrors(nextErrors);
    if (hasConnectionErrors(nextErrors)) {
      const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field]);
      if (firstInvalid) focusField(firstInvalid);
      return;
    }

    const payload = toConnectionPayload(values);
    setIsSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (cause) {
      if (cause instanceof ConnectionApiError) {
        setSubmitError(cause.message);
        if (Object.keys(cause.fieldErrors).length > 0) {
          setErrors(cause.fieldErrors);
          const firstInvalid = FIELD_ORDER.find((field) => cause.fieldErrors[field]);
          if (firstInvalid) focusField(firstInvalid);
        }
      } else {
        setSubmitError("The connection could not be saved. Try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-6" aria-busy={isSubmitting}>
      {submitError ? (
        <NoticeBanner tone="error" title="Connection could not be saved">
          <p>{submitError}</p>
        </NoticeBanner>
      ) : null}

      {/* Provider */}
      <div className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold tracking-tight text-foreground">Provider</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Each provider has its own request format. VERITAS uses the adapter for the selected
            provider.
          </p>
        </div>

        <FormField id="connection-provider" label="Provider" error={errors.provider}>
          <Select
            id="connection-provider"
            name="provider"
            value={values.provider}
            onChange={(event) => {
              if (isProviderId(event.target.value)) handleProviderChange(event.target.value);
            }}
            aria-invalid={errors.provider ? true : undefined}
            aria-describedby={fieldDescribedBy("connection-provider", errors.provider)}
            disabled={isSubmitting}
            required
          >
            {PROVIDER_LIST.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.label}
              </option>
            ))}
          </Select>
        </FormField>

        <div
          className={cn(
            "flex items-start gap-3 rounded-lg border p-3 text-xs leading-relaxed",
            meta.isMock
              ? "border-warning/30 bg-warning/10 text-muted-foreground"
              : "border-border bg-elevated/50 text-muted-foreground",
          )}
        >
          <Info
            className={cn(
              "mt-0.5 size-4 shrink-0",
              meta.isMock ? "text-warning" : "text-primary",
            )}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              {meta.isMock ? "Development mock adapter — no real request" : meta.label}
            </p>
            <p>{meta.description}</p>
            {meta.notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        </div>
      </div>

      {/* Connection details */}
      <div className="space-y-5 border-t border-border/70 pt-6">
        <div className="space-y-1">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Connection details
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Name this connection and set the endpoint and authentication.
          </p>
        </div>

        <FormField
          id="connection-name"
          label="Connection name"
          error={errors.name}
          hint={`2 to ${CONNECTION_NAME_MAX} characters. Shown in the project connection list.`}
        >
          <Input
            id="connection-name"
            name="name"
            type="text"
            autoComplete="off"
            placeholder="OpenAI production"
            value={values.name}
            maxLength={CONNECTION_NAME_MAX}
            onChange={(event) => update({ name: event.target.value })}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={fieldDescribedBy(
              "connection-name",
              errors.name,
              `2 to ${CONNECTION_NAME_MAX} characters. Shown in the project connection list.`,
            )}
            disabled={isSubmitting}
            required
          />
        </FormField>

        {meta.isMock ? (
          <FormField
            id="connection-endpoint"
            label="Mock scenario"
            error={errors.endpoint}
            hint="The mock adapter simulates the selected outcome. No network request is sent."
          >
            <Select
              id="connection-endpoint"
              name="endpoint"
              value={values.endpoint}
              onChange={(event) => update({ endpoint: event.target.value })}
              aria-invalid={errors.endpoint ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "connection-endpoint",
                errors.endpoint,
                "The mock adapter simulates the selected outcome. No network request is sent.",
              )}
              disabled={isSubmitting}
            >
              {(meta.mockScenarios ?? []).map((scenario) => (
                <option key={scenario.value} value={scenario.value}>
                  {scenario.label} ({scenario.value})
                </option>
              ))}
            </Select>
          </FormField>
        ) : (
          <>
            <FormField
              id="connection-endpoint"
              label="API endpoint"
              error={errors.endpoint}
              hint="Full HTTPS URL on port 443. Local, private and internal destinations are blocked by the server."
            >
              <Input
                id="connection-endpoint"
                name="endpoint"
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder={meta.endpointPlaceholder}
                value={values.endpoint}
                maxLength={2048}
                onChange={(event) => update({ endpoint: event.target.value })}
                aria-invalid={errors.endpoint ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "connection-endpoint",
                  errors.endpoint,
                  "Full HTTPS URL on port 443. Local, private and internal destinations are blocked by the server.",
                )}
                disabled={isSubmitting}
                required
              />
            </FormField>

            <FormField
              id="connection-api-key"
              label="API key"
              error={errors.apiKey}
              hint={
                isEdit && validationContext.hasStoredApiKey
                  ? "A key is already stored encrypted on the server. Leave this field blank to keep it. It is never sent back to the browser."
                  : "Sent to the VERITAS API and stored encrypted on the server. It is never shown again after saving."
              }
            >
              <div className="space-y-2">
                <Input
                  id="connection-api-key"
                  name="apiKey"
                  type="password"
                  autoComplete="new-password"
                  spellCheck={false}
                  placeholder={
                    isEdit && validationContext.hasStoredApiKey
                      ? "Leave blank to keep the stored key"
                      : "Enter the provider API key"
                  }
                  value={values.apiKey}
                  maxLength={4096}
                  onChange={(event) => update({ apiKey: event.target.value })}
                  aria-invalid={errors.apiKey ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "connection-api-key",
                    errors.apiKey,
                    isEdit && validationContext.hasStoredApiKey
                      ? "A key is already stored encrypted on the server. Leave this field blank to keep it. It is never sent back to the browser."
                      : "Sent to the VERITAS API and stored encrypted on the server. It is never shown again after saving.",
                  )}
                  disabled={isSubmitting || values.authType === "none"}
                  required={values.authType !== "none" && !(isEdit && validationContext.hasStoredApiKey)}
                />
                {isEdit && validationContext.hasStoredApiKey ? (
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="success">
                      <ShieldCheck aria-hidden="true" />
                      Stored on the server
                    </Badge>
                    <span>The stored value is never displayed.</span>
                  </p>
                ) : null}
              </div>
            </FormField>

            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                id="connection-auth-type"
                label="Authentication type"
                error={errors.authType}
              >
                <Select
                  id="connection-auth-type"
                  name="authType"
                  value={values.authType}
                  onChange={(event) => {
                    if (
                      event.target.value === "bearer" ||
                      event.target.value === "api_key_header" ||
                      event.target.value === "query_param" ||
                      event.target.value === "none"
                    ) {
                      handleAuthTypeChange(event.target.value);
                    }
                  }}
                  aria-invalid={errors.authType ? true : undefined}
                  aria-describedby={fieldDescribedBy("connection-auth-type", errors.authType)}
                  disabled={isSubmitting}
                >
                  {meta.authTypes.map((authType) => (
                    <option key={authType} value={authType}>
                      {AUTH_TYPE_LABELS[authType]}
                    </option>
                  ))}
                </Select>
              </FormField>

              {values.authType === "api_key_header" ? (
                <FormField
                  id="connection-api-key-header-name"
                  label="API key header name"
                  error={errors.apiKeyHeaderName}
                  hint="The header that carries the API key, for example x-api-key."
                >
                  <Input
                    id="connection-api-key-header-name"
                    name="apiKeyHeaderName"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={meta.defaultApiKeyHeaderName || "x-api-key"}
                    value={values.apiKeyHeaderName}
                    maxLength={64}
                    onChange={(event) => update({ apiKeyHeaderName: event.target.value })}
                    aria-invalid={errors.apiKeyHeaderName ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "connection-api-key-header-name",
                      errors.apiKeyHeaderName,
                      "The header that carries the API key, for example x-api-key.",
                    )}
                    disabled={isSubmitting}
                  />
                </FormField>
              ) : null}

              {values.authType === "query_param" ? (
                <FormField
                  id="connection-api-key-query-param"
                  label="API key query parameter"
                  error={errors.apiKeyQueryParam}
                  hint="The query parameter that carries the API key, for example key."
                >
                  <Input
                    id="connection-api-key-query-param"
                    name="apiKeyQueryParam"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={meta.defaultApiKeyQueryParam || "key"}
                    value={values.apiKeyQueryParam}
                    maxLength={64}
                    onChange={(event) => update({ apiKeyQueryParam: event.target.value })}
                    aria-invalid={errors.apiKeyQueryParam ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "connection-api-key-query-param",
                      errors.apiKeyQueryParam,
                      "The query parameter that carries the API key, for example key.",
                    )}
                    disabled={isSubmitting}
                  />
                </FormField>
              ) : null}
            </div>
          </>
        )}
      </div>

      {/* Request configuration */}
      {meta.isMock ? (
        <div className="space-y-5 border-t border-border/70 pt-6">
          <FormField
            id="connection-timeout"
            label="Timeout (seconds)"
            error={errors.timeoutSeconds}
            hint={`${CONNECTION_TIMEOUT_MIN} to ${CONNECTION_TIMEOUT_MAX} seconds. The mock adapter does not wait.`}
          >
            <Input
              id="connection-timeout"
              name="timeoutSeconds"
              type="number"
              inputMode="numeric"
              min={CONNECTION_TIMEOUT_MIN}
              max={CONNECTION_TIMEOUT_MAX}
              step={1}
              value={values.timeoutSeconds}
              onChange={(event) => update({ timeoutSeconds: event.target.value })}
              aria-invalid={errors.timeoutSeconds ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "connection-timeout",
                errors.timeoutSeconds,
                `${CONNECTION_TIMEOUT_MIN} to ${CONNECTION_TIMEOUT_MAX} seconds. The mock adapter does not wait.`,
              )}
              disabled={isSubmitting}
              className="sm:max-w-40"
            />
          </FormField>
        </div>
      ) : (
        <div className="space-y-5 border-t border-border/70 pt-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Request configuration
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              The server uses this configuration to build one test request.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              id="connection-http-method"
              label="HTTP method"
              error={errors.httpMethod}
              hint={
                meta.methods.length === 1
                  ? `Fixed for ${meta.label}.`
                  : "Use GET for a simple health check, or POST to send a body."
              }
            >
              <Select
                id="connection-http-method"
                name="httpMethod"
                value={values.httpMethod}
                onChange={(event) => {
                  const method = event.target.value;
                  if (
                    method === "GET" ||
                    method === "POST" ||
                    method === "PUT" ||
                    method === "PATCH" ||
                    method === "DELETE"
                  ) {
                    handleMethodChange(method);
                  }
                }}
                aria-invalid={errors.httpMethod ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "connection-http-method",
                  errors.httpMethod,
                  meta.methods.length === 1
                    ? `Fixed for ${meta.label}.`
                    : "Use GET for a simple health check, or POST to send a body.",
                )}
                disabled={isSubmitting || meta.methods.length === 1}
              >
                {meta.methods.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              id="connection-timeout"
              label="Timeout (seconds)"
              error={errors.timeoutSeconds}
              hint={`${CONNECTION_TIMEOUT_MIN} to ${CONNECTION_TIMEOUT_MAX} seconds. The test stops after this time.`}
            >
              <Input
                id="connection-timeout"
                name="timeoutSeconds"
                type="number"
                inputMode="numeric"
                min={CONNECTION_TIMEOUT_MIN}
                max={CONNECTION_TIMEOUT_MAX}
                step={1}
                value={values.timeoutSeconds}
                onChange={(event) => update({ timeoutSeconds: event.target.value })}
                aria-invalid={errors.timeoutSeconds ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "connection-timeout",
                  errors.timeoutSeconds,
                  `${CONNECTION_TIMEOUT_MIN} to ${CONNECTION_TIMEOUT_MAX} seconds. The test stops after this time.`,
                )}
                disabled={isSubmitting}
              />
            </FormField>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-foreground">Custom headers</legend>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Optional extra headers sent with the request. Values are stored encrypted on the
              server and are never returned to the browser.
            </p>
            {values.headers.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
                No custom headers.
              </p>
            ) : (
              <ul className="space-y-3">
                {values.headers.map((row, index) => {
                  const stored = validationContext.storedHeaderNames.includes(
                    row.name.trim().toLowerCase(),
                  );
                  return (
                    <li key={row.id} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                      <div className="space-y-1">
                        <label
                          htmlFor={`connection-header-name-${index}`}
                          className="text-xs text-muted-foreground"
                        >
                          Header name {index + 1}
                        </label>
                        <Input
                          id={`connection-header-name-${index}`}
                          type="text"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder="X-Team-Id"
                          value={row.name}
                          maxLength={64}
                          onChange={(event) => updateHeader(row.id, { name: event.target.value })}
                          disabled={isSubmitting}
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor={`connection-header-value-${index}`}
                          className="text-xs text-muted-foreground"
                        >
                          Header value {index + 1}
                        </label>
                        <Input
                          id={`connection-header-value-${index}`}
                          type="password"
                          autoComplete="new-password"
                          spellCheck={false}
                          placeholder={
                            isEdit && stored
                              ? "Leave blank to keep the stored value"
                              : "Header value"
                          }
                          value={row.value}
                          maxLength={2048}
                          onChange={(event) => updateHeader(row.id, { value: event.target.value })}
                          disabled={isSubmitting}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeHeader(row.id)}
                        disabled={isSubmitting}
                        aria-label={`Remove header ${index + 1}`}
                        className="justify-self-start text-muted-foreground hover:text-danger sm:justify-self-auto"
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="space-y-2">
              <Button
                id="connection-add-header"
                type="button"
                variant="secondary"
                size="sm"
                onClick={addHeader}
                disabled={isSubmitting || values.headers.length >= CONNECTION_MAX_HEADERS}
              >
                <CirclePlus />
                Add header
              </Button>
              {values.headers.length >= CONNECTION_MAX_HEADERS ? (
                <p className="text-xs text-muted-foreground">
                  The maximum is {CONNECTION_MAX_HEADERS} custom headers.
                </p>
              ) : null}
              <FieldError id="connection-headers-error" message={errors.headers} />
            </div>
          </fieldset>

          <FormField
            id="connection-body"
            label="Request body template"
            error={errors.bodyTemplate}
            hint={
              values.httpMethod === "GET" || values.httpMethod === "DELETE"
                ? `${values.httpMethod} requests do not send a body.`
                : "JSON object sent as the request body. Edit the model or prompt here."
            }
          >
            <Textarea
              id="connection-body"
              name="bodyTemplate"
              spellCheck={false}
              rows={8}
              placeholder='{"model": "gpt-4o-mini", "messages": [{"role": "user", "content": "ping"}]}'
              value={values.bodyTemplate}
              onChange={(event) => update({ bodyTemplate: event.target.value })}
              aria-invalid={errors.bodyTemplate ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "connection-body",
                errors.bodyTemplate,
                values.httpMethod === "GET" || values.httpMethod === "DELETE"
                  ? `${values.httpMethod} requests do not send a body.`
                  : "JSON object sent as the request body. Edit the model or prompt here.",
              )}
              disabled={
                isSubmitting || values.httpMethod === "GET" || values.httpMethod === "DELETE"
              }
              className="min-h-40 font-mono text-xs"
            />
          </FormField>

          <FormField
            id="connection-response-path"
            label="Response field path"
            error={errors.responsePath}
            hint={
              meta.defaultResponsePath
                ? `Field to read from the JSON response. Default for ${meta.label}: ${meta.defaultResponsePath}`
                : "Optional. For example data.answer or choices[0].message.content. Leave empty to accept any successful response."
            }
          >
            <Input
              id="connection-response-path"
              name="responsePath"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder={meta.defaultResponsePath || "data.answer"}
              value={values.responsePath}
              maxLength={200}
              onChange={(event) => update({ responsePath: event.target.value })}
              aria-invalid={errors.responsePath ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "connection-response-path",
                errors.responsePath,
                meta.defaultResponsePath
                  ? `Field to read from the JSON response. Default for ${meta.label}: ${meta.defaultResponsePath}`
                  : "Optional. For example data.answer or choices[0].message.content. Leave empty to accept any successful response.",
              )}
              disabled={isSubmitting}
              className="font-mono text-xs"
            />
          </FormField>
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-border/70 pt-6 sm:flex-row sm:items-center">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <LoaderCircle className="animate-spin" aria-hidden="true" />
              {isEdit ? "Saving…" : "Creating…"}
            </>
          ) : isEdit ? (
            "Save changes"
          ) : (
            "Create connection"
          )}
        </Button>
        {onCancel ? (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        ) : null}
        <p className="text-xs leading-relaxed text-muted-foreground sm:ml-auto sm:max-w-xs sm:text-right">
          {isEdit
            ? "Saving resets the connection status to Untested."
            : "Saving does not send a request. Test the connection on the next page."}
        </p>
      </div>
    </form>
  );
}
