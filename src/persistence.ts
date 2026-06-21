import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import {
  PROJECT_VERSION,
  type MockResource,
  type MockaiProject,
} from "./types.js";

export async function loadProject(filePath: string): Promise<MockaiProject> {
  if (!existsSync(filePath)) {
    throw new Error(`Project file not found: ${filePath}`);
  }

  const raw = await readFile(filePath, "utf8");
  const parsed = JSON.parse(raw) as MockaiProject;

  if (parsed.version !== PROJECT_VERSION) {
    throw new Error(`Unsupported project version: ${parsed.version}`);
  }

  return parsed;
}

export async function saveProject(
  filePath: string,
  input: {
    description: string;
    resources: MockResource[];
    seed?: number;
    latencyMs?: number;
    chaosRate?: number;
    validateRequests?: boolean;
    existing?: MockaiProject;
  }
): Promise<MockaiProject> {
  const now = new Date().toISOString();
  const project: MockaiProject = {
    version: PROJECT_VERSION,
    createdAt: input.existing?.createdAt ?? now,
    updatedAt: now,
    description: input.description,
    seed: input.seed ?? input.existing?.seed,
    latencyMs: input.latencyMs ?? input.existing?.latencyMs,
    chaosRate: input.chaosRate ?? input.existing?.chaosRate,
    validateRequests:
      input.validateRequests ?? input.existing?.validateRequests ?? true,
    resources: input.resources,
  };

  await writeFile(filePath, `${JSON.stringify(project, null, 2)}\n`, "utf8");
  return project;
}

export function projectExists(filePath: string): boolean {
  return existsSync(filePath);
}
