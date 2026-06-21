import { GoogleGenAI } from "@google/genai";
function parseJsonResponse(rawText, label) {
    if (!rawText?.trim()) {
        throw new Error(`Gemini returned an empty response during ${label}.`);
    }
    try {
        return JSON.parse(rawText);
    }
    catch {
        throw new Error(`Gemini returned invalid JSON during ${label}.`);
    }
}
function createClient(apiKey) {
    return new GoogleGenAI({ apiKey });
}
export async function generateMockPlan(description, apiKey) {
    const ai = createClient(apiKey);
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
            "You are an API architect for local development mock servers.",
            "Design a REST API plan from the developer description below.",
            "",
            "Developer description:",
            description,
            "",
            "Return JSON with this shape:",
            "{",
            '  "description": "short summary",',
            '  "resources": [',
            "    {",
            '      "name": "products",',
            '      "basePath": "/api/v1/products",',
            '      "idField": "id",',
            '      "schema": { OpenAPI style JSON Schema object },',
            '      "seedItems": [ array of 5 to 15 realistic objects matching schema ]',
            "    }",
            "  ]",
            "}",
            "",
            "Rules:",
            "Include 1 to 4 related resources when the description implies them.",
            "Use RESTful basePath values with a leading slash and no trailing slash.",
            "Every seed item must match the schema and include the idField.",
            "Use realistic domain values, ISO dates, and Unsplash image URLs when images are requested.",
            "Do not wrap the JSON in markdown.",
        ].join("\n"),
        config: {
            responseMimeType: "application/json",
            temperature: 0.6,
        },
    });
    const plan = parseJsonResponse(response.text, "plan generation");
    if (!Array.isArray(plan.resources) || plan.resources.length === 0) {
        throw new Error("Gemini returned a plan with no resources.");
    }
    return {
        description: plan.description ?? description,
        resources: plan.resources.map(normalizeResource),
    };
}
export async function generateResourceFromPrompt(basePath, description, apiKey) {
    const ai = createClient(apiKey);
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
            "Create one REST resource for a mock API.",
            `Base path: ${basePath}`,
            `Description: ${description}`,
            "",
            "Return JSON:",
            '{ "name": "...", "basePath": "...", "idField": "id", "schema": {...}, "seedItems": [...] }',
        ].join("\n"),
        config: {
            responseMimeType: "application/json",
            temperature: 0.6,
        },
    });
    const resource = parseJsonResponse(response.text, "resource generation");
    return normalizeResource(resource);
}
export async function fillResourcesWithAi(resources, apiKey) {
    const ai = createClient(apiKey);
    const filled = [];
    for (const resource of resources) {
        if (resource.seedItems.length > 0) {
            filled.push(resource);
            continue;
        }
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
                "Generate seed data for a mock API resource.",
                `Resource name: ${resource.name}`,
                `Base path: ${resource.basePath}`,
                `ID field: ${resource.idField}`,
                `Schema: ${JSON.stringify(resource.schema)}`,
                "",
                "Return JSON:",
                '{ "seedItems": [ 8 to 12 objects matching the schema ] }',
            ].join("\n"),
            config: {
                responseMimeType: "application/json",
                temperature: 0.7,
            },
        });
        const payload = parseJsonResponse(response.text, `seed fill for ${resource.name}`);
        filled.push({
            ...resource,
            seedItems: payload.seedItems ?? [],
        });
    }
    return filled.map(normalizeResource);
}
function normalizeResource(resource) {
    const basePath = normalizePath(resource.basePath);
    const idField = resource.idField || "id";
    return {
        name: resource.name || basePath.split("/").filter(Boolean).pop() || "resource",
        basePath,
        idField,
        schema: resource.schema ?? { type: "object", properties: {} },
        seedItems: Array.isArray(resource.seedItems) ? resource.seedItems : [],
    };
}
function normalizePath(path) {
    const trimmed = path.trim();
    const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    return withSlash.replace(/\/+$/, "") || "/";
}
//# sourceMappingURL=ai.js.map