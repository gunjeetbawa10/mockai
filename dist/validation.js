import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Ajv2020 = require("ajv/dist/2020").default;
const addFormats = require("ajv-formats").default;
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
export function validateBody(schema, body) {
    const validate = ajv.compile(schema);
    const valid = validate(body);
    return {
        valid: Boolean(valid),
        errors: validate.errors ?? undefined,
    };
}
export function formatValidationErrors(errors) {
    return errors.map((error) => {
        const path = error.instancePath || "body";
        return `${path}: ${error.message ?? "invalid value"}`;
    });
}
//# sourceMappingURL=validation.js.map