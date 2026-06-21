import { type MockResource, type MockaiProject } from "./types.js";
export declare function loadProject(filePath: string): Promise<MockaiProject>;
export declare function saveProject(filePath: string, input: {
    description: string;
    resources: MockResource[];
    seed?: number;
    latencyMs?: number;
    chaosRate?: number;
    validateRequests?: boolean;
    existing?: MockaiProject;
}): Promise<MockaiProject>;
export declare function projectExists(filePath: string): boolean;
//# sourceMappingURL=persistence.d.ts.map