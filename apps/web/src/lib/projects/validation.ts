/**
 * Pure validation for the project form. No React, no storage, no network.
 * Reusable with a real backend later.
 */

import {
  APP_TYPES,
  ENVIRONMENTS,
  type AppType,
  type Environment,
  type ProjectInput,
} from "./types";

export const PROJECT_NAME_MIN = 2;
export const PROJECT_NAME_MAX = 60;
export const PROJECT_DESCRIPTION_MIN = 10;
export const PROJECT_DESCRIPTION_MAX = 400;

export type ProjectField = "name" | "description" | "appType" | "environment";
export type ProjectFieldErrors = Partial<Record<ProjectField, string>>;

export type ProjectFormValues = {
  name: string;
  description: string;
  appType: string;
  environment: string;
};

export const EMPTY_PROJECT_FORM: ProjectFormValues = {
  name: "",
  description: "",
  appType: "",
  environment: "",
};

export function toProjectFormValues(input: ProjectInput): ProjectFormValues {
  return {
    name: input.name,
    description: input.description,
    appType: input.appType,
    environment: input.environment,
  };
}

export function isAppType(value: string): value is AppType {
  return (APP_TYPES as readonly string[]).includes(value);
}

export function isEnvironment(value: string): value is Environment {
  return (ENVIRONMENTS as readonly string[]).includes(value);
}

export function validateProjectValues(values: ProjectFormValues): ProjectFieldErrors {
  const errors: ProjectFieldErrors = {};

  const name = values.name.trim();
  if (!name) {
    errors.name = "Enter a project name.";
  } else if (name.length < PROJECT_NAME_MIN) {
    errors.name = `Use at least ${PROJECT_NAME_MIN} characters.`;
  } else if (name.length > PROJECT_NAME_MAX) {
    errors.name = `Use ${PROJECT_NAME_MAX} characters or less.`;
  }

  const description = values.description.trim();
  if (!description) {
    errors.description = "Enter a short description.";
  } else if (description.length < PROJECT_DESCRIPTION_MIN) {
    errors.description = `Use at least ${PROJECT_DESCRIPTION_MIN} characters.`;
  } else if (description.length > PROJECT_DESCRIPTION_MAX) {
    errors.description = `Use ${PROJECT_DESCRIPTION_MAX} characters or less.`;
  }

  if (!isAppType(values.appType)) {
    errors.appType = "Choose an AI application type.";
  }

  if (!isEnvironment(values.environment)) {
    errors.environment = "Choose an environment.";
  }

  return errors;
}

export function hasProjectErrors(errors: ProjectFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Returns trimmed values when valid, otherwise null. */
export function toProjectInput(values: ProjectFormValues): ProjectInput | null {
  const errors = validateProjectValues(values);
  if (hasProjectErrors(errors)) return null;
  if (!isAppType(values.appType) || !isEnvironment(values.environment)) return null;

  return {
    name: values.name.trim(),
    description: values.description.trim(),
    appType: values.appType,
    environment: values.environment,
  };
}
