export interface JsonSchema {
    type?: string | string[];
    properties?: Record<string, JsonSchema>;
    items?: JsonSchema;
    required?: string[];
    enum?: unknown[];
    format?: string;
    description?: string;
    additionalProperties?: boolean | JsonSchema;
    [key: string]: unknown;
}
export interface MockResource {
    name: string;
    basePath: string;
    idField: string;
    schema: JsonSchema;
    seedItems: Record<string, unknown>[];
}
export interface MockPlan {
    description: string;
    resources: MockResource[];
}
export interface MockaiProject {
    version: 1;
    createdAt: string;
    updatedAt: string;
    description: string;
    seed?: number;
    latencyMs?: number;
    chaosRate?: number;
    validateRequests?: boolean;
    resources: MockResource[];
}
export interface RequestLogEntry {
    id: string;
    timestamp: string;
    method: string;
    path: string;
    status: number;
    durationMs: number;
    query?: Record<string, string>;
    body?: unknown;
}
export interface ServerOptions {
    apiKey: string;
    port: number;
    dashboardPort: number;
    enableDashboard: boolean;
    enableRepl: boolean;
    seed?: number;
    latencyMs?: number;
    chaosRate?: number;
    validateRequests: boolean;
    projectFile: string;
    fromOpenApi?: string;
    loadProject?: boolean;
    description?: string;
    preloadedResources?: MockResource[];
}
export interface RouteInfo {
    method: string;
    path: string;
    resource: string;
    action: string;
}
export declare const PROJECT_VERSION: 1;
export declare const DEFAULT_PORT = 3000;
export declare const DEFAULT_DASHBOARD_PORT = 3001;
export declare const DEFAULT_PROJECT_FILE = ".mockai.json";
export declare const MAX_LOG_ENTRIES = 200;
//# sourceMappingURL=types.d.ts.map