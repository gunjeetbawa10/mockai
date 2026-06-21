import type { ErrorObject } from "ajv";
import type { JsonSchema } from "./types.js";
export interface ValidationResult {
    valid: boolean;
    errors?: ErrorObject[];
}
export declare function validateBody(schema: JsonSchema, body: unknown): ValidationResult;
export declare function formatValidationErrors(errors: ErrorObject[]): string[];
//# sourceMappingURL=validation.d.ts.map