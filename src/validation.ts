import { createRequire } from "node:module";
import type { ErrorObject } from "ajv";
import type { JsonSchema } from "./types.js";

const require = createRequire(import.meta.url);
const Ajv2020 = require("ajv/dist/2020").default as new (options?: object) => {
  compile: (schema: JsonSchema) => (data: unknown) => boolean;
};
const addFormats = require("ajv-formats").default as (ajv: InstanceType<typeof Ajv2020>) => void;

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

export interface ValidationResult {
  valid: boolean;
  errors?: ErrorObject[];
}

export function validateBody(
  schema: JsonSchema,
  body: unknown
): ValidationResult {
  const validate = ajv.compile(schema) as {
    (data: unknown): boolean;
    errors?: ErrorObject[];
  };
  const valid = validate(body);

  return {
    valid: Boolean(valid),
    errors: validate.errors ?? undefined,
  };
}

export function formatValidationErrors(errors: ErrorObject[]): string[] {
  return errors.map((error) => {
    const path = error.instancePath || "body";
    return `${path}: ${error.message ?? "invalid value"}`;
  });
}
