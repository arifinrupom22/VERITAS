"use client";

import { LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";

import { FieldError, FormField, fieldDescribedBy } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  EMPTY_PROJECT_FORM,
  PROJECT_DESCRIPTION_MAX,
  PROJECT_DESCRIPTION_MIN,
  PROJECT_NAME_MAX,
  PROJECT_NAME_MIN,
  hasProjectErrors,
  toProjectInput,
  validateProjectValues,
  type ProjectField,
  type ProjectFormValues,
} from "@/lib/projects/validation";
import { APP_TYPES, ENVIRONMENTS, type ProjectInput } from "@/lib/projects/types";

const FIELD_ORDER: ProjectField[] = ["name", "description", "appType", "environment"];
const FIELD_IDS: Record<ProjectField, string> = {
  name: "project-name",
  description: "project-description",
  appType: "project-app-type",
  environment: "project-environment",
};

type ProjectFormProps = {
  mode: "create" | "edit";
  initialValues?: ProjectFormValues;
  onSubmit: (input: ProjectInput) => Promise<void>;
  onCancel?: () => void;
};

export function ProjectForm({
  mode,
  initialValues = EMPTY_PROJECT_FORM,
  onSubmit,
  onCancel,
}: ProjectFormProps) {
  const [values, setValues] = useState<ProjectFormValues>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<ProjectField, string>>>({});
  const [attempted, setAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isEdit = mode === "edit";

  function update(patch: Partial<ProjectFormValues>) {
    const next = { ...values, ...patch };
    setValues(next);
    if (attempted) setErrors(validateProjectValues(next));
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setSubmitError(null);

    const nextErrors = validateProjectValues(values);
    setErrors(nextErrors);

    if (hasProjectErrors(nextErrors)) {
      const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field]);
      if (firstInvalid) document.getElementById(FIELD_IDS[firstInvalid])?.focus();
      return;
    }

    const input = toProjectInput(values);
    if (!input) return;

    setIsSubmitting(true);
    try {
      await onSubmit(input);
    } catch (error) {
      setSubmitError(
        error instanceof Error && error.message
          ? error.message
          : "The project could not be saved. Try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5" aria-busy={isSubmitting}>
      <FormField
        id="project-name"
        label="Project name"
        error={errors.name}
        hint={`${PROJECT_NAME_MIN} to ${PROJECT_NAME_MAX} characters.`}
      >
        <Input
          id="project-name"
          name="name"
          type="text"
          autoComplete="off"
          placeholder="Support Assistant"
          value={values.name}
          maxLength={PROJECT_NAME_MAX}
          onChange={(event) => update({ name: event.target.value })}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={fieldDescribedBy(
            "project-name",
            errors.name,
            `${PROJECT_NAME_MIN} to ${PROJECT_NAME_MAX} characters.`,
          )}
          disabled={isSubmitting}
          required
        />
      </FormField>

      <FormField
        id="project-description"
        label="Description"
        error={errors.description}
        hint={`${PROJECT_DESCRIPTION_MIN} to ${PROJECT_DESCRIPTION_MAX} characters. What does this AI application do?`}
      >
        <Textarea
          id="project-description"
          name="description"
          placeholder="A support assistant that answers customer questions from the help centre."
          value={values.description}
          maxLength={PROJECT_DESCRIPTION_MAX}
          onChange={(event) => update({ description: event.target.value })}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={fieldDescribedBy(
            "project-description",
            errors.description,
            `${PROJECT_DESCRIPTION_MIN} to ${PROJECT_DESCRIPTION_MAX} characters. What does this AI application do?`,
          )}
          disabled={isSubmitting}
          required
        />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="project-app-type" label="AI application type" error={errors.appType}>
          <Select
            id="project-app-type"
            name="appType"
            value={values.appType}
            onChange={(event) => update({ appType: event.target.value })}
            aria-invalid={errors.appType ? true : undefined}
            aria-describedby={fieldDescribedBy("project-app-type", errors.appType)}
            disabled={isSubmitting}
            required
          >
            <option value="" disabled>
              Choose a type
            </option>
            {APP_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField id="project-environment" label="Environment" error={errors.environment}>
          <Select
            id="project-environment"
            name="environment"
            value={values.environment}
            onChange={(event) => update({ environment: event.target.value })}
            aria-invalid={errors.environment ? true : undefined}
            aria-describedby={fieldDescribedBy("project-environment", errors.environment)}
            disabled={isSubmitting}
            required
          >
            <option value="" disabled>
              Choose an environment
            </option>
            {ENVIRONMENTS.map((environment) => (
              <option key={environment} value={environment}>
                {environment}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      {isEdit ? null : (
        <div className="flex items-start gap-3 rounded-lg border border-border bg-elevated/50 p-3 text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">Connection:</span>
          <span>
            No connection is selected yet. After you create the project, you can link a saved
            connection from the project page.
          </span>
        </div>
      )}

      <FieldError id="project-form-error" message={submitError ?? undefined} />

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <LoaderCircle className="animate-spin" aria-hidden="true" />
              {isEdit ? "Saving…" : "Creating…"}
            </>
          ) : isEdit ? (
            "Save changes"
          ) : (
            "Create project"
          )}
        </Button>
        {onCancel ? (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
