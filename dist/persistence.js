import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { PROJECT_VERSION, } from "./types.js";
export async function loadProject(filePath) {
    if (!existsSync(filePath)) {
        throw new Error(`Project file not found: ${filePath}`);
    }
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed.version !== PROJECT_VERSION) {
        throw new Error(`Unsupported project version: ${parsed.version}`);
    }
    return parsed;
}
export async function saveProject(filePath, input) {
    const now = new Date().toISOString();
    const project = {
        version: PROJECT_VERSION,
        createdAt: input.existing?.createdAt ?? now,
        updatedAt: now,
        description: input.description,
        seed: input.seed ?? input.existing?.seed,
        latencyMs: input.latencyMs ?? input.existing?.latencyMs,
        chaosRate: input.chaosRate ?? input.existing?.chaosRate,
        validateRequests: input.validateRequests ?? input.existing?.validateRequests ?? true,
        resources: input.resources,
    };
    await writeFile(filePath, `${JSON.stringify(project, null, 2)}\n`, "utf8");
    return project;
}
export function projectExists(filePath) {
    return existsSync(filePath);
}
//# sourceMappingURL=persistence.js.map