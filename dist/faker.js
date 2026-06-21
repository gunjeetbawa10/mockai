import { faker } from "@faker-js/faker";
function inferFakerValue(fieldName, schema) {
    const lower = fieldName.toLowerCase();
    const type = Array.isArray(schema.type)
        ? schema.type.find((value) => value !== "null") ?? "string"
        : schema.type ?? "string";
    if (schema.enum?.length) {
        return faker.helpers.arrayElement(schema.enum);
    }
    if (lower.includes("email"))
        return faker.internet.email();
    if (lower.includes("phone"))
        return faker.phone.number();
    if (lower.includes("avatar") || lower.includes("image") || lower.includes("photo")) {
        return faker.image.url();
    }
    if (lower.includes("url") || lower.includes("website"))
        return faker.internet.url();
    if (lower.includes("uuid") || lower === "id" && schema.format === "uuid") {
        return faker.string.uuid();
    }
    if (lower.includes("name") && !lower.includes("username"))
        return faker.person.fullName();
    if (lower.includes("username"))
        return faker.internet.username();
    if (lower.includes("title"))
        return faker.commerce.productName();
    if (lower.includes("description") || lower.includes("summary")) {
        return faker.commerce.productDescription();
    }
    if (lower.includes("price") || lower.includes("amount") || lower.includes("cost")) {
        return Number(faker.commerce.price());
    }
    if (lower.includes("stock") || lower.includes("quantity") || lower.includes("count")) {
        return faker.number.int({ min: 0, max: 500 });
    }
    if (lower.includes("status")) {
        return faker.helpers.arrayElement(["active", "inactive", "pending", "archived"]);
    }
    if (lower.includes("country"))
        return faker.location.country();
    if (lower.includes("city"))
        return faker.location.city();
    if (lower.includes("address"))
        return faker.location.streetAddress();
    if (lower.includes("zip") || lower.includes("postal"))
        return faker.location.zipCode();
    if (lower.includes("company"))
        return faker.company.name();
    if (lower.includes("color"))
        return faker.color.human();
    if (lower.includes("slug"))
        return faker.helpers.slugify(faker.commerce.productName()).toLowerCase();
    if (lower.includes("sku"))
        return faker.string.alphanumeric(8).toUpperCase();
    if (lower.includes("created") || lower.includes("updated") || lower.includes("date")) {
        return faker.date.recent({ days: 30 }).toISOString();
    }
    if (lower.includes("boolean") || type === "boolean")
        return faker.datatype.boolean();
    switch (type) {
        case "integer":
            return faker.number.int({ min: 1, max: 10000 });
        case "number":
            return faker.number.float({ min: 1, max: 1000, fractionDigits: 2 });
        case "boolean":
            return faker.datatype.boolean();
        case "array":
            return [];
        case "object":
            return generateObject(schema, 0);
        default:
            return faker.lorem.words({ min: 2, max: 5 });
    }
}
function generateObject(schema, depth) {
    const result = {};
    const properties = schema.properties ?? {};
    for (const [key, propertySchema] of Object.entries(properties)) {
        if (propertySchema.type === "array") {
            result[key] = propertySchema.items
                ? [generateValue(key, propertySchema.items, depth + 1)]
                : [];
            continue;
        }
        result[key] = generateValue(key, propertySchema, depth + 1);
    }
    return result;
}
function generateValue(fieldName, schema, depth) {
    if (depth > 4) {
        return null;
    }
    if (schema.type === "array" && schema.items) {
        const length = faker.number.int({ min: 1, max: 3 });
        return Array.from({ length }, () => generateValue(`${fieldName}Item`, schema.items, depth + 1));
    }
    if (schema.type === "object" || schema.properties) {
        return generateObject(schema, depth + 1);
    }
    return inferFakerValue(fieldName, schema);
}
function enrichItem(item, schema, idField) {
    const enriched = { ...item };
    const properties = schema.properties ?? {};
    const required = new Set(schema.required ?? []);
    for (const [key, propertySchema] of Object.entries(properties)) {
        const current = enriched[key];
        if (current === undefined || current === null || current === "") {
            enriched[key] = key === idField
                ? String(enriched[idField] ?? faker.string.uuid())
                : generateValue(key, propertySchema, 0);
            continue;
        }
        if (propertySchema.type === "object" && typeof current === "object" && !Array.isArray(current)) {
            enriched[key] = enrichItem(current, propertySchema, idField);
        }
    }
    for (const key of required) {
        if (enriched[key] === undefined) {
            const propertySchema = properties[key] ?? { type: "string" };
            enriched[key] = key === idField
                ? String(enriched[idField] ?? faker.string.uuid())
                : generateValue(key, propertySchema, 0);
        }
    }
    if (!enriched[idField]) {
        enriched[idField] = faker.string.uuid();
    }
    return enriched;
}
export function enrichResources(resources, seed) {
    if (seed !== undefined) {
        faker.seed(seed);
    }
    return resources.map((resource) => ({
        ...resource,
        seedItems: resource.seedItems.map((item) => enrichItem(item, resource.schema, resource.idField)),
    }));
}
export function enrichSeedItems(items, schema, idField, seed) {
    if (seed !== undefined) {
        faker.seed(seed);
    }
    return items.map((item) => enrichItem(item, schema, idField));
}
//# sourceMappingURL=faker.js.map