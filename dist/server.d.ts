import type { MockResource, ServerOptions } from "./types.js";
export declare class MockServerRuntime {
    private options;
    private app;
    private apiServer?;
    private dashboardServer?;
    private store;
    private state;
    constructor(options: ServerOptions);
    initialize(): Promise<void>;
    start(): Promise<void>;
    getResources(): MockResource[];
    getDescription(): string;
    addResource(basePath: string, description: string): Promise<void>;
    shutdown(): Promise<void>;
    private loadFromProjectFile;
    private loadFromOpenApi;
    private loadFromDescription;
    private loadFromInteractivePrompt;
    private registerRoutes;
    private reregisterRoutes;
    private registerResourceRoutes;
    private middleware;
    private startRepl;
    private handleExport;
    private handleAdd;
}
export declare function startMockServer(options: ServerOptions): Promise<void>;
//# sourceMappingURL=server.d.ts.map