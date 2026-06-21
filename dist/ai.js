import { GoogleGenAI } from "@google/genai";
function buildGenerationPrompt(route, description) {
    return [
        "You are a mock API data generator for local development.",
        `Generate realistic mock JSON for the HTTP API route: ${route}`,
        "",
        "Developer requirements:",
        description,
        "",
        "Rules:",
        "- Return only valid JSON (no markdown, no comments, no prose).",
        "- Match the described structure, field names, types, and cardinality exactly.",
        "- Use realistic, diverse sample values appropriate for the domain.",
        "- Prefer ISO 8601 dates, plausible IDs, and consistent nested shapes.",
        "- If images are requested, use real Unsplash image URLs (https://images.unsplash.com/...).",
    ].join("\n");
}
export async function generateMockData(input) {
    const { route, description, apiKey } = input;
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: buildGenerationPrompt(route, description),
        config: {
            responseMimeType: "application/json",
            temperature: 0.7,
        },
    });
    const rawText = response.text?.trim();
    if (!rawText) {
        throw new Error("Gemini returned an empty response. Please try again.");
    }
    let data;
    try {
        data = JSON.parse(rawText);
    }
    catch {
        throw new Error("Gemini returned invalid JSON. Please refine your data description and try again.");
    }
    return { route, data };
}
//# sourceMappingURL=ai.js.map