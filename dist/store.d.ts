import type { MockResource } from "./types.js";
export declare class ResourceStore {
    private resource;
    private items;
    constructor(resource: MockResource);
    list(page?: number, limit?: number): {
        data: Record<string, unknown>[];
        meta: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    };
    get(id: string): Record<string, unknown> | undefined;
    create(body: Record<string, unknown>): Record<string, unknown>;
    replace(id: string, body: Record<string, unknown>): Record<string, unknown> | null;
    patch(id: string, body: Record<string, unknown>): Record<string, unknown> | null;
    delete(id: string): boolean;
    count(): number;
    getResource(): MockResource;
    getSeedSnapshot(): Record<string, unknown>[];
}
export declare class MockStore {
    private stores;
    loadResources(resources: MockResource[]): void;
    getStore(basePath: string): ResourceStore | undefined;
    getAllResources(): MockResource[];
    addResource(resource: MockResource): void;
    getActiveBasePaths(): string[];
    exportSeedData(): MockResource[];
}
//# sourceMappingURL=store.d.ts.map